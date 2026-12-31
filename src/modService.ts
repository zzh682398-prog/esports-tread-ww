import { addDoc, collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "./firebase";

export const OWNER_EMAIL = "esportstread@gmail.com";
export const OWNER_PASS = "Nusrat";
export type StaffRole = "owner" | "moderator" | "admin" | "host" | "user";

const LOCKED_KEYS = ["name", "nameLower", "mainName", "createdAt", "ownerEmail"];
const norm = (s?: string) => String(s || "").trim().toLowerCase();

export async function resolveStaffRole(user?: { email?: string; name?: string } | null): Promise<StaffRole> {
  if (!user) return "user";
  const em = norm(user.email);
  const nm = norm(user.name);
  if (em === norm(OWNER_EMAIL)) return "owner";

  const snap = await getDocs(collection(db, "moderators")).catch(() => null);
  if (!snap) return "user";

  for (const d of snap.docs) {
    const data = d.data() as Record<string, any>;
    if (data.active === false) continue;
    const mName = norm(data.mainNameLower || data.mainName);
    const mEmail = norm(data.email || d.id);
    if ((nm && mName && nm === mName) || (em && mEmail && em === mEmail)) {
      const r = norm(data.role);
      if (r === "owner") return "owner";
      if (r === "moderator" || r === "mod") return "moderator";
      if (r === "admin") return "admin";
      if (r === "host") return "host";
      return "host";
    }
  }
  return "user";
}

export const roleLabel = (role: StaffRole): string => {
  switch (role) {
    case "owner":
      return "OWNER";
    case "moderator":
      return "MOD";
    case "admin":
      return "ADMIN";
    case "host":
      return "HOST";
    default:
      return "MEMBER";
  }
};

export const roleColor = (role: StaffRole): string => {
  switch (role) {
    case "owner":
      return "#fde047";
    case "moderator":
      return "#39ff14";
    case "admin":
      return "#38bdf8";
    case "host":
      return "#c084fc";
    default:
      return "#94a3b8";
  }
};

// ── 4-Tier Permission Matrix ───────────────────────────────────────────────
// HOST: Tourney host/edit/chat toggle/point table, Mod Room chat/call, TG links, Send Broadcast Notification.
//       NO payments, NO match delete/cancel/complete, NO trading polls, NO deposits/coins/real money, NO roles.
// ADMIN: Everything HOST can + Trading Polls create/manage + Match lifecycle (delete/cancel/complete).
//       NO deposits/payments, NO coin adjust, NO real money, NO roles.
// MODERATOR: Everything HOST + ADMIN can + Approve/Cancel deposits + Coin adjust (+/-) +
//            Grant/Remove ADMIN & HOST roles ONLY + View All Members directory & Lifetime History.
//            NO real money adjust (OWNER ONLY), NO granting/removing MODERATOR or OWNER.
// OWNER: Full access to everything including Real Money adjust & MODERATOR role management.

export const canSeeModTab = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin" || role === "host";

export const canHostTourney = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin" || role === "host";

export const canEditContent = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin" || role === "host";

export const canManageMatchLifecycle = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin";

export const canManagePayments = (role: StaffRole) =>
  role === "owner" || role === "moderator";

export const canManagePolls = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin";

export const canAdjustCoins = (role: StaffRole) =>
  role === "owner" || role === "moderator";

export const canAdjustRealMoney = (role: StaffRole) =>
  role === "owner";

export const canManageTelegram = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin" || role === "host";

export const canBroadcastNotification = (role: StaffRole) =>
  role === "owner" || role === "moderator" || role === "admin" || role === "host";

export const canSeeAllMembers = (role: StaffRole) =>
  role === "owner" || role === "moderator";

export const canGrantRole = (actorRole: StaffRole, targetRole: StaffRole): boolean => {
  if (actorRole === "owner") {
    return targetRole === "moderator" || targetRole === "admin" || targetRole === "host";
  }
  if (actorRole === "moderator") {
    return targetRole === "admin" || targetRole === "host";
  }
  return false;
};

export const canEditOtherProfileOrTeam = (
  role: StaffRole,
  viewerEmail?: string,
  targetEmail?: string
) =>
  role === "owner" ||
  (Boolean(viewerEmail) && Boolean(targetEmail) && norm(viewerEmail) === norm(targetEmail));

export function cleanModPatch<T extends Record<string, any>>(patch: T): Partial<T> {
  const safe: Record<string, any> = { ...patch };
  for (const k of LOCKED_KEYS) delete safe[k];
  return safe as Partial<T>;
}

export async function writeActivityHistory(
  actor: { email: string; name: string; role?: StaffRole },
  section: "HOME" | "TOURNEY" | "TRADING" | "UPDATES" | "STAFF" | "CHATS",
  action: string,
  detail = "",
  extra?: Record<string, any>
) {
  const payload = {
    actorName: actor.name,
    byName: actor.name,
    actorEmail: norm(actor.email),
    byRole: actor.role || "staff",
    section,
    action,
    detail,
    ...(extra || {}),
    at: Date.now(),
  };
  await Promise.all([
    addDoc(collection(db, "modLogs"), payload).catch(() => {}),
    addDoc(collection(db, "tourneyHistory"), {
      ...payload,
      tourneyTitle: extra?.tourneyTitle || detail || action,
    }).catch(() => {}),
  ]);
}

export const writeModLog = (
  actor: { email: string; name: string; role?: StaffRole },
  action: string,
  target: string,
  note = "",
  extra?: Record<string, any>
) => writeActivityHistory(actor, "STAFF", action, `${target}${note ? ` (${note})` : ""}`, extra);

export const recordTourneyHistory = (
  actor: { email: string; name: string; role: StaffRole },
  payload: Record<string, any>
) => writeActivityHistory(actor, "TOURNEY", payload.eventType || "UPDATE", payload.tourneyTitle || "", payload);

export async function sendPrizeWithHistory(
  actor: { email: string; name: string; role: StaffRole },
  tourneyTitle: string,
  recipientEmail: string,
  amount: number,
  note = ""
) {
  if (!canManagePayments(actor.role)) {
    throw new Error("শুধুমাত্র Mod বা Owner prize পাঠাতে পারবেন।");
  }
  const key = norm(recipientEmail);
  const cleanAmt = Math.max(0, Number(amount) || 0);
  if (!key || cleanAmt <= 0) throw new Error("Invalid prize input");
  const ref = doc(db, "wallets", key);
  const snap = await getDoc(ref);
  const next = (snap.exists() ? Number(snap.data().balance) || 0 : 0) + cleanAmt;
  await setDoc(ref, { balance: next }, { merge: true });
  await writeActivityHistory(
    actor,
    "TOURNEY",
    "PRIZE_SENT",
    `${tourneyTitle} -> ${key} (৳${cleanAmt}) ${note}`,
    { tourneyTitle, recipient: key, targetKey: key, amount: cleanAmt }
  );
  return next;
}

export async function adjustUserWallet(
  actor: { email: string; name: string; role?: StaffRole },
  targetEmail: string,
  deltaAmount: number,
  reason: string
) {
  if (actor.role && !canAdjustRealMoney(actor.role)) {
    throw new Error("শুধুমাত্র Owner real money adjust করতে পারবেন।");
  }
  const key = norm(targetEmail);
  const ref = doc(db, "wallets", key);
  const snap = await getDoc(ref);
  const next = Math.max(0, (snap.exists() ? Number(snap.data().balance) || 0 : 0) + deltaAmount);
  await setDoc(ref, { balance: next }, { merge: true });
  await writeActivityHistory(
    actor,
    "STAFF",
    deltaAmount >= 0 ? "WALLET_ADD" : "WALLET_DEDUCT",
    `${key}: ${deltaAmount >= 0 ? "+" : ""}৳${deltaAmount} (${reason})`,
    { targetKey: key, amount: deltaAmount, reason }
  );
  return next;
}

export function extractSafeUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s]+/i);
  if (!m) return null;
  try {
    const u = new URL(m[0]);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
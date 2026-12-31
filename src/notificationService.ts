import {
  addDoc,
  collection,
  doc,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { playStaffAlertChime } from "./supportTypes";

export type UserNotifType =
  | "team_invite"
  | "tourney_cancel"
  | "tourney_win"
  | "tourney_loss"
  | "poll"
  | "redeem"
  | "offer"
  | "broadcast"
  | "friend_req"
  | "msg_req"
  | "admin";

export type UserNotification = {
  id: string;
  toKey: string;
  toName?: string;
  type: UserNotifType;
  title: string;
  body: string;
  fromName?: string;
  fromRole?: string;
  meta?: Record<string, any>;
  read?: boolean;
  at: number;
};

export type BroadcastNotification = {
  id: string;
  title: string;
  body: string;
  kind: "notice" | "offer" | "tourney" | "poll" | "urgent";
  fromName: string;
  fromRole: string;
  at: number;
};

export const NOTIF_META: Record<UserNotifType, { icon: string; color: string; bg: string; label: string }> = {
  team_invite: { icon: "🛡️", color: "#38bdf8", bg: "rgba(56,189,248,0.14)", label: "Team Invite" },
  tourney_cancel: { icon: "⚠️", color: "#fb7185", bg: "rgba(251,113,133,0.14)", label: "Match Cancelled" },
  tourney_win: { icon: "🏆", color: "#fde047", bg: "rgba(250,204,21,0.14)", label: "Match Win" },
  tourney_loss: { icon: "🎮", color: "#94a3b8", bg: "rgba(148,163,184,0.14)", label: "Match Result" },
  poll: { icon: "📊", color: "#a78bfa", bg: "rgba(167,139,250,0.14)", label: "Poll Update" },
  redeem: { icon: "🎁", color: "#34d399", bg: "rgba(52,211,153,0.14)", label: "Redeem" },
  offer: { icon: "🎉", color: "#fb923c", bg: "rgba(251,146,60,0.14)", label: "Special Offer" },
  broadcast: { icon: "📢", color: "#39ff14", bg: "rgba(57,255,20,0.12)", label: "Announcement" },
  friend_req: { icon: "👥", color: "#38bdf8", bg: "rgba(56,189,248,0.14)", label: "Friend Request" },
  msg_req: { icon: "💬", color: "#22d3ee", bg: "rgba(34,211,238,0.14)", label: "Message Request" },
  admin: { icon: "👑", color: "#fde047", bg: "rgba(250,204,21,0.14)", label: "Admin Notice" },
};

const norm = (s?: string) => String(s || "").trim().toLowerCase();

export async function sendUserNotification(input: {
  toKey: string;
  toName?: string;
  type: UserNotifType;
  title: string;
  body: string;
  fromName?: string;
  fromRole?: string;
  meta?: Record<string, any>;
}) {
  const key = norm(input.toKey);
  if (!key) return;
  await addDoc(collection(db, "userNotifications"), {
    toKey: key,
    toName: input.toName || "",
    type: input.type,
    title: input.title,
    body: input.body,
    fromName: input.fromName || "ESPORTS TREAD",
    fromRole: input.fromRole || "system",
    meta: input.meta || {},
    read: false,
    at: Date.now(),
  }).catch(() => {});
}

export async function sendBroadcastNotification(input: {
  title: string;
  body: string;
  kind?: "notice" | "offer" | "tourney" | "poll" | "urgent";
  fromName: string;
  fromRole: string;
}) {
  const cleanBody = input.body.trim();
  if (!cleanBody) throw new Error("মেসেজ লিখুন।");
  await addDoc(collection(db, "broadcastNotifications"), {
    title: (input.title || "Official Notice").trim(),
    body: cleanBody,
    kind: input.kind || "notice",
    fromName: input.fromName || "Staff",
    fromRole: input.fromRole || "staff",
    at: Date.now(),
  });
}

export async function markNotificationRead(id: string) {
  if (!id) return;
  await setDoc(doc(db, "userNotifications", id), { read: true }, { merge: true }).catch(() => {});
}

export async function markAllNotificationsRead(ids: string[]) {
  if (!ids.length) return;
  const batch = writeBatch(db);
  ids.slice(0, 400).forEach((id) => {
    batch.set(doc(db, "userNotifications", id), { read: true }, { merge: true });
  });
  await batch.commit().catch(() => {});
}

export function fmtNotifTime(ts?: number): string {
  if (!ts) return "";
  const diff = Date.now() - ts;
  if (diff < 60_000) return "এইমাত্র";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m আগে`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h আগে`;
  return new Date(ts).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export { playStaffAlertChime };

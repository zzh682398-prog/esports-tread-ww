import { addDoc, collection, doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { sendUserNotification } from "./notificationService";
import type { Tourney } from "./TourneyOps";

export const COINS_PER_TAKA = 3;
export const HISTORY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REDEEM_COINS_REQ = 10000;
export const REDEEM_VALUE_BDT = 50;
export type RedeemChoice = "Bkash" | "Nagad" | "TopUp";
export type ActorInfo = { name: string; email?: string; role?: string };

export const calcCoinsFromFee = (paidFee: number) =>
  Math.max(0, Math.floor((Number(paidFee) || 0) * COINS_PER_TAKA));

export const formatCoins = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : `${Math.floor(n).toLocaleString()}`;

export async function recordAdminHistory(
  actor: ActorInfo,
  eventType: string,
  tourneyTitle: string,
  detail: string,
  extra?: Record<string, any>
) {
  const at = Date.now();
  const payload = {
    eventType,
    tourneyTitle,
    prizePool: detail,
    detail,
    byName: actor.name || "System",
    byEmail: String(actor.email || "").trim().toLowerCase(),
    byRole: actor.role || "staff",
    ...(extra || {}),
    at,
  };
  await addDoc(collection(db, "tourneyHistory"), payload).catch(() => {});
  await addDoc(collection(db, "walletLogs"), {
    actor: `${payload.byName} (${payload.byRole})`,
    action: eventType,
    detail: `${tourneyTitle}: ${detail}`,
    targetKey: extra?.targetKey || "",
    amount: extra?.amount ?? null,
    at,
  }).catch(() => {});
}

export async function grantMatchCoins(
  t: Tourney,
  actor?: ActorInfo
): Promise<{ coins: number; slotsCount: number }> {
  let totalCoins = 0;
  let slotsCount = 0;
  for (const s of t.slots || []) {
    const coins = calcCoinsFromFee(s.paidFee);
    if (coins <= 0 || !s.walletKey) continue;
    const key = String(s.walletKey).trim().toLowerCase();
    const lockRef = doc(db, "coinGrants", `${t.id}_${s.slotNo}`);
    if ((await getDoc(lockRef)).exists()) continue;

    const wRef = doc(db, "coinWallets", key);
    const wSnap = await getDoc(wRef);
    const cur = wSnap.exists() ? Number(wSnap.data().coins) || 0 : 0;
    await setDoc(
      wRef,
      { coins: cur + coins, user: s.leader || key, updatedAt: Date.now() },
      { merge: true }
    );
    await setDoc(lockRef, {
      tourneyId: t.id,
      slotNo: s.slotNo,
      walletKey: key,
      coins,
      grantedBy: actor?.name || "admin",
      grantedRole: actor?.role || "staff",
      at: Date.now(),
    });
    const text = `"${t.title}" ম্যাচ Completed! Slot #${s.slotNo} এর জন্য +${coins} Coins যুক্ত হয়েছে।`;
    await setDoc(doc(db, "notifications", `coin_${t.id}_${s.slotNo}_${Date.now()}`), {
      to: key,
      text,
    });
    await sendUserNotification({
      toKey: key,
      toName: s.leader || key,
      type: s.prizeWon ? "tourney_win" : "tourney_loss",
      title: s.prizeWon ? `🏆 Victory: ${t.title}` : `🎮 Match Completed: ${t.title}`,
      body: text,
      fromName: actor?.name || t.host || "Host",
      fromRole: actor?.role || "host",
      meta: { tourneyId: t.id, coins, prizeWon: s.prizeWon || 0 },
    });
    totalCoins += coins;
    slotsCount += 1;
  }
  if (actor && totalCoins > 0) {
    await recordAdminHistory(
      actor,
      "COIN_GRANT",
      t.title,
      `+${totalCoins} Coins across ${slotsCount} slot(s)`
    );
  }
  return { coins: totalCoins, slotsCount };
}
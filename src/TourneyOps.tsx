import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { grantMatchCoins, HISTORY_TTL_MS, recordAdminHistory, type ActorInfo } from "./coinRules";
import { db } from "./firebase";
import { OWNER_EMAIL, writeActivityHistory, type StaffRole } from "./modService";
import { sendUserNotification } from "./notificationService";
import { syncTeamTourneySnapshot } from "./teamTourneyHistory";

export type PointConfig = {
  bannerTitle?: string;
  bannerSub?: string;
  colNumber?: string;
  colName?: string;
  colBooyah?: string;
  colPos?: string;
  colKill?: string;
  colTotal?: string;
  theme?: "classic" | "emerald_gold" | "royal_violet" | "cyber_lime";
  topCount?: 12 | 18;
  colFooter?: string;
  scoringPreset?: "ffws" | "ffws_18" | "custom";
  killMultiplier?: number;
  showMatches?: boolean;
  qualifyTop?: 0 | 3 | 6 | 12;
  showMvpStrip?: boolean;
  mvpText?: string;
  stageBadge?: string;
};

export type PointRow = {
  slotNo: number;
  teamName: string;
  teamLogo?: string;
  matches?: number;
  booyahs?: number;
  posPts: number;
  kills: number;
  totalOverride?: number | null;
};

export type Slot = {
  slotNo: number;
  teamName: string;
  teamLogo?: string;
  leader: string;
  walletKey: string;
  paidFee: number;
  players: string[];
  auto: boolean;
  cancelRequested?: boolean;
  prizeWon?: number;
};

export type PrizeDistribution = Record<string, number>;

export type Tourney = {
  id: number;
  title: string;
  mode: string;
  fee: number;
  prize: string;
  maxSlots: number;
  time: string;
  roomId: string;
  roomPass: string;
  host: string;
  createdByEmail?: string;
  status?: "Open" | "Live" | "Completed" | "Pending" | "Rejected";
  approvalStatus?: "pending" | "approved" | "rejected";
  approvedBy?: string;
  approvedAt?: number;
  rejectedBy?: string;
  rejectedAt?: number;
  prizeDistribution?: PrizeDistribution;
  prizesAutoPaid?: boolean;
  completedAt?: number;
  expiresAt?: number;
  chatOpen?: boolean;
  settled?: boolean;
  pointRows?: PointRow[];
  pointConfig?: PointConfig;
  slots: Slot[];
};

const norm = (s?: string) => String(s || "").trim().toLowerCase();

export function parsePrizePoolNumber(raw?: string): number {
  const digits = String(raw || "").replace(/[^0-9.]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function getPrizeSplitsEntries(dist?: PrizeDistribution): { rank: number; amount: number }[] {
  if (!dist || typeof dist !== "object") return [];
  const out: { rank: number; amount: number }[] = [];
  for (let r = 1; r <= 12; r++) {
    const amt = Math.max(0, Math.floor(Number(dist[String(r)] ?? (dist as any)[r] ?? 0)));
    if (amt > 0) out.push({ rank: r, amount: amt });
  }
  return out;
}

export function calcTotalAllocatedPrize(dist?: PrizeDistribution): number {
  return getPrizeSplitsEntries(dist).reduce((sum, x) => sum + x.amount, 0);
}

export function rankPointRows(t: Tourney): (PointRow & { total: number; rank: number })[] {
  const rows = Array.isArray(t.pointRows) && t.pointRows.length > 0 ? t.pointRows : [];
  const calcTotal = (r: PointRow) =>
    r.totalOverride !== null && r.totalOverride !== undefined && !Number.isNaN(Number(r.totalOverride))
      ? Math.max(0, Number(r.totalOverride))
      : Math.max(0, (Number(r.posPts) || 0) + (Number(r.kills) || 0));

  return [...rows]
    .map((r) => ({ ...r, booyahs: Number(r.booyahs) || 0, total: calcTotal(r) }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        (b.booyahs || 0) - (a.booyahs || 0) ||
        (Number(b.posPts) || 0) - (Number(a.posPts) || 0) ||
        (b.kills || 0) - (a.kills || 0) ||
        a.slotNo - b.slotNo
    )
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export function previewAutoPayouts(t: Tourney): { rank: number; teamName: string; slotNo: number; walletKey: string; amount: number }[] {
  const dist = t.prizeDistribution;
  if (!dist || getPrizeSplitsEntries(dist).length === 0) return [];
  const ranked = rankPointRows(t);
  if (ranked.length === 0) return [];
  const slots = t.slots || [];
  const out: { rank: number; teamName: string; slotNo: number; walletKey: string; amount: number }[] = [];

  for (const row of ranked.slice(0, 12)) {
    const amt = Math.max(0, Math.floor(Number(dist[String(row.rank)] ?? (dist as any)[row.rank] ?? 0)));
    if (amt <= 0) continue;
    const slot =
      slots.find((s) => s.slotNo === row.slotNo) ||
      slots.find((s) => norm(s.teamName) === norm(row.teamName));
    if (!slot || !slot.walletKey) continue;
    out.push({ rank: row.rank, teamName: slot.teamName, slotNo: slot.slotNo, walletKey: slot.walletKey, amount: amt });
  }
  return out;
}

export async function notifyModsAndOwner(input: {
  title: string;
  body: string;
  fromName: string;
  fromRole?: string;
  meta?: Record<string, any>;
}) {
  const targets = new Set<string>([norm(OWNER_EMAIL)]);
  const snap = await getDocs(collection(db, "moderators")).catch(() => null);
  snap?.docs.forEach((d) => {
    const data = d.data() as Record<string, any>;
    if (data.active === false) return;
    const r = norm(data.role);
    if (r === "owner" || r === "moderator" || r === "mod") {
      const k = norm(data.email || d.id);
      if (k) targets.add(k);
    }
  });
  await Promise.all(
    Array.from(targets).map((toKey) =>
      sendUserNotification({
        toKey,
        type: "admin",
        title: input.title,
        body: input.body,
        fromName: input.fromName,
        fromRole: input.fromRole || "host",
        meta: input.meta,
      })
    )
  );
}

export async function approveTournament(
  t: Tourney,
  actor: { name: string; email: string; role: StaffRole },
  done: (m: string) => void
) {
  const now = Date.now();
  await setDoc(
    doc(db, "tournaments", String(t.id)),
    {
      approvalStatus: "approved",
      status: "Open",
      approvedBy: actor.name,
      approvedAt: now,
    },
    { merge: true }
  );
  await writeActivityHistory(actor, "TOURNEY", "TOURNEY_APPROVED", `Approved & published "${t.title}" (Host: ${t.host})`, {
    tourneyTitle: t.title,
    targetKey: norm(t.createdByEmail || ""),
  });
  if (t.createdByEmail) {
    await sendUserNotification({
      toKey: t.createdByEmail,
      toName: t.host,
      type: "admin",
      title: `✅ Tournament Approved: ${t.title}`,
      body: `${actor.name} আপনার টুর্নামেন্ট approve করে live publish করেছেন।`,
      fromName: actor.name,
      fromRole: actor.role,
      meta: { tourneyId: t.id },
    });
  }
  done(`"${t.title}" Approved & Published হয়েছে!`);
}

export async function rejectTournament(
  t: Tourney,
  actor: { name: string; email: string; role: StaffRole },
  done: (m: string) => void
) {
  const now = Date.now();
  await setDoc(
    doc(db, "tournaments", String(t.id)),
    {
      approvalStatus: "rejected",
      status: "Rejected",
      rejectedBy: actor.name,
      rejectedAt: now,
    },
    { merge: true }
  );
  await writeActivityHistory(actor, "TOURNEY", "TOURNEY_REJECTED", `Rejected "${t.title}" (Host: ${t.host})`, {
    tourneyTitle: t.title,
    targetKey: norm(t.createdByEmail || ""),
  });
  if (t.createdByEmail) {
    await sendUserNotification({
      toKey: t.createdByEmail,
      toName: t.host,
      type: "tourney_cancel",
      title: `❌ Tournament Rejected: ${t.title}`,
      body: `${actor.name} আপনার টুর্নামেন্ট request reject করেছেন।`,
      fromName: actor.name,
      fromRole: actor.role,
      meta: { tourneyId: t.id },
    });
  }
  done(`"${t.title}" Reject করা হয়েছে।`);
}

export const addBal = async (k: string, amt: number, note: string) => {
  if (!k || amt <= 0) return;
  const ref = doc(db, "wallets", k);
  const snap = await getDoc(ref);
  await setDoc(
    ref,
    { balance: (snap.exists() ? Number(snap.data().balance) || 0 : 0) + amt, lastNote: note },
    { merge: true }
  );
};

export const purgeExpiredCompletedTourneys = async (items: Tourney[]) => {
  const now = Date.now();
  for (const t of items) {
    if (t.status !== "Completed") continue;
    const exp = Number(t.expiresAt || (t.completedAt ? t.completedAt + HISTORY_TTL_MS : 0));
    if (exp > 0 && now >= exp) {
      await syncTeamTourneySnapshot(t, { deletedFromTourney: true }).catch(() => {});
      await deleteDoc(doc(db, "tournaments", String(t.id))).catch(() => {});
      await recordAdminHistory(
        { name: "AutoCleaner", role: "system" },
        "AUTO_PURGE_7D",
        t.title,
        "Removed 7 days after completion (coins & team lifetime stats kept)"
      );
    }
  }
};

export const reqCancelSlot = async (t: Tourney, slotNo: number, done: (m: string) => void) => {
  const slots = (t.slots || []).map((s) => (s.slotNo === slotNo ? { ...s, cancelRequested: true } : s));
  await setDoc(doc(db, "tournaments", String(t.id)), { slots }, { merge: true });
  done("Cancel request পাঠানো হয়েছে।");
};

export const refundOneSlot = async (
  t: Tourney,
  slotNo: number,
  done: (m: string) => void,
  actor?: ActorInfo
) => {
  const s = (t.slots || []).find((x) => x.slotNo === slotNo);
  if (!s) return;
  if (s.paidFee > 0) await addBal(s.walletKey, s.paidFee, `Refund: ${t.title}`);
  await syncTeamTourneySnapshot(
    { ...t, slots: [s] },
    { statusOverride: "Cancelled", refunded: true, deletedFromTourney: true }
  ).catch(() => {});
  const slots = (t.slots || [])
    .filter((x) => x.slotNo !== slotNo)
    .map((x, i) => ({ ...x, slotNo: i + 1 }));
  await setDoc(doc(db, "tournaments", String(t.id)), { slots }, { merge: true });
  if (actor) {
    await recordAdminHistory(
      actor,
      "SLOT_REFUND",
      t.title,
      `Slot #${slotNo} (${s.teamName}) refunded ৳${s.paidFee}`,
      { targetKey: s.walletKey, amount: s.paidFee }
    );
  }
  await sendUserNotification({
    toKey: s.walletKey,
    toName: s.leader,
    type: "tourney_cancel",
    title: `⚠️ Slot Refunded: ${t.title}`,
    body: `Slot #${slotNo} (${s.teamName}) cancel করা হয়েছে এবং ৳${s.paidFee} আপনার wallet-এ refund হয়েছে।`,
    fromName: actor?.name || t.host,
    fromRole: actor?.role || "staff",
  });
  done(`Slot #${slotNo} বাতিল ও ৳${s.paidFee} রিফান্ড হয়েছে।`);
};

export const cancelWholeMatch = async (
  t: Tourney,
  done: (m: string) => void,
  actor?: ActorInfo
) => {
  for (const s of t.slots || []) {
    if (s.paidFee > 0) await addBal(s.walletKey, s.paidFee, `Match cancelled: ${t.title}`);
    const text = `"${t.title}" match cancelled. আপনার payment (৳${s.paidFee}) refund করা হয়েছে।`;
    await sendUserNotification({
      toKey: s.walletKey,
      toName: s.leader,
      type: "tourney_cancel",
      title: `⚠️ Tournament Cancelled: ${t.title}`,
      body: text,
      fromName: actor?.name || t.host,
      fromRole: actor?.role || "staff",
      meta: { tourneyId: t.id, refund: s.paidFee },
    });
  }
  await syncTeamTourneySnapshot(t, {
    statusOverride: "Cancelled",
    refunded: true,
    deletedFromTourney: true,
    completedAt: Date.now(),
  }).catch(() => {});
  await deleteDoc(doc(db, "tournaments", String(t.id)));
  if (actor) {
    await recordAdminHistory(actor, "MATCH_CANCELLED", t.title, "Cancelled & refunded; 0 coins awarded");
  }
  done("ম্যাচ ডিলিট ও সবার কাছে রিফান্ড নোটিফিকেশন পাঠানো হয়েছে (কোনো কয়েন দেওয়া হয়নি)।");
};

export const givePrizeToSlot = async (
  t: Tourney,
  slotNo: number,
  amt: number,
  done: (m: string) => void,
  actor?: ActorInfo
) => {
  const s = (t.slots || []).find((x) => x.slotNo === slotNo);
  if (!s || amt <= 0) return done("সঠিক স্লট ও প্রাইজ অ্যামাউন্ট দিন।");
  const now = Date.now();
  await addBal(s.walletKey, amt, `Prize won: ${t.title}`);
  await sendUserNotification({
    toKey: s.walletKey,
    toName: s.leader,
    type: "tourney_win",
    title: `🏆 Prize Won: ৳${amt} (${t.title})`,
    body: `${actor?.name || t.host} এর under-এ "${t.title}" টুর্নামেন্টে আপনার profit ৳${amt}!`,
    fromName: actor?.name || t.host,
    fromRole: actor?.role || "mod",
    meta: { tourneyId: t.id, amount: amt, slotNo },
  });
  const slots = (t.slots || []).map((x) =>
    x.slotNo === slotNo ? { ...x, prizeWon: (x.prizeWon || 0) + amt } : x
  );
  const updated: Tourney = {
    ...t,
    status: "Completed",
    completedAt: now,
    expiresAt: now + HISTORY_TTL_MS,
    slots,
  };
  await setDoc(
    doc(db, "tournaments", String(t.id)),
    { slots, status: "Completed", completedAt: now, expiresAt: now + HISTORY_TTL_MS },
    { merge: true }
  );
  await syncTeamTourneySnapshot(updated, { completedAt: now }).catch(() => {});
  const g = await grantMatchCoins(updated, actor);
  if (actor) {
    await recordAdminHistory(
      actor,
      "MATCH_COMPLETE_PRIZE",
      t.title,
      `Slot #${slotNo} (${s.leader}) ৳${amt} prize + ${g.coins} coins`,
      { targetKey: s.walletKey, amount: amt, hostName: t.host }
    );
  }
  done(
    `#${s.slotNo} ${s.teamName}-কে ৳${amt} পাঠানো হয়েছে, ম্যাচ Completed হয়েছে ও +${g.coins} Coins দেওয়া হয়েছে।`
  );
};

export const markMatchCompleted = async (
  t: Tourney,
  done: (m: string) => void,
  actor?: ActorInfo
) => {
  const now = Date.now();
  const tRef = doc(db, "tournaments", String(t.id));
  const latestSnap = await getDoc(tRef).catch(() => null);
  const fresh: Tourney = latestSnap && latestSnap.exists() ? { ...t, ...(latestSnap.data() as Partial<Tourney>) } : t;

  let paidTotal = 0;
  let paidCount = 0;
  let updatedSlots: Slot[] = Array.isArray(fresh.slots) ? [...fresh.slots] : [];
  const payoutDetails: string[] = [];

  // Auto-payout strictly from point table (#1–#12) with double-pay guard
  if (!fresh.prizesAutoPaid) {
    const payouts = previewAutoPayouts(fresh);
    if (payouts.length > 0) {
      for (const p of payouts) {
        await addBal(p.walletKey, p.amount, `Prize #${p.rank}: ${fresh.title}`);
        paidTotal += p.amount;
        paidCount += 1;
        payoutDetails.push(`#${p.rank} ${p.teamName} ৳${p.amount}`);
        updatedSlots = updatedSlots.map((s) =>
          s.slotNo === p.slotNo ? { ...s, prizeWon: (s.prizeWon || 0) + p.amount } : s
        );
        await addDoc(collection(db, "walletLogs"), {
          actor: `${actor?.name || "System"} (${String(actor?.role || "staff").toUpperCase()})`,
          action: "PRIZE_SENT",
          targetKey: p.walletKey,
          amount: p.amount,
          detail: `Auto Prize #${p.rank} (${p.teamName}) in "${fresh.title}"`,
          at: now,
        }).catch(() => {});
        await sendUserNotification({
          toKey: p.walletKey,
          type: "tourney_win",
          title: `🏆 Rank #${p.rank} Prize: ৳${p.amount} (${fresh.title})`,
          body: `Point table অনুযায়ী #${p.rank} (${p.teamName}) এর ৳${p.amount} auto আপনার wallet-এ যুক্ত হয়েছে!`,
          fromName: actor?.name || fresh.host,
          fromRole: actor?.role || "mod",
          meta: { tourneyId: fresh.id, rank: p.rank, amount: p.amount },
        });
      }
    }
  }

  for (const s of updatedSlots) {
    const won = Number(s.prizeWon) || 0;
    if (!won && s.walletKey) {
      const text = `"${fresh.title}" ম্যাচটি Completed হয়েছে। Entry fee (৳${s.paidFee}) match settlement অনুযায়ী রাখা হয়েছে।`;
      await sendUserNotification({
        toKey: s.walletKey,
        toName: s.leader,
        type: "tourney_loss",
        title: `🎮 Match Completed: ${fresh.title}`,
        body: text,
        fromName: actor?.name || fresh.host,
        fromRole: actor?.role || "mod",
        meta: { tourneyId: fresh.id, slotNo: s.slotNo },
      });
    }
  }

  const updated: Tourney = {
    ...fresh,
    slots: updatedSlots,
    status: "Completed",
    settled: true,
    prizesAutoPaid: true,
    completedAt: now,
    expiresAt: now + HISTORY_TTL_MS,
  };
  await setDoc(
    tRef,
    {
      slots: updatedSlots,
      status: "Completed",
      settled: true,
      prizesAutoPaid: true,
      completedAt: now,
      expiresAt: now + HISTORY_TTL_MS,
    },
    { merge: true }
  );
  await syncTeamTourneySnapshot(updated, { completedAt: now }).catch(() => {});
  const g = await grantMatchCoins(updated, actor);
  if (actor) {
    const summary =
      paidCount > 0
        ? `Auto paid ${paidCount} teams (৳${paidTotal}): ${payoutDetails.join(", ")} • +${g.coins} Coins`
        : `Completed by ${actor.name} • +${g.coins} Coins`;
    await recordAdminHistory(actor, "MATCH_COMPLETED", fresh.title, summary, {
      amount: paidTotal > 0 ? paidTotal : undefined,
      hostName: fresh.host,
    });
  }
  done(
    paidCount > 0
      ? `Match Completed! ${paidCount} team-কে auto ৳${paidTotal} prize পাঠানো হয়েছে (${payoutDetails.slice(0, 3).join(", ")}${paidCount > 3 ? "..." : ""}) ও +${g.coins} Coins ক্রেডিট হয়েছে।`
      : `ম্যাচ Completed হয়েছে; +${g.coins} Coins ক্রেডিট হয়েছে (৭ দিন পর হিস্ট্রি থেকে অটো-রিমুভ হবে)।`
  );
};

export const deleteCompletedMatch = async (
  t: Tourney,
  done: (m: string) => void,
  actor?: ActorInfo
) => {
  await syncTeamTourneySnapshot(t, { deletedFromTourney: true }).catch(() => {});
  await deleteDoc(doc(db, "tournaments", String(t.id)));
  if (actor) {
    await recordAdminHistory(
      actor,
      "HISTORY_DELETE",
      t.title,
      "Manually deleted from history (coins & team lifetime stats untouched)"
    );
  }
  done(`"${t.title}" হিস্ট্রি থেকে ডিলিট করা হয়েছে (টিমের লাইফটাইম স্ট্যাটস সুরক্ষিত আছে)।`);
};

export const savePointTable = async (
  tId: number,
  rows: PointRow[],
  cfgOrDone: PointConfig | ((m: string) => void),
  maybeDone?: (m: string) => void
) => {
  const tRef = doc(db, "tournaments", String(tId));
  if (typeof cfgOrDone === "function") {
    await setDoc(tRef, { pointRows: rows }, { merge: true });
    const snap = await getDoc(tRef).catch(() => null);
    if (snap && snap.exists()) {
      await syncTeamTourneySnapshot({ id: tId, ...(snap.data() as Partial<Tourney>), pointRows: rows }).catch(() => {});
    }
    cfgOrDone("Point table আপডেট হয়েছে!");
  } else {
    await setDoc(tRef, { pointRows: rows, pointConfig: cfgOrDone }, { merge: true });
    const snap = await getDoc(tRef).catch(() => null);
    if (snap && snap.exists()) {
      await syncTeamTourneySnapshot({ id: tId, ...(snap.data() as Partial<Tourney>), pointRows: rows, pointConfig: cfgOrDone }).catch(() => {});
    }
    maybeDone?.("Point table confirm & save হয়েছে!");
  }
};
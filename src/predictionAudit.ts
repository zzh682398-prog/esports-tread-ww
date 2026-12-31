import { addDoc, collection, deleteDoc, doc, getDocs, runTransaction, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { Poll, PollSlot, Side } from "./predictionApi";

export interface AuditEntry {
  id: string; pollId: string; title: string; opt1: string; opt2: string;
    p1: number; p2: number; action: string; winnerSide?: string; reason?: string;
      actor?: string; refunded?: boolean; time: number;
      }
      export const CANCEL_TTL_MS = 120_000;
      export const logAudit = (actor: string, e: Omit<AuditEntry, "id" | "time" | "actor">) =>
        addDoc(collection(db, "predictionAuditLog"), { ...e, actor, time: Date.now() }).catch(() => {});

        async function refundEntriesOnce(pollId: string, title: string, reason: string) {
          const pRef = doc(db, "predictions", pollId);
            const locked = await runTransaction(db, async (tx) => {
                const snap = await tx.get(pRef);
                    if (!snap.exists()) return false;
                        const d = snap.data() as { status?: string; refundedAt?: number };
                            if (d.status === "settled" || d.refundedAt) return false;
                                tx.set(pRef, { refundedAt: Date.now() }, { merge: true });
                                    return true;
                                      });
                                        if (!locked) return 0;

                                          const snap = await getDocs(collection(db, "predictions", pollId, "entries"));
                                            let count = 0;
                                              for (const d of snap.docs) {
                                                  const data = d.data() as { side1?: number; side2?: number; refunded?: boolean };
                                                      if (data.refunded) continue;
                                                          const total = Math.max(0, Math.floor((data.side1 || 0) + (data.side2 || 0)));
                                                              await runTransaction(db, async (tx) => {
                                                                    const eSnap = await tx.get(d.ref);
                                                                          const curE = (eSnap.data() || {}) as { side1?: number; side2?: number; refunded?: boolean };
                                                                                if (curE.refunded) return;
                                                                                      const amt = Math.max(0, Math.floor((curE.side1 || 0) + (curE.side2 || 0)));
                                                                                            if (amt > 0) {
                                                                                                    const wRef = doc(db, "coinWallets", d.id), wSnap = await tx.get(wRef);
                                                                                                            const cur = wSnap.exists() ? Number((wSnap.data() as { coins?: number }).coins || 0) : 0;
                                                                                                                    tx.set(wRef, { coins: cur + amt }, { merge: true });
                                                                                                                          }
                                                                                                                                tx.set(d.ref, { side1: 0, side2: 0, refunded: true, refundedAmt: amt }, { merge: true });
                                                                                                                                    });
                                                                                                                                        if (total > 0) {
                                                                                                                                              await addDoc(collection(db, "coinWallets", d.id, "predictionHistory"), { title, status: `Refunded +${total} (${reason})`, time: Date.now() }).catch(() => {});
                                                                                                                                                    count += 1;
                                                                                                                                                        }
                                                                                                                                                          }
                                                                                                                                                            return count;
                                                                                                                                                            }

                                                                                                                                                            export async function settlePool80(poll: Poll, winner: Side) {
                                                                                                                                                              const pRef = doc(db, "predictions", poll.id), snap = await getDocs(collection(db, "predictions", poll.id, "entries"));
                                                                                                                                                                const p1 = Math.max(0, Number(poll.p1 || 0)), p2 = Math.max(0, Number(poll.p2 || 0)), totalPool = p1 + p2;
                                                                                                                                                                  const winPool = winner === "side1" ? p1 : p2, mult = winPool > 0 ? (totalPool * 0.8) / winPool : 0;
                                                                                                                                                                    for (const d of snap.docs) {
                                                                                                                                                                        const ent = d.data() as { side1?: number; side2?: number; settled?: boolean };
                                                                                                                                                                            if (ent.settled) continue;
                                                                                                                                                                                const stake = Math.max(0, Math.floor((winner === "side1" ? ent.side1 : ent.side2) || 0));
                                                                                                                                                                                    const payout = stake > 0 ? Math.floor(stake * mult) : 0;
                                                                                                                                                                                        await runTransaction(db, async (tx) => {
                                                                                                                                                                                              const eSnap = await tx.get(d.ref);
                                                                                                                                                                                                    const curE = (eSnap.data() || {}) as { settled?: boolean };
                                                                                                                                                                                                          if (curE.settled) return;
                                                                                                                                                                                                                if (payout > 0) {
                                                                                                                                                                                                                        const wRef = doc(db, "coinWallets", d.id), wSnap = await tx.get(wRef);
                                                                                                                                                                                                                                const cur = wSnap.exists() ? Number((wSnap.data() as { coins?: number }).coins || 0) : 0;
                                                                                                                                                                                                                                        tx.set(wRef, { coins: cur + payout }, { merge: true });
                                                                                                                                                                                                                                              }
                                                                                                                                                                                                                                                    tx.set(d.ref, { settled: true, payout }, { merge: true });
                                                                                                                                                                                                                                                        });
                                                                                                                                                                                                                                                            await addDoc(collection(db, "coinWallets", d.id, "predictionHistory"), { title: poll.title, status: stake > 0 ? `Won +${payout} (${mult.toFixed(2)}x)` : "Lost (0)", time: Date.now() }).catch(() => {});
                                                                                                                                                                                                                                                              }
                                                                                                                                                                                                                                                                await updateDoc(pRef, { status: "settled", winner, active: true, closedAtMs: Date.now() });
                                                                                                                                                                                                                                                                  return `Settled ${winner} (${mult.toFixed(2)}x of 80% pool)`;
                                                                                                                                                                                                                                                                  }

                                                                                                                                                                                                                                                                  export async function runModAction(poll: Poll, kind: "win" | "cancel" | "delete", note: string, actor: string, winner?: Side) {
                                                                                                                                                                                                                                                                    if (kind === "win" && winner) {
                                                                                                                                                                                                                                                                        const res = await settlePool80(poll, winner);
                                                                                                                                                                                                                                                                            await logAudit(actor, { pollId: poll.id, title: poll.title, opt1: poll.opt1, opt2: poll.opt2, p1: poll.p1 || 0, p2: poll.p2 || 0, action: "settled", winnerSide: winner });
                                                                                                                                                                                                                                                                                return res;
                                                                                                                                                                                                                                                                                  }
                                                                                                                                                                                                                                                                                    const reason = note.trim() || (kind === "delete" ? "Deleted without winner (refunded)" : "Cancelled by mod");
                                                                                                                                                                                                                                                                                      const refundedCount = poll.status !== "settled" ? await refundEntriesOnce(poll.id, poll.title, reason) : 0;
                                                                                                                                                                                                                                                                                        if (kind === "cancel") {
                                                                                                                                                                                                                                                                                            const autoDeleteAt = Date.now() + CANCEL_TTL_MS;
                                                                                                                                                                                                                                                                                                await updateDoc(doc(db, "predictions", poll.id), { status: "cancelled", cancelReason: reason, noticeSentAt: Date.now(), autoDeleteAt, closedAtMs: autoDeleteAt });
                                                                                                                                                                                                                                                                                                    await addDoc(collection(db, "predictionNotices"), { pollId: poll.id, title: poll.title, reason, refundedCount, autoDeleteAt, actor, time: Date.now() }).catch(() => {});
                                                                                                                                                                                                                                                                                                        await logAudit(actor, { pollId: poll.id, title: poll.title, opt1: poll.opt1, opt2: poll.opt2, p1: poll.p1 || 0, p2: poll.p2 || 0, action: "cancel", reason, refunded: refundedCount > 0 });
                                                                                                                                                                                                                                                                                                            return `Notice sent • ${refundedCount} refunded • Auto-delete in 2m`;
                                                                                                                                                                                                                                                                                                              }
                                                                                                                                                                                                                                                                                                                await deleteDoc(doc(db, "predictions", poll.id));
                                                                                                                                                                                                                                                                                                                  await logAudit(actor, { pollId: poll.id, title: poll.title, opt1: poll.opt1, opt2: poll.opt2, p1: poll.p1 || 0, p2: poll.p2 || 0, action: "delete", reason, refunded: refundedCount > 0 });
                                                                                                                                                                                                                                                                                                                    return `Deleted • ${refundedCount} refunded`;
                                                                                                                                                                                                                                                                                                                    }

                                                                                                                                                                                                                                                                                                                    export const autoDeleteExpiredPoll = (id: PollSlot) => deleteDoc(doc(db, "predictions", id)).catch(() => {});
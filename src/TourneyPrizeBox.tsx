import { useState } from "react";
import { canManageMatchLifecycle, canManagePayments, type StaffRole } from "./modService";
import {
  deleteCompletedMatch,
  getPrizeSplitsEntries,
  givePrizeToSlot,
  markMatchCompleted,
  previewAutoPayouts,
  type Tourney,
} from "./TourneyOps";

export default function TourneyPrizeBox({
  t,
  setMsg,
  role = "user",
  actorName = "Staff",
  actorEmail = "",
}: {
  t: Tourney;
  setMsg: (m: string) => void;
  role?: StaffRole;
  actorName?: string;
  actorEmail?: string;
}) {
  const [slotNo, setSlotNo] = useState<number>(t.slots?.[0]?.slotNo || 1);
  const [amt, setAmt] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const slots = t.slots || [];

  const canPay = canManagePayments(role);
  const canLifecycle = canManageMatchLifecycle(role);
  const actor = { name: actorName, email: actorEmail, role };
  const splits = getPrizeSplitsEntries(t.prizeDistribution);
  const autoPreview = previewAutoPayouts(t);
  const autoTotal = autoPreview.reduce((sum, x) => sum + x.amount, 0);

  if (!canPay && !canLifecycle) {
    return (
      <div style={{ padding: 10, borderRadius: 8, background: "rgba(255,255,255,0.04)", fontSize: 11.5, color: "#94a3b8" }}>
        Host role শুধু ম্যাচ পরিচালনা ও Point Table করতে পারবেন। Payment, Complete বা Delete করতে Admin/Mod/Owner প্রয়োজন।
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 7, padding: 10, borderRadius: 11, background: "rgba(255,255,255,0.035)", border: "1px solid rgba(255,255,255,0.1)", fontSize: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <b>Prize &amp; Result (Pool: {t.prize || "TBA"})</b>
        {t.prizesAutoPaid && (
          <span style={{ fontSize: 9.5, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: "rgba(16,185,129,0.18)", color: "#6ee7b7" }}>
            AUTO-PAID ✓
          </span>
        )}
      </div>

      {/* Compact #1–#12 auto payout summary */}
      {splits.length > 0 && (
        <div
          style={{
            padding: "6px 8px",
            borderRadius: 9,
            background: "rgba(250,204,21,0.08)",
            border: "1px solid rgba(250,204,21,0.28)",
            display: "grid",
            gap: 4,
            fontSize: 10.5,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {splits.map((s) => (
              <span
                key={s.rank}
                style={{
                  padding: "2px 6px",
                  borderRadius: 6,
                  background: "rgba(4,9,7,0.7)",
                  color: s.rank === 1 ? "#fde047" : "#e2e8f0",
                  fontWeight: 800,
                  fontSize: 9.5,
                }}
              >
                #{s.rank} ৳{s.amount}
              </span>
            ))}
          </div>
          {!t.prizesAutoPaid && (
            <div style={{ fontSize: 10, color: autoPreview.length > 0 ? "#86efac" : "#fca5a5", fontWeight: 700 }}>
              {autoPreview.length > 0
                ? `Complete করলে Point Table অনুযায়ী ${autoPreview.length} team-কে auto ৳${autoTotal} পাঠানো হবে।`
                : "Auto payout-এর জন্য আগে Point Table save করুন।"}
            </div>
          )}
        </div>
      )}

      {canPay ? (
        slots.length > 0 ? (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <select value={slotNo} onChange={(e) => setSlotNo(Number(e.target.value))}>
              {slots.map((s) => (
                <option key={s.slotNo} value={s.slotNo}>
                  #{s.slotNo} {s.teamName} (Won: ৳{s.prizeWon || 0})
                </option>
              ))}
            </select>
            <input
              type="number"
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
              placeholder="Manual ৳"
              style={{ maxWidth: 100 }}
            />
            <button
              type="button"
              className="button-submit"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await givePrizeToSlot(t, slotNo, Number(amt) || 0, setMsg, actor);
                setAmt("");
                setBusy(false);
              }}
            >
              Send Prize
            </button>
          </div>
        ) : (
          <span style={{ opacity: 0.7 }}>No slots joined.</span>
        )
      ) : (
        <span style={{ fontSize: 11, color: "#fde047" }}>
          Manual Prize পাঠানো শুধুমাত্র Mod ও Owner এর জন্য।
        </span>
      )}

      {canLifecycle && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            className="button-submit"
            disabled={busy || t.status === "Completed"}
            style={{ background: "linear-gradient(135deg,#10b981,#059669)", fontSize: 11, padding: "6px 11px" }}
            onClick={async () => {
              setBusy(true);
              await markMatchCompleted(t, setMsg, actor);
              setBusy(false);
            }}
          >
            {autoPreview.length > 0 && !t.prizesAutoPaid
              ? `Complete & Auto Pay (৳${autoTotal})`
              : "Mark Completed"}
          </button>
          {!confirmDel ? (
            <button
              type="button"
              className="logout-btn"
              style={{ color: "#f87171" }}
              onClick={() => setConfirmDel(true)}
            >
              Delete Match
            </button>
          ) : (
            <>
              <button
                type="button"
                className="button-submit"
                style={{ background: "#dc2626", borderColor: "#dc2626" }}
                onClick={() => deleteCompletedMatch(t, setMsg, actor)}
              >
                Confirm Delete
              </button>
              <button type="button" className="logout-btn" onClick={() => setConfirmDel(false)}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
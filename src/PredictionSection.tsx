import { useEffect, useMemo, useState } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import {
  Activity,
  Award,
  BarChart3,
  Clock,
  History,
  Plus,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { formatCoins } from "./coinRules";
import { auth, db } from "./firebase";
import { useAuthGate } from "./AuthGate";
import { autoDeleteExpiredPoll, logAudit, runModAction } from "./predictionAudit";
import type { AuditEntry } from "./predictionAudit";
import { calcPool, placePick, POLL_SLOTS } from "./predictionApi";
import type { HistoryItem, Poll, PollSlot, Side } from "./predictionApi";
import { fmtAuditDT, getCategoryStyle, humanizeAction } from "./historyPdf";

interface Props {
  wKey: string;
  userName?: string;
  coins: number;
  canEdit: boolean;
}

type Pending = { id: PollSlot; kind: "win" | "cancel" | "delete"; winner?: Side } | null;

type EntryDoc = {
  id: string;
  side1: number;
  side2: number;
  displayName?: string;
  updatedAt?: number;
};

type LiveRow = {
  key: string;
  maskedName: string;
  side: Side;
  sideLabel: string;
  amount: number;
  estWin: number;
  isMe: boolean;
  updatedAt: number;
};

const norm = (v?: string) => String(v || "").trim().toLowerCase();

/**
 * Masks a player's main name so only the first character and last character
 * are visible with **** in the middle (never exposing full emails).
 * Example: "ROBI SIR" -> "R****R", "Tasin" -> "T****n"
 */
function maskMainName(raw?: string): string {
  let clean = String(raw || "").trim();
  if (clean.includes("@")) clean = clean.split("@")[0] || "";
  clean = clean.replace(/\s+/g, " ").trim();
  if (!clean) return "P****r";
  const chars = Array.from(clean);
  if (chars.length === 1) return `${chars[0]}****`;
  return `${chars[0]}****${chars[chars.length - 1]}`;
}

function fmtCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/** Calculates real pool return when adding `addStake` to `side` (80% net pool distribution). */
function calcEstReturn(
  poll: Poll,
  side: Side,
  stakeAmt: number,
  alreadyInPool: boolean
): { payout: number; profit: number; mult: number } {
  const cleanStake = Math.max(0, Math.floor(stakeAmt));
  if (cleanStake <= 0) return { payout: 0, profit: 0, mult: 0 };
  const p1 = Math.max(0, Number(poll.p1 || 0));
  const p2 = Math.max(0, Number(poll.p2 || 0));
  const total = alreadyInPool ? p1 + p2 : p1 + p2 + cleanStake;
  const sidePool = alreadyInPool
    ? side === "side1"
      ? p1
      : p2
    : (side === "side1" ? p1 : p2) + cleanStake;
  const mult = sidePool > 0 ? (total * 0.8) / sidePool : 0;
  const payout = Math.floor(cleanStake * mult);
  return { payout, profit: payout - cleanStake, mult };
}

export default function PredictionSection({ wKey, userName, coins, canEdit }: Props) {
  const { isGuest, requireAuth } = useAuthGate();
  const [polls, setPolls] = useState<Partial<Record<PollSlot, Poll & { autoDeleteAt?: number }>>>({});
  const [entriesByPoll, setEntriesByPoll] = useState<Record<PollSlot, EntryDoc[]>>({
    poll_1: [],
    poll_2: [],
    poll_3: [],
  });
  const [nameMap, setNameMap] = useState<Record<string, string>>({});
  const [hist, setHist] = useState<HistoryItem[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [panel, setPanel] = useState<"none" | "history" | "create">("none");
  const [staffHistMode, setStaffHistMode] = useState<"all" | "mine">("all");
  const [sides, setSides] = useState<Record<PollSlot, Side>>({
    poll_1: "side1",
    poll_2: "side1",
    poll_3: "side1",
  });
  const [amts, setAmts] = useState<Record<PollSlot, string>>({
    poll_1: "",
    poll_2: "",
    poll_3: "",
  });
  const [slip, setSlip] = useState<PollSlot | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [reason, setReason] = useState("");
  const [slot, setSlot] = useState<PollSlot>("poll_1");
  const [f, setF] = useState({ t: "", o1: "", o2: "", m: "15" });
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [liveModalPoll, setLiveModalPoll] = useState<PollSlot | null>(null);
  const [liveFilter, setLiveFilter] = useState<"all" | Side>("all");

  const actor = auth?.currentUser?.email || wKey || "mod";
  const myResolvedName = String(
    userName || nameMap[norm(wKey)] || auth?.currentUser?.displayName || ""
  ).trim();

  useEffect(() => {
    const unsubs = [
      ...POLL_SLOTS.flatMap((id) => [
        onSnapshot(doc(db, "predictions", id), (s) =>
          setPolls((p) => ({ ...p, [id]: s.exists() ? (s.data() as Poll) : undefined }))
        ),
        onSnapshot(
          collection(db, "predictions", id, "entries"),
          (s) => {
            const list: EntryDoc[] = s.docs.map((d) => {
              const data = d.data() as {
                side1?: number;
                side2?: number;
                displayName?: string;
                updatedAt?: number;
              };
              return {
                id: d.id,
                side1: Math.max(0, Number(data.side1 || 0)),
                side2: Math.max(0, Number(data.side2 || 0)),
                displayName: data.displayName || "",
                updatedAt: Number(data.updatedAt || 0),
              };
            });
            setEntriesByPoll((prev) => ({ ...prev, [id]: list }));
          },
          () => {}
        ),
      ]),
      onSnapshot(
        collection(db, "users"),
        (s) => {
          const map: Record<string, string> = {};
          s.docs.forEach((d) => {
            const data = d.data() as { name?: string; email?: string; username?: string };
            const nm = String(data.name || data.username || "").trim();
            if (!nm) return;
            if (d.id) map[norm(d.id)] = nm;
            if (data.email) map[norm(data.email)] = nm;
            if (data.username) map[norm(data.username)] = nm;
          });
          setNameMap(map);
        },
        () => {}
      ),
    ];

    const uh = wKey
      ? onSnapshot(
          query(collection(db, "coinWallets", wKey, "predictionHistory"), orderBy("time", "desc"), limit(20)),
          (s) => setHist(s.docs.map((d) => d.data() as HistoryItem))
        )
      : () => {};

    const ua = canEdit
      ? onSnapshot(
          query(collection(db, "predictionAuditLog"), orderBy("time", "desc"), limit(35)),
          (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, "id">) }))),
          () => {}
        )
      : () => {
          setLogs([]);
        };

    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      unsubs.forEach((x) => x());
      uh();
      ua();
      window.clearInterval(t);
    };
  }, [wKey, canEdit]);

  useEffect(() => {
    POLL_SLOTS.forEach((id) => {
      const p = polls[id];
      const delAt =
        p?.autoDeleteAt || (p?.status === "settled" && p.closedAtMs ? p.closedAtMs + 120_000 : 0);
      if (p && p.status !== "open" && delAt && now >= delAt) autoDeleteExpiredPoll(id);
    });
  }, [polls, now]);

  const live = POLL_SLOTS.map((id) => polls[id]).filter(
    (p): p is Poll & { autoDeleteAt?: number } => !!p && p.active !== false
  );

  const createPoll = async () => {
    if (busy || !canEdit || !f.t.trim() || !f.o1.trim() || !f.o2.trim()) {
      return setInfo("Title ও দুটি Option দিন।");
    }
    setBusy(true);
    try {
      await setDoc(doc(db, "predictions", slot), {
        id: slot,
        title: f.t.trim(),
        opt1: f.o1.trim(),
        opt2: f.o2.trim(),
        p1: 0,
        p2: 0,
        active: true,
        status: "open",
        endsAt: Date.now() + Math.max(1, Number(f.m) || 15) * 60000,
        createdBy: actor,
        createdAt: serverTimestamp(),
      });
      await logAudit(actor, {
        pollId: slot,
        title: f.t.trim(),
        opt1: f.o1.trim(),
        opt2: f.o2.trim(),
        p1: 0,
        p2: 0,
        action: "created",
      });
      setF({ t: "", o1: "", o2: "", m: "15" });
      setPanel("none");
      setInfo(`${slot.toUpperCase()} is now live.`);
    } catch (e: any) {
      setInfo(e?.message || "Create failed");
    } finally {
      setBusy(false);
    }
  };

  const doPick = async (id: PollSlot) => {
    if (!requireAuth("Sign in or create an account to place a poll pick.")) return;
    const val = Math.max(0, Math.floor(Number(amts[id]) || 0));
    const p = polls[id];
    if (busy || !p || val <= 0 || val > coins) return;
    setBusy(true);
    try {
      const msg = await placePick(id, wKey, sides[id], val, myResolvedName);
      await logAudit(actor, {
        pollId: id,
        title: p.title,
        opt1: p.opt1,
        opt2: p.opt2,
        p1: p.p1 || 0,
        p2: p.p2 || 0,
        action: `pick:${sides[id]}:${val}`,
      });
      setInfo(msg);
      setAmts((a) => ({ ...a, [id]: "" }));
      setSlip(null);
    } catch (e: any) {
      setInfo(e?.message || "Order failed");
    } finally {
      setBusy(false);
    }
  };

  const doMod = async (poll: Poll) => {
    if (!pending || pending.id !== poll.id || busy) return;
    if (pending.kind === "cancel" && !reason.trim()) return setInfo("Cancel notice-এর কারণ লিখুন।");
    setBusy(true);
    const act = pending;
    const note = reason.trim();
    setPending(null);
    setReason("");
    try {
      setInfo(await runModAction(poll, act.kind, note, actor, act.winner));
    } catch (e: any) {
      setInfo(e?.message || "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const activeModalPoll = liveModalPoll ? polls[liveModalPoll] : undefined;
  const activeModalRows: LiveRow[] = useMemo(() => {
    if (!liveModalPoll || !activeModalPoll) return [];
    const list = entriesByPoll[liveModalPoll] || [];
    const rows: LiveRow[] = [];
    const poolStats = calcPool(activeModalPoll.p1 || 0, activeModalPoll.p2 || 0);

    for (const e of list) {
      const rawName = e.displayName || nameMap[norm(e.id)] || e.id;
      const maskedName = maskMainName(rawName);
      const isMe = norm(e.id) === norm(wKey);

      if (e.side1 > 0 && (liveFilter === "all" || liveFilter === "side1")) {
        rows.push({
          key: `${e.id}_s1`,
          maskedName,
          side: "side1",
          sideLabel: activeModalPoll.opt1,
          amount: e.side1,
          estWin: poolStats.m1 > 0 ? Math.floor(e.side1 * poolStats.m1) : 0,
          isMe,
          updatedAt: e.updatedAt || 0,
        });
      }
      if (e.side2 > 0 && (liveFilter === "all" || liveFilter === "side2")) {
        rows.push({
          key: `${e.id}_s2`,
          maskedName,
          side: "side2",
          sideLabel: activeModalPoll.opt2,
          amount: e.side2,
          estWin: poolStats.m2 > 0 ? Math.floor(e.side2 * poolStats.m2) : 0,
          isMe,
          updatedAt: e.updatedAt || 0,
        });
      }
    }

    return rows.sort((a, b) => b.amount - a.amount || b.updatedAt - a.updatedAt);
  }, [liveModalPoll, activeModalPoll, entriesByPoll, nameMap, liveFilter, wKey]);

  const activeModalJoinedCount = useMemo(() => {
    if (!liveModalPoll) return 0;
    return (entriesByPoll[liveModalPoll] || []).filter((e) => e.side1 + e.side2 > 0).length;
  }, [liveModalPoll, entriesByPoll]);

  return (
    <div style={{ display: "grid", gap: 12, color: "#f8fafc" }}>
      {/* Trading Terminal Toolbar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          padding: "10px 12px",
          borderRadius: 14,
          background: "#0a0f0c",
          border: "1px solid rgba(255,255,255,0.09)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            onClick={() => setPanel(panel === "history" ? "none" : "history")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "6px 11px",
              borderRadius: 9,
              border: `1px solid ${panel === "history" ? "rgba(57,255,20,0.45)" : "rgba(255,255,255,0.12)"}`,
              background: panel === "history" ? "rgba(57,255,20,0.14)" : "rgba(255,255,255,0.04)",
              color: panel === "history" ? "#86efac" : "#cbd5e1",
              fontSize: 11.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <History size={13} /> History
          </button>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: "#94a3b8",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            Markets {live.length}/3
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: "#fde047",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCoins(coins)} <span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600 }}>COINS</span>
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() => setPanel(panel === "create" ? "none" : "create")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 11px",
                borderRadius: 9,
                border: "none",
                background: "#22c55e",
                color: "#041108",
                fontSize: 11.5,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              <Plus size={13} /> New Poll
            </button>
          )}
        </div>
      </div>

      {info && (
        <div
          style={{
            fontSize: 12,
            color: "#86efac",
            fontWeight: 700,
            padding: "9px 12px",
            borderRadius: 11,
            background: "rgba(34,197,94,0.1)",
            border: "1px solid rgba(34,197,94,0.3)",
          }}
        >
          {info}
        </div>
      )}

      {/* Create Poll Form (Staff Only) */}
      {panel === "create" && canEdit && (
        <div
          style={{
            display: "grid",
            gap: 8,
            padding: 13,
            borderRadius: 14,
            background: "#0b110e",
            border: "1px solid rgba(34,197,94,0.32)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: 12.5, color: "#86efac", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <TrendingUp size={14} /> Launch Market Poll
            </b>
            <button
              type="button"
              onClick={() => setPanel("none")}
              style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}
            >
              <X size={15} />
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 6 }}>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as PollSlot)}
              style={{ background: "#050806", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 9, padding: "8px 10px", fontSize: 12 }}
            >
              {POLL_SLOTS.map((s) => (
                <option key={s} value={s}>{s.toUpperCase()}</option>
              ))}
            </select>
            <input
              type="number"
              value={f.m}
              onChange={(e) => setF({ ...f, m: e.target.value })}
              placeholder="Mins"
              style={{ background: "#050806", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 9, padding: "8px 10px", fontSize: 12 }}
            />
          </div>
          <input
            value={f.t}
            onChange={(e) => setF({ ...f, t: e.target.value })}
            placeholder="Market question (e.g. Who wins Match 1?)"
            style={{ background: "#050806", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 9, padding: "9px 10px", fontSize: 12.5 }}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <input
              value={f.o1}
              onChange={(e) => setF({ ...f, o1: e.target.value })}
              placeholder="Side 1 (Long)"
              style={{ background: "#050806", color: "#f8fafc", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 9, padding: "9px 10px", fontSize: 12 }}
            />
            <input
              value={f.o2}
              onChange={(e) => setF({ ...f, o2: e.target.value })}
              placeholder="Side 2 (Short)"
              style={{ background: "#050806", color: "#f8fafc", border: "1px solid rgba(244,63,94,0.3)", borderRadius: 9, padding: "9px 10px", fontSize: 12 }}
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={createPoll}
            style={{
              padding: "9px 14px",
              borderRadius: 10,
              border: "none",
              background: "#22c55e",
              color: "#041108",
              fontSize: 12.5,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            Publish Live Market
          </button>
        </div>
      )}

      {/* History Panel */}
      {panel === "history" && (
        <div
          style={{
            display: "grid",
            gap: 8,
            padding: 12,
            borderRadius: 14,
            background: "#0b110e",
            border: "1px solid rgba(255,255,255,0.1)",
            fontSize: 11,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <b style={{ fontSize: 12.5, color: "#f8fafc" }}>
              {canEdit && staffHistMode === "all" ? "Poll Activity History" : "My Poll History"}
            </b>
            {canEdit && (
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setStaffHistMode("all")}
                  style={{
                    padding: "4px 9px",
                    borderRadius: 7,
                    border: "none",
                    background: staffHistMode === "all" ? "#22c55e" : "rgba(255,255,255,0.08)",
                    color: staffHistMode === "all" ? "#041108" : "#cbd5e1",
                    fontSize: 10.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  All Activity
                </button>
                <button
                  type="button"
                  onClick={() => setStaffHistMode("mine")}
                  style={{
                    padding: "4px 9px",
                    borderRadius: 7,
                    border: "none",
                    background: staffHistMode === "mine" ? "#22c55e" : "rgba(255,255,255,0.08)",
                    color: staffHistMode === "mine" ? "#041108" : "#cbd5e1",
                    fontSize: 10.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  My Picks
                </button>
              </div>
            )}
          </div>

          {!canEdit || staffHistMode === "mine" ? (
            hist.length ? (
              <div style={{ display: "grid", gap: 6, maxHeight: 240, overflowY: "auto" }}>
                {hist.map((h, i) => {
                  const raw = h as any;
                  const ts = Number(raw.time) || 0;
                  const isWon = String(h.status || "").toLowerCase().includes("won");
                  const isRef = String(h.status || "").toLowerCase().includes("refund");
                  const accent = isWon ? "#4ade80" : isRef ? "#fde047" : "#fca5a5";
                  const winSideTxt = raw.winnerSide === "side1" ? "Side 1" : raw.winnerSide === "side2" ? "Side 2" : "";
                  const winName =
                    raw.winnerLabel || (raw.winnerSide === "side1" ? raw.opt1 : raw.winnerSide === "side2" ? raw.opt2 : "");
                  const winnerDisplay = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
                  return (
                    <div
                      key={i}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        display: "grid",
                        gap: 4,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <b style={{ fontSize: 11.5, color: "#f8fafc" }}>{raw.title || raw.pollTitle || "Prediction Poll"}</b>
                        <span style={{ fontSize: 10, fontWeight: 800, color: accent }}>{isWon ? "WON" : isRef ? "REFUND" : "ORDER"}</span>
                      </div>
                      {winnerDisplay && (
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: "#86efac" }}>
                          Winner: {winnerDisplay}
                        </div>
                      )}
                      <div style={{ fontSize: 10.5, color: "#cbd5e1" }}>{h.status}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "#94a3b8", gap: 4 }}>
                        <span>{raw.settledBy ? `By ${raw.settledBy}` : ""}</span>
                        <span>{fmtAuditDT(ts)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ color: "#94a3b8", textAlign: "center", padding: 12 }}>No poll history yet.</div>
            )
          ) : logs.length ? (
            <div style={{ display: "grid", gap: 6, maxHeight: 280, overflowY: "auto" }}>
              {logs.map((a) => {
                const isCancelOrDel = a.action.includes("cancel") || a.action.includes("delete");
                const isSettled = a.action === "settled" || Boolean(a.winnerSide || a.winnerLabel);
                const st = getCategoryStyle(isCancelOrDel ? "DELETE" : isSettled ? "WALLET" : "POLL");
                const winSideTxt = a.winnerSide === "side1" ? "Side 1" : a.winnerSide === "side2" ? "Side 2" : "";
                const winName =
                  a.winnerLabel || (a.winnerSide === "side1" ? a.opt1 : a.winnerSide === "side2" ? a.opt2 : "");
                const winnerDisplay = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
                const pickMatch = a.action.startsWith("pick:") ? a.action.split(":") : null;
                return (
                  <div
                    key={a.id}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <b style={{ fontSize: 11, color: "#f8fafc" }}>
                        {a.pollId.toUpperCase()} · {pickMatch ? `Order Placed (${pickMatch[2]} Coins)` : humanizeAction(a.action)}
                      </b>
                      <span style={{ fontSize: 9.5, color: st.fg, fontWeight: 800 }}>{fmtAuditDT(a.time)}</span>
                    </div>
                    {winnerDisplay && (
                      <div style={{ fontSize: 10.5, fontWeight: 800, color: "#86efac" }}>
                        Winner: {winnerDisplay}
                      </div>
                    )}
                    <div style={{ fontSize: 10.5, color: "#cbd5e1" }}>
                      {a.title} · {a.opt1} vs {a.opt2}
                      {a.reason ? <div style={{ color: "#fde047", marginTop: 2 }}>Reason: {a.reason}</div> : null}
                    </div>
                    <div style={{ fontSize: 9.5, color: "#94a3b8" }}>By {a.actor || "System"}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ color: "#94a3b8", textAlign: "center", padding: 12 }}>No poll activity yet.</div>
          )}
        </div>
      )}

      {/* Empty Market State */}
      {live.length === 0 && panel === "none" && (
        <div
          style={{
            textAlign: "center",
            padding: "28px 16px",
            borderRadius: 16,
            background: "#0a0f0c",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "#94a3b8",
            fontSize: 12.5,
          }}
        >
          No active trading markets right now.
        </div>
      )}

      {/* LIVE TRADING MARKET CARDS */}
      {live.map((poll) => {
        const rem = Math.max(0, Math.floor((poll.endsAt - now) / 1000));
        const open = poll.status === "open" && rem > 0;
        const stats = calcPool(poll.p1 || 0, poll.p2 || 0);
        const sel = sides[poll.id];
        const val = Math.max(0, Math.floor(Number(amts[poll.id]) || 0));
        const notice = (poll as Poll & { cancelReason?: string }).cancelReason;
        const leftDel = poll.autoDeleteAt ? Math.max(0, Math.ceil((poll.autoDeleteAt - now) / 1000)) : 0;

        const pollEntries = entriesByPoll[poll.id] || [];
        const joinedCount = pollEntries.filter((e) => e.side1 + e.side2 > 0).length;
        const myEntry = pollEntries.find((e) => norm(e.id) === norm(wKey));
        const myStake = {
          side1: myEntry?.side1 || 0,
          side2: myEntry?.side2 || 0,
        };

        const estOrder = calcEstReturn(poll, sel, val, false);
        const selOptionLabel = sel === "side1" ? poll.opt1 : poll.opt2;
        const selAccent = sel === "side1" ? "#22c55e" : "#f43f5e";

        return (
          <div
            key={poll.id}
            style={{
              borderRadius: 18,
              background: "linear-gradient(180deg, #0d1410 0%, #070b09 100%)",
              border: "1px solid rgba(255,255,255,0.1)",
              padding: 14,
              display: "grid",
              gap: 12,
              boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
            }}
          >
            {/* Market Top Row: Status + Timer on left, Clickable LIVE Participants on right */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                    color: open ? "#4ade80" : poll.status === "cancelled" ? "#fde047" : "#94a3b8",
                  }}
                >
                  {poll.status === "cancelled"
                    ? `CANCELLED · ${leftDel}s`
                    : open
                      ? "OPEN MARKET"
                      : poll.status.toUpperCase()}
                </span>
                {open && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      color: rem <= 60 ? "#fb7185" : "#cbd5e1",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <Clock size={11} /> {fmtCountdown(rem)}
                  </span>
                )}
              </div>

              {/* Top-Right Clickable LIVE Counter */}
              <button
                type="button"
                onClick={() => {
                  setLiveFilter("all");
                  setLiveModalPoll(poll.id);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: "1px solid rgba(34,197,94,0.42)",
                  background: "rgba(34,197,94,0.12)",
                  color: "#86efac",
                  fontSize: 11,
                  fontWeight: 800,
                  fontVariantNumeric: "tabular-nums",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <Activity size={12} />
                <span>LIVE {joinedCount}</span>
              </button>
            </div>

            {/* Market Title & Pool Volume */}
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: "#f8fafc", lineHeight: 1.25 }}>
                {poll.title}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 11,
                  color: "#94a3b8",
                  fontVariantNumeric: "tabular-nums",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <BarChart3 size={12} color="#64748b" /> Pool:{" "}
                  <b style={{ color: "#e2e8f0" }}>{formatCoins(stats.total)}</b>
                </span>
                <span>·</span>
                <span>Net Return Pool: 80%</span>
              </div>
            </div>

            {/* Cancel Notice */}
            {notice && (
              <div
                style={{
                  fontSize: 11.5,
                  color: "#fde047",
                  padding: "8px 10px",
                  borderRadius: 10,
                  background: "rgba(250,204,21,0.08)",
                  border: "1px solid rgba(250,204,21,0.28)",
                }}
              >
                {notice} {poll.status === "cancelled" ? `· auto-clears in ${leftDel}s` : ""}
              </div>
            )}

            {/* Winner Banner (Settled) */}
            {poll.status === "settled" && poll.winner && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  padding: "8px 12px",
                  borderRadius: 11,
                  background: "linear-gradient(90deg, rgba(16,185,129,0.22), rgba(250,204,21,0.14))",
                  border: "1px solid rgba(74,222,128,0.45)",
                  color: "#86efac",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <Award size={15} />
                <span>
                  Settled Winner: {poll.winner === "side1" ? poll.opt1 : poll.opt2}
                </span>
              </div>
            )}

            {/* Market Sentiment / Orderbook Depth Bar */}
            <div style={{ display: "grid", gap: 5 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  fontWeight: 800,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span style={{ color: "#4ade80" }}>{stats.pct1}%</span>
                <span style={{ color: "#fb7185" }}>{stats.pct2}%</span>
              </div>
              <div
                style={{
                  height: 7,
                  borderRadius: 999,
                  overflow: "hidden",
                  background: "rgba(244,63,94,0.85)",
                  display: "flex",
                }}
              >
                <div
                  style={{
                    width: `${stats.pct1}%`,
                    background: "linear-gradient(90deg, #16a34a, #4ade80)",
                    transition: "width 0.25s ease",
                  }}
                />
              </div>
            </div>

            {/* Side 1 (Long) & Side 2 (Short) Trading Cards — Show POTENTIAL WIN (never "Pick:") */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["side1", "side2"] as Side[]).map((s) => {
                const isSide1 = s === "side1";
                const isSelected = sel === s;
                const isWinSide = poll.status === "settled" && poll.winner === s;
                const poolAmt = isSide1 ? poll.p1 || 0 : poll.p2 || 0;
                const mult = isSide1 ? stats.m1 : stats.m2;
                const accent = isSide1 ? "#22c55e" : "#f43f5e";
                const softBg = isSide1 ? "rgba(34,197,94,0.12)" : "rgba(244,63,94,0.12)";
                const label = isSide1 ? poll.opt1 : poll.opt2;
                const myExisting = myStake[s];

                // What the trader wins if this side hits:
                // 1) If typing a stake right now -> preview live payout for that stake
                // 2) Else if they already hold a position on this side -> show their live Est. Win return
                // 3) Else -> show benchmark return for 100 coins
                const previewInfo =
                  val > 0
                    ? { label: `If ${formatCoins(val)} wins`, value: calcEstReturn(poll, s, val, false).payout }
                    : myExisting > 0
                      ? { label: "Est. Win Return", value: calcEstReturn(poll, s, myExisting, true).payout }
                      : { label: "100 Coins → Win", value: calcEstReturn(poll, s, 100, false).payout };

                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSides((p) => ({ ...p, [poll.id]: s }))}
                    style={{
                      textAlign: "left",
                      padding: "11px 11px",
                      borderRadius: 13,
                      background: isWinSide
                        ? "rgba(34,197,94,0.2)"
                        : isSelected
                          ? softBg
                          : "rgba(255,255,255,0.03)",
                      border: `1.5px solid ${
                        isWinSide ? "#4ade80" : isSelected ? accent : "rgba(255,255,255,0.09)"
                      }`,
                      color: "#f8fafc",
                      cursor: "pointer",
                      display: "grid",
                      gap: 7,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: isSelected || isWinSide ? "#ffffff" : "#e2e8f0",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {label}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: accent,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {mult > 0 ? `${mult.toFixed(2)}x` : "—"}
                      </span>
                    </div>

                    <div
                      style={{
                        paddingTop: 6,
                        borderTop: "1px solid rgba(255,255,255,0.07)",
                        display: "grid",
                        gap: 2,
                      }}
                    >
                      <span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600 }}>
                        {isWinSide ? "WON" : previewInfo.label}
                      </span>
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 900,
                          color: isWinSide ? "#86efac" : "#fde047",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {previewInfo.value > 0 ? `+${formatCoins(previewInfo.value)}` : "—"}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: 10,
                        color: "#94a3b8",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      Pool: {formatCoins(poolAmt)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Order Entry Ticket (Open Markets Only) */}
            {open && (
              <div
                style={{
                  display: "grid",
                  gap: 8,
                  padding: 11,
                  borderRadius: 13,
                  background: "#060908",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div style={{ display: "flex", gap: 6 }}>
                  {[50, 100, 250, 500].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setAmts((a) => ({ ...a, [poll.id]: String(Math.min(coins, q)) }))}
                      style={{
                        flex: 1,
                        padding: "6px 4px",
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,0.1)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#e2e8f0",
                        fontSize: 11,
                        fontWeight: 700,
                        fontVariantNumeric: "tabular-nums",
                        cursor: "pointer",
                      }}
                    >
                      {q}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAmts((a) => ({ ...a, [poll.id]: String(coins) }))}
                    style={{
                      flex: 1,
                      padding: "6px 4px",
                      borderRadius: 8,
                      border: `1px solid ${selAccent}`,
                      background: sel === "side1" ? "rgba(34,197,94,0.14)" : "rgba(244,63,94,0.14)",
                      color: sel === "side1" ? "#86efac" : "#fda4af",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    MAX
                  </button>
                </div>

                <div style={{ display: "flex", gap: 7 }}>
                  <input
                    type="number"
                    min={1}
                    value={amts[poll.id]}
                    onChange={(e) => setAmts((a) => ({ ...a, [poll.id]: e.target.value }))}
                    placeholder="Enter coins..."
                    style={{
                      flex: 1,
                      minWidth: 0,
                      background: "#0c120f",
                      color: "#f8fafc",
                      border: "1px solid rgba(255,255,255,0.14)",
                      borderRadius: 10,
                      padding: "9px 11px",
                      fontSize: 13,
                      fontWeight: 700,
                      fontVariantNumeric: "tabular-nums",
                      outline: "none",
                    }}
                  />
                  <button
                    type="button"
                    disabled={!isGuest && (busy || val <= 0 || val > coins)}
                    onClick={() => {
                      if (!requireAuth("Sign in or create an account to place a poll pick.")) return;
                      setSlip(poll.id);
                    }}
                    style={{
                      padding: "9px 15px",
                      borderRadius: 10,
                      border: "none",
                      background: isGuest || (val > 0 && val <= coins) ? selAccent : "rgba(255,255,255,0.1)",
                      color: isGuest || (val > 0 && val <= coins) ? "#050806" : "#64748b",
                      fontSize: 12,
                      fontWeight: 900,
                      cursor: val > 0 && val <= coins ? "pointer" : "default",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Buy {selOptionLabel.slice(0, 10)}
                  </button>
                </div>

                {/* Live Payout Summary Line */}
                {val > 0 && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 11.5,
                      color: "#94a3b8",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <span>
                      Est. Win ({selOptionLabel})
                    </span>
                    <b style={{ color: "#4ade80" }}>
                      {formatCoins(estOrder.payout)} coins ({estOrder.mult.toFixed(2)}x)
                    </b>
                  </div>
                )}
              </div>
            )}

            {/* Staff Controls */}
            {canEdit && (
              <div style={{ display: "grid", gap: 7, paddingTop: 4, borderTop: "1px solid rgba(255,255,255,0.07)" }}>

                {poll.status === "open" && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setPending({ id: poll.id, kind: "win", winner: "side1" })}
                      style={{
                        padding: "7px 8px",
                        borderRadius: 9,
                        border: "1px solid rgba(34,197,94,0.4)",
                        background: "rgba(34,197,94,0.14)",
                        color: "#86efac",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      Set Win: {poll.opt1}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setPending({ id: poll.id, kind: "win", winner: "side2" })}
                      style={{
                        padding: "7px 8px",
                        borderRadius: 9,
                        border: "1px solid rgba(244,63,94,0.4)",
                        background: "rgba(244,63,94,0.14)",
                        color: "#fda4af",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      Set Win: {poll.opt2}
                    </button>
                  </div>
                )}

                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                  {poll.status === "open" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setReason("");
                        setPending({ id: poll.id, kind: "cancel" });
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 8,
                        border: "1px solid rgba(250,204,21,0.35)",
                        background: "rgba(250,204,21,0.08)",
                        color: "#fde047",
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Cancel & Refund
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setReason("");
                      setPending({ id: poll.id, kind: "delete" });
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "5px 10px",
                      borderRadius: 8,
                      border: "1px solid rgba(248,113,113,0.35)",
                      background: "rgba(239,68,68,0.1)",
                      color: "#fca5a5",
                      fontSize: 10.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* LIVE PARTICIPANTS ORDER BOOK / LEADERBOARD MODAL */}
      {liveModalPoll && activeModalPoll && (
        <div
          onClick={() => setLiveModalPoll(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1850,
            background: "rgba(0,0,0,0.82)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 14,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(440px, 100%)",
              maxHeight: "82vh",
              display: "grid",
              gridTemplateRows: "auto auto auto 1fr",
              gap: 10,
              padding: 14,
              borderRadius: 20,
              background: "linear-gradient(180deg, #0e1612 0%, #070b09 100%)",
              border: "1px solid rgba(34,197,94,0.38)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.75)",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14.5, fontWeight: 900, color: "#f8fafc" }}>
                  <Users size={16} color="#4ade80" />
                  <span>Live Positions ({activeModalJoinedCount})</span>
                </div>
                <div style={{ fontSize: 11.5, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeModalPoll.title}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setLiveModalPoll(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  border: "none",
                  background: "rgba(255,255,255,0.08)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Summary Metrics */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 6,
                padding: 9,
                borderRadius: 12,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <div>
                <div style={{ fontSize: 9.5, color: "#94a3b8" }}>Total Pool</div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "#fde047" }}>
                  {formatCoins((activeModalPoll.p1 || 0) + (activeModalPoll.p2 || 0))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 9.5, color: "#4ade80", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeModalPoll.opt1}
                </div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "#86efac" }}>
                  {formatCoins(activeModalPoll.p1 || 0)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 9.5, color: "#fb7185", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeModalPoll.opt2}
                </div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "#fda4af" }}>
                  {formatCoins(activeModalPoll.p2 || 0)}
                </div>
              </div>
            </div>

            {/* Filter Tabs */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
              {(
                [
                  { k: "all", label: "All Sides" },
                  { k: "side1", label: activeModalPoll.opt1 },
                  { k: "side2", label: activeModalPoll.opt2 },
                ] as { k: "all" | Side; label: string }[]
              ).map((t) => {
                const active = liveFilter === t.k;
                const activeBg =
                  t.k === "side1"
                    ? "rgba(34,197,94,0.2)"
                    : t.k === "side2"
                      ? "rgba(244,63,94,0.2)"
                      : "rgba(56,189,248,0.2)";
                const activeFg =
                  t.k === "side1" ? "#86efac" : t.k === "side2" ? "#fda4af" : "#7dd3fc";
                return (
                  <button
                    key={t.k}
                    type="button"
                    onClick={() => setLiveFilter(t.k)}
                    style={{
                      padding: "7px 8px",
                      borderRadius: 9,
                      border: "none",
                      background: active ? activeBg : "rgba(255,255,255,0.05)",
                      color: active ? activeFg : "#cbd5e1",
                      fontSize: 11,
                      fontWeight: 800,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      cursor: "pointer",
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Sorted Highest-First Masked Leaderboard */}
            <div style={{ overflowY: "auto", display: "grid", gap: 5, alignContent: "start", minHeight: 120 }}>
              {activeModalRows.length === 0 ? (
                <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 12.5, padding: "28px 12px" }}>
                  No participants on this side yet.
                </div>
              ) : (
                activeModalRows.map((row, idx) => {
                  const isSide1 = row.side === "side1";
                  const rankColor =
                    idx === 0 ? "#fde047" : idx === 1 ? "#e2e8f0" : idx === 2 ? "#fdba74" : "#64748b";
                  return (
                    <div
                      key={row.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "9px 10px",
                        borderRadius: 11,
                        background: row.isMe
                          ? "rgba(56,189,248,0.12)"
                          : idx === 0
                            ? "rgba(250,204,21,0.08)"
                            : "rgba(255,255,255,0.03)",
                        border: `1px solid ${
                          row.isMe
                            ? "rgba(56,189,248,0.4)"
                            : idx === 0
                              ? "rgba(250,204,21,0.32)"
                              : "rgba(255,255,255,0.06)"
                        }`,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                        <span
                          style={{
                            width: 24,
                            fontSize: 11.5,
                            fontWeight: 900,
                            color: rankColor,
                            fontVariantNumeric: "tabular-nums",
                            flexShrink: 0,
                          }}
                        >
                          #{idx + 1}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: "#f8fafc",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {row.maskedName}
                            {row.isMe && (
                              <span style={{ fontSize: 10, color: "#7dd3fc", marginLeft: 5 }}>(You)</span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color: isSide1 ? "#4ade80" : "#fb7185",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {row.sideLabel}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 900, color: "#fde047" }}>
                          {formatCoins(row.amount)}
                        </div>
                        <div style={{ fontSize: 10, color: "#86efac", fontWeight: 600 }}>
                          Est. {formatCoins(row.estWin)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* BUY ORDER CONFIRMATION POPUP MODAL */}
      {slip &&
        polls[slip] &&
        (() => {
          const p = polls[slip]!;
          const sel = sides[slip];
          const val = Math.max(0, Math.floor(Number(amts[slip]) || 0));
          if (val <= 0) return null;
          const isSide1 = sel === "side1";
          const accent = isSide1 ? "#22c55e" : "#f43f5e";
          const sideLabel = isSide1 ? p.opt1 : p.opt2;
          const est = calcEstReturn(p, sel, val, false);
          return (
            <div
              onClick={() => !busy && setSlip(null)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 1900,
                background: "rgba(0,0,0,0.8)",
                backdropFilter: "blur(6px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: "min(380px, 100%)",
                  padding: 18,
                  borderRadius: 20,
                  background: "linear-gradient(180deg, #0e1612 0%, #070b09 100%)",
                  border: `1px solid ${isSide1 ? "rgba(34,197,94,0.48)" : "rgba(244,63,94,0.48)"}`,
                  boxShadow: "0 24px 60px rgba(0,0,0,0.78)",
                  display: "grid",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc" }}>
                      Confirm Order
                    </div>
                    <div style={{ fontSize: 12, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    disabled={busy}
                    onClick={() => setSlip(null)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      border: "none",
                      background: "rgba(255,255,255,0.08)",
                      color: "#fff",
                      display: "grid",
                      placeItems: "center",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: 8,
                    padding: 12,
                    borderRadius: 13,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    fontSize: 12.5,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#94a3b8" }}>Selected Side</span>
                    <b style={{ color: accent }}>{sideLabel}</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#94a3b8" }}>Order Stake</span>
                    <b style={{ color: "#f8fafc" }}>{formatCoins(val)} Coins</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#94a3b8" }}>Live Multiplier</span>
                    <b style={{ color: "#7dd3fc" }}>{est.mult.toFixed(2)}x</b>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingTop: 8,
                      borderTop: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <span style={{ color: "#cbd5e1", fontWeight: 700 }}>Est. Win Return</span>
                    <b style={{ fontSize: 16, color: "#fde047" }}>{formatCoins(est.payout)} Coins</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5 }}>
                    <span style={{ color: "#94a3b8" }}>Est. Profit</span>
                    <b style={{ color: est.profit >= 0 ? "#4ade80" : "#fb7185" }}>
                      {est.profit >= 0 ? "+" : ""}{formatCoins(est.profit)} Coins
                    </b>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSlip(null)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      border: "1px solid rgba(255,255,255,0.16)",
                      background: "rgba(255,255,255,0.05)",
                      color: "#e2e8f0",
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || val > coins}
                    onClick={() => doPick(slip)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      border: "none",
                      background: accent,
                      color: "#050806",
                      fontSize: 12.5,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    {busy ? "Placing..." : "Confirm Order"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* MOD / OWNER ACTION CONFIRMATION POPUP MODAL */}
      {canEdit &&
        pending &&
        polls[pending.id] &&
        (() => {
          const p = polls[pending.id]!;
          const stats = calcPool(p.p1 || 0, p.p2 || 0);
          const isWin = pending.kind === "win";
          const isCancel = pending.kind === "cancel";
          const isDelete = pending.kind === "delete";
          const winSide = pending.winner;
          const winLabel = winSide === "side1" ? p.opt1 : p.opt2;
          const winPool = winSide === "side1" ? p.p1 || 0 : p.p2 || 0;
          const winMult = winSide === "side1" ? stats.m1 : stats.m2;
          const borderCol = isWin
            ? "rgba(34,197,94,0.5)"
            : isCancel
              ? "rgba(250,204,21,0.5)"
              : "rgba(244,63,94,0.5)";
          const btnBg = isWin ? "#22c55e" : isCancel ? "#eab308" : "#ef4444";
          const btnFg = isDelete ? "#ffffff" : "#050806";
          const heading = isWin
            ? "Confirm Winning Side"
            : isCancel
              ? "Cancel & Refund Poll"
              : "Delete Poll";

          return (
            <div
              onClick={() => !busy && setPending(null)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 1900,
                background: "rgba(0,0,0,0.82)",
                backdropFilter: "blur(6px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: "min(390px, 100%)",
                  padding: 18,
                  borderRadius: 20,
                  background: "linear-gradient(180deg, #0e1612 0%, #070b09 100%)",
                  border: `1px solid ${borderCol}`,
                  boxShadow: "0 24px 60px rgba(0,0,0,0.78)",
                  display: "grid",
                  gap: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 900,
                        color: isWin ? "#86efac" : isCancel ? "#fde047" : "#fda4af",
                      }}
                    >
                      {heading}
                    </div>
                    <div style={{ fontSize: 12, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    disabled={busy}
                    onClick={() => setPending(null)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      border: "none",
                      background: "rgba(255,255,255,0.08)",
                      color: "#fff",
                      display: "grid",
                      placeItems: "center",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                {isWin && (
                  <div
                    style={{
                      display: "grid",
                      gap: 7,
                      padding: 12,
                      borderRadius: 13,
                      background: "rgba(34,197,94,0.08)",
                      border: "1px solid rgba(34,197,94,0.28)",
                      fontSize: 12.5,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#94a3b8" }}>Winner</span>
                      <b style={{ color: "#86efac" }}>{winLabel}</b>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#94a3b8" }}>Total Pool</span>
                      <b style={{ color: "#fde047" }}>{formatCoins(stats.total)}</b>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#94a3b8" }}>Winner Side Pool</span>
                      <b style={{ color: "#f8fafc" }}>{formatCoins(winPool)}</b>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#94a3b8" }}>Payout Multiplier</span>
                      <b style={{ color: "#4ade80" }}>{winMult > 0 ? `${winMult.toFixed(2)}x` : "—"}</b>
                    </div>
                  </div>
                )}

                {isCancel && (
                  <div style={{ display: "grid", gap: 8 }}>
                    <div style={{ fontSize: 12, color: "#cbd5e1", lineHeight: 1.45 }}>
                      All participants will be refunded automatically and the poll will auto-clear in 2 minutes.
                    </div>
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Enter cancel notice reason (required)..."
                      autoFocus
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        background: "#050806",
                        color: "#f8fafc",
                        border: "1px solid rgba(250,204,21,0.4)",
                        borderRadius: 11,
                        padding: "10px 12px",
                        fontSize: 12.5,
                      }}
                    />
                  </div>
                )}

                {isDelete && (
                  <div
                    style={{
                      padding: 11,
                      borderRadius: 12,
                      background: "rgba(239,68,68,0.1)",
                      border: "1px solid rgba(248,113,113,0.3)",
                      fontSize: 12,
                      color: "#fecaca",
                      lineHeight: 1.45,
                    }}
                  >
                    {p.status === "settled"
                      ? "This settled poll will be removed permanently from the live board."
                      : "Deleting without settling a winner will automatically refund every participant's coins."}
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPending(null)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      border: "1px solid rgba(255,255,255,0.16)",
                      background: "rgba(255,255,255,0.05)",
                      color: "#e2e8f0",
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || (isCancel && !reason.trim())}
                    onClick={() => doMod(p)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      border: "none",
                      background: isCancel && !reason.trim() ? "rgba(255,255,255,0.12)" : btnBg,
                      color: isCancel && !reason.trim() ? "#64748b" : btnFg,
                      fontSize: 12.5,
                      fontWeight: 900,
                      cursor: isCancel && !reason.trim() ? "default" : "pointer",
                    }}
                  >
                    {busy
                      ? "Working..."
                      : isWin
                        ? "Confirm Winner"
                        : isCancel
                          ? "Confirm Cancel"
                          : "Confirm Delete"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
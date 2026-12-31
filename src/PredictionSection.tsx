import { useEffect, useState } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { formatCoins } from "./coinRules";
import { auth, db } from "./firebase";
import { autoDeleteExpiredPoll, logAudit, runModAction } from "./predictionAudit";
import type { AuditEntry } from "./predictionAudit";
import { calcPool, placePick, POLL_SLOTS } from "./predictionApi";
import type { HistoryItem, Poll, PollSlot, Side } from "./predictionApi";
import { fmtAuditDT, getCategoryStyle, humanizeAction } from "./historyPdf";

interface Props { wKey: string; coins: number; canEdit: boolean; }
type Pending = { id: PollSlot; kind: "win" | "cancel" | "delete"; winner?: Side } | null;
const S = (bg: string, c: string, extra?: object) => ({ borderRadius: 8, background: bg, color: c, border: "none", fontWeight: 800, fontSize: 11, padding: "6px 9px", cursor: "pointer", ...extra } as const);

export default function PredictionSection({ wKey, coins, canEdit }: Props) {
  const [polls, setPolls] = useState<Partial<Record<PollSlot, Poll & { autoDeleteAt?: number }>>>({});
    const [picks, setPicks] = useState<Partial<Record<PollSlot, { side1: number; side2: number }>>>({});
      const [hist, setHist] = useState<HistoryItem[]>([]); const [logs, setLogs] = useState<AuditEntry[]>([]);
        const [panel, setPanel] = useState<"none" | "history" | "create">("none");
        const [staffHistMode, setStaffHistMode] = useState<"all" | "mine">("all");
          const [sides, setSides] = useState<Record<PollSlot, Side>>({ poll_1: "side1", poll_2: "side1", poll_3: "side1" });
            const [amts, setAmts] = useState<Record<PollSlot, string>>({ poll_1: "", poll_2: "", poll_3: "" });
              const [slip, setSlip] = useState<PollSlot | null>(null); const [pending, setPending] = useState<Pending>(null); const [reason, setReason] = useState("");
                const [slot, setSlot] = useState<PollSlot>("poll_1"); const [f, setF] = useState({ t: "", o1: "", o2: "", m: "15" });
                  const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false); const [now, setNow] = useState(Date.now());
                    const actor = auth?.currentUser?.email || wKey || "mod";

                      useEffect(() => {
                          const u = POLL_SLOTS.flatMap((id) => [
                                onSnapshot(doc(db, "predictions", id), (s) => setPolls((p) => ({ ...p, [id]: s.exists() ? (s.data() as Poll) : undefined }))),
                                      onSnapshot(doc(db, "predictions", id, "entries", wKey || "guest"), (s) => setPicks((p) => ({ ...p, [id]: s.exists() ? (s.data() as { side1: number; side2: number }) : { side1: 0, side2: 0 } }))),
                                          ]);
                                              const uh = wKey ? onSnapshot(query(collection(db, "coinWallets", wKey, "predictionHistory"), orderBy("time", "desc"), limit(20)), (s) => setHist(s.docs.map((d) => d.data() as HistoryItem))) : () => {};
                                                  const ua = canEdit ? onSnapshot(query(collection(db, "predictionAuditLog"), orderBy("time", "desc"), limit(35)), (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, "id">) }))), () => {}) : () => { setLogs([]); };
                                                      const t = setInterval(() => setNow(Date.now()), 1000);
                                                          return () => { u.forEach((x) => x()); uh(); ua(); clearInterval(t); };
                                                            }, [wKey, canEdit]);

                                                              useEffect(() => { POLL_SLOTS.forEach((id) => { const p = polls[id], delAt = p?.autoDeleteAt || (p?.status === "settled" && p.closedAtMs ? p.closedAtMs + 120_000 : 0); if (p && p.status !== "open" && delAt && now >= delAt) autoDeleteExpiredPoll(id); }); }, [polls, now]);
                                                                const live = POLL_SLOTS.map((id) => polls[id]).filter((p): p is Poll & { autoDeleteAt?: number } => !!p && p.active !== false);

                                                                  const createPoll = async () => {
                                                                      if (busy || !canEdit || !f.t.trim() || !f.o1.trim() || !f.o2.trim()) return setInfo("Title ও দুটি Option দিন।");
                                                                          setBusy(true);
                                                                              try { await setDoc(doc(db, "predictions", slot), { id: slot, title: f.t.trim(), opt1: f.o1.trim(), opt2: f.o2.trim(), p1: 0, p2: 0, active: true, status: "open", endsAt: Date.now() + Math.max(1, Number(f.m) || 15) * 60000, createdBy: actor, createdAt: serverTimestamp() }); await logAudit(actor, { pollId: slot, title: f.t.trim(), opt1: f.o1.trim(), opt2: f.o2.trim(), p1: 0, p2: 0, action: "created" }); setF({ t: "", o1: "", o2: "", m: "15" }); setPanel("none"); setInfo(`${slot} লাইভ।`); }
                                                                                  catch (e: any) { setInfo(e?.message || "Create failed"); } finally { setBusy(false); }
                                                                                    };

                                                                                      const doPick = async (id: PollSlot) => {
                                                                                          const val = Math.max(0, Math.floor(Number(amts[id]) || 0)), p = polls[id];
                                                                                              if (busy || !p || val <= 0 || val > coins) return;
                                                                                                  setBusy(true);
                                                                                                      try { const msg = await placePick(id, wKey, sides[id], val); await logAudit(actor, { pollId: id, title: p.title, opt1: p.opt1, opt2: p.opt2, p1: p.p1 || 0, p2: p.p2 || 0, action: `pick:${sides[id]}:${val}` }); setInfo(msg); setAmts((a) => ({ ...a, [id]: "" })); setSlip(null); }
                                                                                                          catch (e: any) { setInfo(e?.message || "Pick failed"); } finally { setBusy(false); }
                                                                                                            };

                                                                                                              const doMod = async (poll: Poll) => {
                                                                                                                  if (!pending || pending.id !== poll.id || busy) return;
                                                                                                                      if (pending.kind === "cancel" && !reason.trim()) return setInfo("Cancel notice-এর কারণ লিখুন।");
                                                                                                                          setBusy(true); const act = pending, note = reason.trim(); setPending(null); setReason("");
                                                                                                                              try { setInfo(await runModAction(poll, act.kind, note, actor, act.winner)); } catch (e: any) { setInfo(e?.message || "Action failed"); } finally { setBusy(false); }
                                                                                                                                };

                                                                                                                                  return (
                                                                                                                                      <div style={{ display: "grid", gap: 10, color: "#fff" }}>
                                                                                                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, padding: 11, borderRadius: 16, background: "#0c1510", border: "1px solid rgba(57,255,20,0.28)" }}>
                                                                                                                                                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}><button type="button" onClick={() => setPanel(panel === "history" ? "none" : "history")} style={S("#1e293b", "#39ff14")}>History</button><strong style={{ fontSize: 13 }}>({live.length}/3)</strong></div>
                                                                                                                                                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}><span style={{ fontSize: 11, color: "#fde047" }}>🪙 {formatCoins(coins)}</span>{canEdit && <button type="button" onClick={() => setPanel(panel === "create" ? "none" : "create")} style={S("#39ff14", "#050806")}>+ Poll</button>}</div>
                                                                                                                                                                  </div>
                                                                                                                                                                        {info && <div style={{ fontSize: 12, color: "#39ff14", padding: "8px 12px", borderRadius: 12, background: "rgba(57,255,20,0.1)" }}>{info}</div>}
                                                                                                                                                                              {panel === "create" && canEdit && <div style={{ display: "grid", gap: 7, padding: 12, borderRadius: 14, background: "#0c1410", border: "1px solid rgba(57,255,20,0.3)" }}><div style={{ display: "flex", gap: 6 }}><select value={slot} onChange={(e) => setSlot(e.target.value as PollSlot)} style={{ background: "#070b09", color: "#fff", borderRadius: 8, padding: 7 }}>{POLL_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}</select><input type="number" value={f.m} onChange={(e) => setF({ ...f, m: e.target.value })} placeholder="Mins" style={{ width: 76, background: "#070b09", color: "#fff", borderRadius: 8, padding: 7 }} /></div><input value={f.t} onChange={(e) => setF({ ...f, t: e.target.value })} placeholder="Title" style={{ background: "#070b09", color: "#fff", borderRadius: 8, padding: 8 }} /><div style={{ display: "flex", gap: 6 }}><input value={f.o1} onChange={(e) => setF({ ...f, o1: e.target.value })} placeholder="Side 1" style={{ flex: 1, background: "#070b09", color: "#fff", borderRadius: 8, padding: 8 }} /><input value={f.o2} onChange={(e) => setF({ ...f, o2: e.target.value })} placeholder="Side 2" style={{ flex: 1, background: "#070b09", color: "#fff", borderRadius: 8, padding: 8 }} /></div><button type="button" disabled={busy} onClick={createPoll} style={S("#39ff14", "#050806")}>Launch</button></div>}
{panel === "history" && (
  <div style={{ display: "grid", gap: 8, padding: 12, borderRadius: 14, background: "linear-gradient(160deg,#0c1712,#070c09)", border: "1px solid rgba(57,255,20,0.2)", fontSize: 11 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <b style={{ fontSize: 12, color: "#86efac" }}>
        {canEdit && staffHistMode === "all" ? "Poll Activity History" : "My Poll History"}
      </b>
      {canEdit && (
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            onClick={() => setStaffHistMode("all")}
            style={S(staffHistMode === "all" ? "#39ff14" : "#1e293b", staffHistMode === "all" ? "#050806" : "#cbd5e1", { padding: "4px 8px", fontSize: 10 })}
          >
            All Activity
          </button>
          <button
            type="button"
            onClick={() => setStaffHistMode("mine")}
            style={S(staffHistMode === "mine" ? "#39ff14" : "#1e293b", staffHistMode === "mine" ? "#050806" : "#cbd5e1", { padding: "4px 8px", fontSize: 10 })}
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
            const winName = raw.winnerLabel || (raw.winnerSide === "side1" ? raw.opt1 : raw.winnerSide === "side2" ? raw.opt2 : "");
            const winnerDisplay = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
            const pickDisplay = raw.optionLabel || (raw.side === "side1" ? raw.opt1 || "Side 1" : raw.side === "side2" ? raw.opt2 || "Side 2" : "");
            return (
              <div
                key={i}
                style={{
                  padding: "8px 10px",
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.035)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderLeft: `3px solid ${accent}`,
                  display: "grid",
                  gap: 5,
                }}
              >
                <b style={{ fontSize: 11.5, color: "#f8fafc" }}>{raw.title || raw.pollTitle || "Prediction Poll"}</b>
                {(winnerDisplay || pickDisplay) && (
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {winnerDisplay && (
                      <span style={{ fontSize: 10, fontWeight: 900, padding: "2px 7px", borderRadius: 6, background: "rgba(34,197,94,0.18)", border: "1px solid rgba(74,222,128,0.45)", color: "#86efac" }}>
                        🏆 Winner: {winnerDisplay}
                      </span>
                    )}
                    {pickDisplay && (
                      <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 6, background: "rgba(56,189,248,0.12)", border: "1px solid rgba(56,189,248,0.32)", color: "#7dd3fc" }}>
                        Pick: {pickDisplay}
                      </span>
                    )}
                  </div>
                )}
                <div style={{ fontSize: 10.5, fontWeight: 700, color: accent }}>{h.status}</div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "#94a3b8", flexWrap: "wrap", gap: 4 }}>
                  <span>{raw.settledBy ? `By ${raw.settledBy}` : ""}</span>
                  <span>{fmtAuditDT(ts)}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ color: "#94a3b8", textAlign: "center", padding: 10 }}>No poll history yet.</div>
      )
    ) : logs.length ? (
      <div style={{ display: "grid", gap: 6, maxHeight: 280, overflowY: "auto" }}>
        {logs.map((a) => {
          const isCancelOrDel = a.action.includes("cancel") || a.action.includes("delete");
          const isSettled = a.action === "settled" || Boolean(a.winnerSide || a.winnerLabel);
          const st = getCategoryStyle(isCancelOrDel ? "DELETE" : isSettled ? "WALLET" : "POLL");
          const winSideTxt = a.winnerSide === "side1" ? "Side 1" : a.winnerSide === "side2" ? "Side 2" : "";
          const winName = a.winnerLabel || (a.winnerSide === "side1" ? a.opt1 : a.winnerSide === "side2" ? a.opt2 : "");
          const winnerDisplay = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
          const pickMatch = a.action.startsWith("pick:") ? a.action.split(":") : null;
          const pickSideLabel = pickMatch ? (pickMatch[1] === "side1" ? `Side 1 — ${a.opt1}` : `Side 2 — ${a.opt2}`) : "";
          return (
            <div
              key={a.id}
              style={{
                padding: "8px 10px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.035)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderLeft: `3px solid ${st.fg}`,
                display: "grid",
                gap: 5,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 6px", borderRadius: 6, background: st.bg, border: `1px solid ${st.bd}`, color: st.fg }}>
                  {a.pollId.toUpperCase()}
                </span>
                <b style={{ fontSize: 11, color: "#f8fafc" }}>
                  {pickMatch ? `Pick Placed (${pickMatch[2]} Coins)` : humanizeAction(a.action)}
                </b>
              </div>
              {winnerDisplay && (
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "4px 8px",
                    borderRadius: 7,
                    background: "linear-gradient(90deg, rgba(16,185,129,0.22), rgba(250,204,21,0.12))",
                    border: "1px solid rgba(74,222,128,0.5)",
                    color: "#86efac",
                    fontSize: 10.5,
                    fontWeight: 900,
                    width: "fit-content",
                  }}
                >
                  🏆 Winner: {winnerDisplay}
                </div>
              )}
              {pickSideLabel && (
                <div style={{ fontSize: 10, fontWeight: 800, color: "#7dd3fc" }}>
                  Picked: {pickSideLabel}
                </div>
              )}
              <div style={{ fontSize: 10.5, color: "#cbd5e1", background: "rgba(255,255,255,0.03)", padding: "5px 7px", borderRadius: 7 }}>
                <b style={{ color: "#e2e8f0" }}>{a.title}</b> •{" "}
                <span style={{ color: a.winnerSide === "side1" ? "#86efac" : "#cbd5e1", fontWeight: a.winnerSide === "side1" ? 900 : 500 }}>
                  {a.opt1}{a.winnerSide === "side1" ? " ✓" : ""}
                </span>{" "}
                vs{" "}
                <span style={{ color: a.winnerSide === "side2" ? "#86efac" : "#cbd5e1", fontWeight: a.winnerSide === "side2" ? 900 : 500 }}>
                  {a.opt2}{a.winnerSide === "side2" ? " ✓" : ""}
                </span>
                {a.reason ? <div style={{ color: "#fde047", marginTop: 2 }}>Reason: {a.reason}</div> : null}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 9.5, color: "#94a3b8", flexWrap: "wrap", gap: 4 }}>
                <span>By <b style={{ color: "#e2e8f0" }}>{a.actor || "System"}</b></span>
                <span>{fmtAuditDT(a.time)}</span>
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <div style={{ color: "#94a3b8", textAlign: "center", padding: 10 }}>No poll activity yet.</div>
    )}
  </div>
)}
                                                                                                                                                                                          {live.map((poll) => {
                                                                                                                                                                                                  const rem = Math.max(0, Math.floor((poll.endsAt - now) / 1000)), open = poll.status === "open" && rem > 0, stats = calcPool(poll.p1 || 0, poll.p2 || 0), sel = sides[poll.id], val = Math.max(0, Math.floor(Number(amts[poll.id]) || 0)), my = picks[poll.id] || { side1: 0, side2: 0 }, notice = (poll as Poll & { cancelReason?: string }).cancelReason, leftDel = poll.autoDeleteAt ? Math.max(0, Math.ceil((poll.autoDeleteAt - now) / 1000)) : 0;
                                                                                                                                                                                                          const tot = (poll.p1 || 0) + (poll.p2 || 0), x1 = poll.p1 > 0 ? ((tot * 0.8) / poll.p1).toFixed(2) : "0.00", x2 = poll.p2 > 0 ? ((tot * 0.8) / poll.p2).toFixed(2) : "0.00";
                                                                                                                                                                                                                  return (
                                                                                                                                                                                                                            <div key={poll.id} style={{ padding: 13, borderRadius: 16, background: "linear-gradient(160deg,#122018,#070c09)", border: "1px solid rgba(57,255,20,0.22)" }}>
                                                                                                                                                                                                                                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><span style={{ fontSize: 10, color: "#39ff14", fontWeight: 900 }}>{poll.status === "cancelled" ? `AUTO-DELETE ${leftDel}s` : poll.status.toUpperCase()}</span>{canEdit && <div style={{ display: "flex", gap: 5 }}>{poll.status === "open" && <button type="button" disabled={busy} onClick={() => { setReason(""); setPending({ id: poll.id, kind: "cancel" }); }} style={S("#854d0e", "#fde047")}>Cancel</button>}<button type="button" disabled={busy} onClick={() => { setReason(""); setPending({ id: poll.id, kind: "delete" }); }} style={S("#7f1d1d", "#fca5a5")}>Delete</button></div>}</div>
                                                                                                                                                                                                                                                    {notice && <div style={{ fontSize: 11, color: "#fde047", marginBottom: 6 }}>📢 {notice} {poll.status === "cancelled" ? `• ${leftDel}s` : ""}</div>}
                                                                                                                                                                                                                                                                {canEdit && pending?.id === poll.id && <div style={{ display: "grid", gap: 6, padding: 8, marginBottom: 8, borderRadius: 10, background: "rgba(250,204,21,0.12)" }}>{pending.kind === "cancel" && <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Notice reason (2m auto-delete)" style={{ background: "#070b09", color: "#fff", borderRadius: 8, padding: 7 }} />}{pending.kind === "delete" && <div style={{ fontSize: 11, color: "#fca5a5" }}>Winner ছাড়া Delete করলে সবার কয়েন auto return হবে।</div>}<div style={{ display: "flex", gap: 6 }}><button type="button" disabled={busy} onClick={() => doMod(poll)} style={S("#39ff14", "#050806", { flex: 1 })}>Confirm</button><button type="button" disabled={busy} onClick={() => setPending(null)} style={S("#1e293b", "#fff")}>Back</button></div></div>}
                                                                                                                                                                                                                                                                            <div style={{ textAlign: "center", fontWeight: 900, fontSize: 14 }}>{poll.title}</div>
                                                                                                                                                                                                                                                                            {poll.status === "settled" && poll.winner && (
                                                                                                                                                                                                                                                                              <div style={{ textAlign: "center", marginTop: 6, padding: "5px 10px", borderRadius: 9, background: "linear-gradient(90deg, rgba(16,185,129,0.24), rgba(250,204,21,0.18))", border: "1px solid rgba(74,222,128,0.55)", color: "#86efac", fontSize: 11.5, fontWeight: 900 }}>
                                                                                                                                                                                                                                                                                🏆 Winner: {poll.winner === "side1" ? `Side 1 — ${poll.opt1}` : `Side 2 — ${poll.opt2}`}
                                                                                                                                                                                                                                                                              </div>
                                                                                                                                                                                                                                                                            )}
                                                                                                                                                                                                                                                                                        <div style={{ height: 7, borderRadius: 999, overflow: "hidden", background: "#fb7185", display: "flex", margin: "8px 0" }}><div style={{ width: `${stats.pct1}%`, background: "#39ff14" }} /></div>
                                                                                                                                                                                                                                                                                                    {(["side1", "side2"] as Side[]).map((s, i) => {
                                                                                                                                                                                                                                                                                                      const isWinSide = poll.status === "settled" && poll.winner === s;
                                                                                                                                                                                                                                                                                                      return <button key={s} type="button" onClick={() => setSides((p) => ({ ...p, [poll.id]: s }))} style={{ width: "100%", textAlign: "left", borderRadius: 12, padding: 9, marginBottom: 6, background: isWinSide ? "rgba(16,185,129,0.2)" : sel === s ? "#17261e" : "#0b120e", border: `1px solid ${isWinSide ? "#4ade80" : sel === s ? "#39ff14" : "rgba(255,255,255,0.1)"}`, color: "#fff", cursor: "pointer" }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800 }}><span>{i + 1}. {s === "side1" ? poll.opt1 : poll.opt2}{isWinSide ? "  🏆 WON" : ""}</span><span style={{ color: isWinSide ? "#86efac" : "#39ff14" }}>{s === "side1" ? `${stats.pct1}% • ${x1}x` : `${stats.pct2}% • ${x2}x`}</span></div><div style={{ fontSize: 10, color: "#94a3b8" }}>🪙 {formatCoins(s === "side1" ? poll.p1 : poll.p2)} {my[s] > 0 ? `• Pick: ${formatCoins(my[s])}` : ""}</div></button>;
                                                                                                                                                                                                                                                                                                    })}
                                                                                                                                                                                                                                                                                                                {open && <><div style={{ display: "flex", gap: 5 }}>{[50, 100, 250].map((q) => <button key={q} type="button" onClick={() => setAmts((a) => ({ ...a, [poll.id]: String(Math.min(coins, q)) }))} style={S("rgba(255,255,255,0.08)", "#fff", { flex: 1 })}>+{q}</button>)}<button type="button" onClick={() => setAmts((a) => ({ ...a, [poll.id]: String(coins) }))} style={S("rgba(57,255,20,0.15)", "#39ff14", { flex: 1 })}>MAX</button></div><div style={{ display: "flex", gap: 6, marginTop: 6 }}><input type="number" value={amts[poll.id]} onChange={(e) => setAmts((a) => ({ ...a, [poll.id]: e.target.value }))} placeholder="Stake" style={{ flex: 1, background: "#090e0b", color: "#fff", borderRadius: 8, padding: 8 }} /><button type="button" disabled={busy || val <= 0 || val > coins} onClick={() => setSlip(poll.id)} style={S("#39ff14", "#050806")}>Place Pick</button></div>{slip === poll.id && val > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, padding: 8, borderRadius: 8, background: "rgba(57,255,20,0.12)", fontSize: 11 }}><span>{formatCoins(val)} → Confirm?</span><div style={{ display: "flex", gap: 5 }}><button type="button" disabled={busy} onClick={() => doPick(poll.id)} style={S("#39ff14", "#050806")}>Yes</button><button type="button" onClick={() => setSlip(null)} style={S("#1e293b", "#fff")}>No</button></div></div>}</>}
                                                                                                                                                                                                                                                                                                                            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>{open ? `${String(Math.floor(rem / 60)).padStart(2, "0")}:${String(rem % 60).padStart(2, "0")}` : poll.status}</div>
                                                                                                                                                                                                                                                                                                                                        {canEdit && poll.status === "open" && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}><button type="button" disabled={busy} onClick={() => setPending({ id: poll.id, kind: "win", winner: "side1" })} style={S("#065f46", "#6ee7b7")}>Win: {poll.opt1}</button><button type="button" disabled={busy} onClick={() => setPending({ id: poll.id, kind: "win", winner: "side2" })} style={S("#881337", "#fda4af")}>Win: {poll.opt2}</button></div>}
                                                                                                                                                                                                                                                                                                                                                  </div>
                                                                                                                                                                                                                                                                                                                                                          );
                                                                                                                                                                                                                                                                                                                                                                })}
                                                                                                                                                                                                                                                                                                                                                                    </div>
                                                                                                                                                                                                                                                                                                                                                                      );
                                                                                                                                                                                                                                                                                                                                                                      }
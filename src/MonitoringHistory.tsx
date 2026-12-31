import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { Search, ShieldAlert, X } from "lucide-react";
import { db } from "./firebase";
import AuditExportBar from "./AuditExportBar";
import {
  fmtAuditDT,
  getCategoryStyle,
  humanizeAction,
  isWithinLast7Days,
} from "./historyPdf";

export type MonitorCategory =
  | "all"
  | "staff"
  | "wallet"
  | "coin"
  | "redeem"
  | "tourney"
  | "poll"
  | "support";

type UnifiedEvent = {
  id: string;
  at: number;
  category: Exclude<MonitorCategory, "all">;
  source: string;
  action: string;
  actorName: string;
  actorRole: string;
  detail: string;
  amount?: string;
  winnerInfo?: string;
};

const CAT_CHIPS: { key: MonitorCategory; label: string }[] = [
  { key: "all", label: "ALL" },
  { key: "staff", label: "STAFF" },
  { key: "tourney", label: "TOURNEY" },
  { key: "poll", label: "POLL" },
  { key: "wallet", label: "WALLET" },
  { key: "coin", label: "COIN" },
  { key: "redeem", label: "REDEEM" },
  { key: "support", label: "SUPPORT" },
];

const roleBadgeColor = (r: string) => {
  const low = r.toLowerCase();
  if (low.includes("owner")) return { fg: "#fde047", bg: "rgba(250,204,21,0.16)", bd: "rgba(250,204,21,0.4)" };
  if (low.includes("mod")) return { fg: "#6ee7b7", bg: "rgba(16,185,129,0.16)", bd: "rgba(16,185,129,0.4)" };
  if (low.includes("admin")) return { fg: "#7dd3fc", bg: "rgba(56,189,248,0.16)", bd: "rgba(56,189,248,0.4)" };
  if (low.includes("host")) return { fg: "#d8b4fe", bg: "rgba(192,132,252,0.16)", bd: "rgba(192,132,252,0.4)" };
  return { fg: "#cbd5e1", bg: "rgba(148,163,184,0.14)", bd: "rgba(148,163,184,0.28)" };
};

const classify = (rawSection: string, rawAction: string): Exclude<MonitorCategory, "all"> => {
  const s = `${rawSection} ${rawAction}`.toUpperCase();
  if (s.includes("SUPPORT") || s.includes("TICKET")) return "support";
  if (s.includes("POLL") || s.includes("PREDICTION")) return "poll";
  if (s.includes("REDEEM")) return "redeem";
  if (s.includes("COIN")) return "coin";
  if (s.includes("WALLET") || s.includes("DEPOSIT") || s.includes("WITHDRAW") || s.includes("PRIZE")) return "wallet";
  if (s.includes("TOURNEY") || s.includes("MATCH") || s.includes("SLOT") || s.includes("ROOM")) return "tourney";
  return "staff";
};

export default function MonitoringHistory({
  viewerName,
  viewerRole,
}: {
  viewerName: string;
  viewerRole: string;
}) {
  const [modLogs, setModLogs] = useState<UnifiedEvent[]>([]);
  const [tourneyHist, setTourneyHist] = useState<UnifiedEvent[]>([]);
  const [walletLogs, setWalletLogs] = useState<UnifiedEvent[]>([]);
  const [pollLogs, setPollLogs] = useState<UnifiedEvent[]>([]);
  const [redeemReqs, setRedeemReqs] = useState<UnifiedEvent[]>([]);
  const [depositReqs, setDepositReqs] = useState<UnifiedEvent[]>([]);
  const [supportTickets, setSupportTickets] = useState<UnifiedEvent[]>([]);

  const [cat, setCat] = useState<MonitorCategory>("all");
  const [roleFilter, setRoleFilter] = useState<"all" | "owner" | "mod" | "admin" | "host">("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    const unsubs = [
      // 1. Central modLogs (staff roles, broadcasts, prize, admin/mod/host actions)
      onSnapshot(
        collection(db, "modLogs"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const sec = String(x.section || "STAFF");
            const act = String(x.action || "EVENT");
            return {
              id: `ml-${d.id}`,
              at: Number(x.at) || 0,
              category: classify(sec, act),
              source: sec.toUpperCase(),
              action: act,
              actorName: String(x.actorName || x.byName || "Staff"),
              actorRole: String(x.byRole || "staff").toUpperCase(),
              detail: String(x.detail || x.tourneyTitle || ""),
              amount: x.amount != null ? `${Number(x.amount) >= 0 ? "+" : ""}৳${x.amount}` : undefined,
            };
          });
          setModLogs(items);
        },
        () => {}
      ),

      // 2. tourneyHistory (legacy + live match events)
      onSnapshot(
        collection(db, "tourneyHistory"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const sec = String(x.section || x.eventType || "TOURNEY");
            const act = String(x.action || x.eventType || "UPDATE");
            return {
              id: `th-${d.id}`,
              at: Number(x.at) || 0,
              category: classify(sec, act),
              source: "TOURNEY",
              action: act,
              actorName: String(x.byName || x.actorName || "Staff"),
              actorRole: String(x.byRole || "staff").toUpperCase(),
              detail: [x.tourneyTitle, x.detail, x.prizePool].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" • "),
              amount: x.amount != null ? `${Number(x.amount) >= 0 ? "+" : ""}৳${x.amount}` : undefined,
            };
          });
          setTourneyHist(items);
        },
        () => {}
      ),

      // 3. walletLogs (real money + coin adjustments, wallet actions)
      onSnapshot(
        collection(db, "walletLogs"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const act = String(x.action || "WALLET_LOG");
            const isCoin = act.toUpperCase().includes("COIN");
            const isRedeem = act.toUpperCase().includes("REDEEM");
            return {
              id: `wl-${d.id}`,
              at: Number(x.at) || 0,
              category: isRedeem ? "redeem" : isCoin ? "coin" : "wallet",
              source: isCoin ? "COIN" : "WALLET",
              action: act,
              actorName: String(x.actor || "System"),
              actorRole: String(x.actorRole || (String(x.actor || "").toLowerCase().includes("owner") ? "OWNER" : "STAFF")).toUpperCase(),
              detail: String(x.detail || ""),
              amount:
                x.amount != null
                  ? isCoin
                    ? `${Number(x.amount) >= 0 ? "+" : ""}${x.amount} Coins`
                    : `${Number(x.amount) >= 0 ? "+" : ""}৳${x.amount}`
                  : undefined,
            };
          });
          setWalletLogs(items);
        },
        () => {}
      ),

      // 4. predictionAuditLog (ALL poll creations, picks, winner settlements, cancels, deletes)
      onSnapshot(
        collection(db, "predictionAuditLog"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const act = String(x.action || "POLL_EVENT");
            const winSideTxt = x.winnerSide === "side1" ? "Side 1" : x.winnerSide === "side2" ? "Side 2" : "";
            const winName = x.winnerLabel || (x.winnerSide === "side1" ? x.opt1 : x.winnerSide === "side2" ? x.opt2 : "");
            const winnerInfo = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
            const pickMatch = act.startsWith("pick:") ? act.split(":") : null;
            const pickInfo = pickMatch ? (pickMatch[1] === "side1" ? `Side 1 (${x.opt1})` : `Side 2 (${x.opt2})`) : "";
            return {
              id: `pa-${d.id}`,
              at: Number(x.time || x.at) || 0,
              category: "poll",
              source: String(x.pollId || "POLL").toUpperCase(),
              action: pickMatch ? `POLL_PICK (${pickMatch[2]} Coins)` : act,
              actorName: String(x.actor || "Staff"),
              actorRole: pickMatch ? "USER" : "STAFF",
              detail: [
                x.title,
                x.opt1 && x.opt2 ? `${x.opt1} vs ${x.opt2}` : "",
                pickInfo ? `Picked: ${pickInfo}` : "",
                x.reason ? `Reason: ${x.reason}` : "",
              ]
                .filter(Boolean)
                .join(" • "),
              amount: pickMatch && pickMatch[2] ? `${pickMatch[2]} Coins` : undefined,
              winnerInfo: winnerInfo || undefined,
            };
          });
          setPollLogs(items);
        },
        () => {}
      ),

      // 5. redeemRequests
      onSnapshot(
        collection(db, "redeemRequests"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const status = String(x.status || "Pending");
            return {
              id: `rd-${d.id}`,
              at: Number(x.decidedAt || x.at) || 0,
              category: "redeem",
              source: "REDEEM",
              action: `REDEEM_${status.toUpperCase()}`,
              actorName: String(x.decidedBy || x.userName || "Member"),
              actorRole: x.decidedBy ? String(x.decidedRole || "MOD").toUpperCase() : "USER",
              detail: `${x.userName || x.userKey || ""} • ${x.choice || x.itemTitle || "Reward"} • ${x.detail || ""}${x.receivedAt ? " • Received ✓" : ""}`,
              amount: x.coinsUsed ? `-${x.coinsUsed} Coins` : x.valueBdt ? `৳${x.valueBdt}` : undefined,
            };
          });
          setRedeemReqs(items);
        },
        () => {}
      ),

      // 6. depositRequests (wallet transactions)
      onSnapshot(
        collection(db, "depositRequests"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const kind = String(x.kind || "Deposit");
            const status = String(x.status || "Pending");
            return {
              id: `dp-${d.id}`,
              at: Number(x.decidedAt || x.at) || 0,
              category: "wallet",
              source: kind.toUpperCase(),
              action: `${kind}_${status}`.toUpperCase(),
              actorName: String(x.decidedBy || x.userName || "Member"),
              actorRole: x.decidedBy ? String(x.decidedRole || "MOD").toUpperCase() : "USER",
              detail: `${x.userName || x.userKey || ""} • ${x.method || ""} • Ref/No: ${x.refOrPhone || "-"}`,
              amount: x.amount != null ? `৳${x.amount}` : undefined,
            };
          });
          setDepositReqs(items);
        },
        () => {}
      ),

      // 7. supportTickets
      onSnapshot(
        collection(db, "supportTickets"),
        (snap) => {
          const items: UnifiedEvent[] = snap.docs.map((d) => {
            const x = d.data() as Record<string, any>;
            const status = String(x.status || "open").toUpperCase();
            return {
              id: `st-${d.id}`,
              at: Number(x.updatedAt || x.claimedAt || x.createdAt || x.at) || 0,
              category: "support",
              source: "SUPPORT",
              action: `SUPPORT_${status}`,
              actorName: String(x.claimedByName || x.userName || "Member"),
              actorRole: x.claimedByName ? String(x.claimedByRole || "STAFF").toUpperCase() : "USER",
              detail: `Ticket by ${x.userName || x.userEmail || "User"}${x.subject ? ` • ${x.subject}` : ""}${x.claimedByName ? ` • Handled by ${x.claimedByName}` : ""}`,
            };
          });
          setSupportTickets(items);
        },
        () => {}
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, []);

  // Merge & deduplicate (writeActivityHistory mirrors modLogs into tourneyHistory)
  const merged = useMemo(() => {
    const all = [
      ...modLogs,
      ...tourneyHist,
      ...walletLogs,
      ...pollLogs,
      ...redeemReqs,
      ...depositReqs,
      ...supportTickets,
    ].sort((a, b) => (b.at || 0) - (a.at || 0));

    const seen = new Set<string>();
    const out: UnifiedEvent[] = [];
    for (const ev of all) {
      const bucket = Math.floor((ev.at || 0) / 3000);
      const sig = `${bucket}|${ev.actorName.toLowerCase()}|${ev.action.toUpperCase()}|${ev.detail.slice(0, 36).toLowerCase()}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      out.push(ev);
    }
    return out;
  }, [modLogs, tourneyHist, walletLogs, pollLogs, redeemReqs, depositReqs, supportTickets]);

  const filtered = useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return merged.filter((ev) => {
      if (cat !== "all" && ev.category !== cat) return false;
      if (roleFilter !== "all") {
        const r = ev.actorRole.toLowerCase();
        if (roleFilter === "mod" && !r.includes("mod")) return false;
        if (roleFilter === "owner" && !r.includes("owner")) return false;
        if (roleFilter === "admin" && !r.includes("admin")) return false;
        if (roleFilter === "host" && !r.includes("host")) return false;
      }
      if (qLow) {
        const hay = `${ev.actorName} ${ev.actorRole} ${ev.action} ${ev.source} ${ev.detail} ${ev.winnerInfo || ""} ${ev.amount || ""}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });
  }, [merged, cat, roleFilter, q]);

  const counts = useMemo(() => {
    const c: Record<MonitorCategory, number> = {
      all: merged.length,
      staff: 0,
      wallet: 0,
      coin: 0,
      redeem: 0,
      tourney: 0,
      poll: 0,
      support: 0,
    };
    for (const ev of merged) c[ev.category] += 1;
    return c;
  }, [merged]);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {/* Header Banner */}
      <div
        style={{
          padding: "12px 14px",
          borderRadius: 16,
          background: "linear-gradient(135deg, rgba(250,204,21,0.14), rgba(16,185,129,0.12) 60%, rgba(14,165,233,0.1))",
          border: "1px solid rgba(250,204,21,0.4)",
          display: "grid",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <ShieldAlert size={18} color="#fde047" />
            <b style={{ fontSize: 13.5, color: "#fef9c3", letterSpacing: 0.4 }}>
              MONITORING HISTORY
            </b>
          </div>
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 900,
              padding: "2px 8px",
              borderRadius: 999,
              background: "rgba(250,204,21,0.2)",
              border: "1px solid rgba(250,204,21,0.45)",
              color: "#fde047",
            }}
          >
            MOD &amp; OWNER ONLY • {merged.length} EVENTS
          </span>
        </div>

        {/* The ONLY 7-Day PDF Export Bar in the entire app */}
        <AuditExportBar
          title="ESPORTS TREAD - Monitoring History"
          subtitle={`Exported by ${viewerName} (${viewerRole}) | Filter: ${cat.toUpperCase()}${roleFilter !== "all" ? ` | Role: ${roleFilter.toUpperCase()}` : ""}`}
          fileName={`monitoring_history_${cat}`}
          rows={filtered.map((ev) => ({
            at: ev.at,
            category: ev.source,
            action: ev.action,
            by: `${ev.actorName} (${ev.actorRole})`,
            detail: `${ev.detail}${ev.winnerInfo ? ` | WINNER: ${ev.winnerInfo}` : ""}`,
            amount: ev.amount,
          }))}
        />
      </div>

      {/* Search + Role Filter */}
      <div style={{ display: "grid", gap: 7 }}>
        <div style={{ position: "relative" }}>
          <Search
            size={14}
            color="#94a3b8"
            style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search admin, mod, host, poll, tourney, detail..."
            style={{
              width: "100%",
              padding: "9px 32px 9px 33px",
              borderRadius: 11,
              border: "1px solid rgba(255,255,255,0.14)",
              background: "#07100c",
              color: "#f8fafc",
              fontSize: 12,
              boxSizing: "border-box",
            }}
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              style={{
                position: "absolute",
                right: 8,
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Role chips */}
        <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
          {(["all", "owner", "mod", "admin", "host"] as const).map((r) => {
            const active = roleFilter === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  border: active ? "1px solid #fde047" : "1px solid rgba(255,255,255,0.12)",
                  background: active ? "rgba(250,204,21,0.18)" : "rgba(255,255,255,0.03)",
                  color: active ? "#fde047" : "#cbd5e1",
                  fontSize: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {r === "all" ? "ALL ROLES" : r.toUpperCase()}
              </button>
            );
          })}
        </div>

        {/* Category chips */}
        <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
          {CAT_CHIPS.map((c) => {
            const active = cat === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setCat(c.key)}
                style={{
                  padding: "5px 10px",
                  borderRadius: 9,
                  border: active ? "1px solid #39ff14" : "1px solid rgba(255,255,255,0.1)",
                  background: active ? "rgba(57,255,20,0.16)" : "rgba(255,255,255,0.03)",
                  color: active ? "#86efac" : "#cbd5e1",
                  fontSize: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {c.label} ({counts[c.key]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Live Event List */}
      <div style={{ display: "grid", gap: 7, maxHeight: "58vh", overflowY: "auto" }}>
        {filtered.length === 0 ? (
          <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 24 }}>
            No monitoring records match this filter.
          </div>
        ) : (
          filtered.slice(0, 150).map((ev, idx) => {
            const st = getCategoryStyle(`${ev.category} ${ev.action}`);
            const rb = roleBadgeColor(ev.actorRole);
            const in7d = isWithinLast7Days(ev.at);
            return (
              <div
                key={ev.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 13,
                  background: "linear-gradient(160deg, rgba(13,22,18,0.96), rgba(7,12,14,0.98))",
                  border: `1px solid ${st.bd}`,
                  borderLeft: `3.5px solid ${st.fg}`,
                  display: "grid",
                  gap: 5,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ display: "grid", gap: 3, minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 9, fontWeight: 900, color: "#94a3b8" }}>#{idx + 1}</span>
                      <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 6px", borderRadius: 6, background: st.bg, border: `1px solid ${st.bd}`, color: st.fg }}>
                        {ev.source}
                      </span>
                      <span
                        style={{
                          fontSize: 8.5,
                          fontWeight: 900,
                          padding: "1px 6px",
                          borderRadius: 999,
                          background: in7d ? "rgba(16,185,129,0.16)" : "rgba(148,163,184,0.12)",
                          color: in7d ? "#6ee7b7" : "#94a3b8",
                        }}
                      >
                        {in7d ? "7D PDF" : ">7D"}
                      </span>
                    </div>
                    <b style={{ fontSize: 12.5, color: "#f8fafc", lineHeight: 1.3 }}>
                      {humanizeAction(ev.action)}
                    </b>
                  </div>
                  {ev.amount && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 900,
                        padding: "3px 8px",
                        borderRadius: 8,
                        background: ev.amount.startsWith("-") ? "rgba(239,68,68,0.16)" : "rgba(34,197,94,0.16)",
                        color: ev.amount.startsWith("-") ? "#fda4af" : "#4ade80",
                        flexShrink: 0,
                      }}
                    >
                      {ev.amount}
                    </span>
                  )}
                </div>

                {ev.winnerInfo && (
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
                    🏆 Winner: {ev.winnerInfo}
                  </div>
                )}

                {ev.detail && (
                  <div style={{ fontSize: 11, color: "#e2e8f0", lineHeight: 1.4, padding: "5px 8px", borderRadius: 8, background: "rgba(255,255,255,0.035)", wordBreak: "break-word" }}>
                    {ev.detail}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 10, color: "#94a3b8", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 5 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                    By <b style={{ color: "#f8fafc" }}>{ev.actorName}</b>
                    <span
                      style={{
                        fontSize: 8.5,
                        fontWeight: 900,
                        padding: "1px 6px",
                        borderRadius: 999,
                        background: rb.bg,
                        border: `1px solid ${rb.bd}`,
                        color: rb.fg,
                      }}
                    >
                      {ev.actorRole}
                    </span>
                  </span>
                  <span>{fmtAuditDT(ev.at)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

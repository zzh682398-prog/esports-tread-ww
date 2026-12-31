import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { Coins, History, Trophy, Wallet, X } from "lucide-react";
import { db } from "./firebase";
import { formatCoins } from "./coinRules";
import { SocialLogo, type AppName } from "./SocialLogo";
import { fmtAuditDT, humanizeAction } from "./historyPdf";

type MemberDoc = Record<string, any> & { docId: string };
type HistCategory = "all" | "coin" | "money" | "tourney" | "poll" | "redeem";
type HistEntry = {
  id: string;
  cat: Exclude<HistCategory, "all">;
  title: string;
  detail: string;
  actorText?: string;
  amountText?: string;
  positive?: boolean;
  at: number;
};

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const fmtDT = (ts?: number) =>
  ts
    ? new Date(ts).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Date unknown";

const CAT_STYLE: Record<Exclude<HistCategory, "all">, { color: string; bg: string; label: string }> = {
  coin: { color: "#facc15", bg: "rgba(250,204,21,0.12)", label: "COIN" },
  money: { color: "#39ff14", bg: "rgba(57,255,20,0.12)", label: "MONEY" },
  tourney: { color: "#38bdf8", bg: "rgba(56,189,248,0.12)", label: "TOURNEY" },
  poll: { color: "#c084fc", bg: "rgba(192,132,252,0.12)", label: "POLL" },
  redeem: { color: "#fb923c", bg: "rgba(251,146,60,0.12)", label: "REDEEM" },
};

export default function MemberHistoryModal({
  member,
  onClose,
}: {
  member: MemberDoc;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [walletBal, setWalletBal] = useState(0);
  const [coinBal, setCoinBal] = useState(0);
  const [filter, setFilter] = useState<HistCategory>("all");
  const [entries, setEntries] = useState<HistEntry[]>([]);

  const mKey = norm(member.email || member.docId);
  const mName = String(member.name || member.username || member.docId);
  const mNameLow = norm(mName);
  const mUserLow = norm(member.username);
  const pic = String(member.pic || member.avatar || member.logo || "");
  const gameIds = Array.isArray(member.gameIds) ? member.gameIds : [];
  const activeGame = gameIds.find((x: any) => x.active) || gameIds[0] || null;
  const ign = activeGame?.ign || member.ign || "Not set";
  const uid = activeGame?.uid || member.uid || "Not set";
  const socials: { id: number; app: AppName; link: string }[] = Array.isArray(member.socials)
    ? member.socials
    : [];

  const matchesMember = (val?: string) => {
    const v = norm(val);
    if (!v) return false;
    return (
      (mKey && v.includes(mKey)) ||
      (mNameLow && mNameLow.length >= 2 && v.includes(mNameLow)) ||
      (mUserLow && mUserLow.length >= 2 && v.includes(mUserLow))
    );
  };

  useEffect(() => {
    let active = true;
    setLoading(true);

    (async () => {
      const items: HistEntry[] = [];

      const [wSnap, cSnap, wlSnap, thSnap, rdSnap, trSnap, depSnap, pollHistSnap] =
        await Promise.all([
          getDoc(doc(db, "wallets", mKey)).catch(() => null),
          getDoc(doc(db, "coinWallets", mKey)).catch(() => null),
          getDocs(collection(db, "walletLogs")).catch(() => null),
          getDocs(collection(db, "tourneyHistory")).catch(() => null),
          getDocs(collection(db, "redeemRequests")).catch(() => null),
          getDocs(collection(db, "tournaments")).catch(() => null),
          getDocs(collection(db, "depositRequests")).catch(() => null),
          getDocs(collection(db, "coinWallets", mKey, "predictionHistory")).catch(() => null),
        ]);

      if (!active) return;

      setWalletBal(wSnap && wSnap.exists() ? Number(wSnap.data()?.balance) || 0 : 0);
      setCoinBal(cSnap && cSnap.exists() ? Number(cSnap.data()?.coins) || 0 : 0);

      // 1. Wallet & Coin Admin Logs
      wlSnap?.docs.forEach((d) => {
        const data = d.data() as Record<string, any>;
        const target = norm(data.targetKey);
        const det = String(data.detail || "");
        if (target !== mKey && !matchesMember(det)) return;
        const action = String(data.action || "LOG");
        const isCoin = action.includes("COIN");
        const isRedeem = action.includes("REDEEM");
        const isTour = action.includes("PRIZE") || action.includes("MATCH") || action.includes("SLOT");
        const cat: Exclude<HistCategory, "all"> = isRedeem
          ? "redeem"
          : isCoin
            ? "coin"
            : isTour
              ? "tourney"
              : "money";
        const actor = String(data.actor || "System");
        items.push({
          id: `wl-${d.id}`,
          cat,
          title: action.replace(/_/g, " "),
          detail: det,
          actorText: `Under / By: ${actor}`,
          amountText:
            data.amount != null
              ? isCoin
                ? `${Number(data.amount) >= 0 ? "+" : ""}${data.amount} Coins`
                : `${Number(data.amount) >= 0 ? "+" : ""}৳${data.amount}`
              : undefined,
          positive: data.amount != null ? Number(data.amount) >= 0 : undefined,
          at: Number(data.at) || 0,
        });
      });

      // 2. Deposit / Withdraw Requests (if collection exists)
      depSnap?.docs.forEach((d) => {
        const data = d.data() as Record<string, any>;
        const k = norm(data.userKey || data.email || data.user);
        if (k !== mKey && !matchesMember(data.userName || data.name)) return;
        const amt = Number(data.amount) || 0;
        const status = String(data.status || "Pending");
        const by = data.decidedBy || data.approvedBy || data.byName || "";
        items.push({
          id: `dep-${d.id}`,
          cat: "money",
          title: `Deposit ${status}`,
          detail: `${data.method || "Payment"} ৳${amt}${by ? ` • Deposit ${status} by ${by}` : ""}`,
          actorText: by ? `Approved/Handled by: ${by}` : undefined,
          amountText: `৳${amt}`,
          positive: status.toLowerCase().includes("approve"),
          at: Number(data.decidedAt || data.at) || 0,
        });
      });

      // 3. Tournament Participation / Prize History
      trSnap?.docs.forEach((d) => {
        const t = d.data() as Record<string, any>;
        const slots = Array.isArray(t.slots) ? t.slots : [];
        const mySlot = slots.find(
          (s: any) =>
            norm(s.walletKey) === mKey ||
            norm(s.leader) === mNameLow ||
            (Array.isArray(s.players) && s.players.some((p: string) => matchesMember(p)))
        );
        if (!mySlot) return;
        const fee = Number(mySlot.paidFee) || 0;
        const won = Number(mySlot.prizeWon) || 0;
        const net = won - fee;
        const hostName = String(t.host || "Host");
        items.push({
          id: `tr-${d.id}`,
          cat: "tourney",
          title: `${t.title || "Tournament"} (${t.status || "Open"})`,
          detail: `Host ${hostName} এর under-এ Slot #${mySlot.slotNo} (${mySlot.teamName}) • Fee: ৳${fee} • Prize: ৳${won} • Profit: ${net >= 0 ? "+" : ""}৳${net}`,
          actorText: `Under Host/Admin: ${hostName}`,
          amountText: `${net >= 0 ? "+" : ""}৳${net}`,
          positive: net >= 0,
          at: Number(t.completedAt || t.id) || 0,
        });
      });

      // 4. TourneyHistory entries mentioning this member
      thSnap?.docs.forEach((d) => {
        const h = d.data() as Record<string, any>;
        if (norm(h.targetKey) !== mKey && !matchesMember(h.detail) && !matchesMember(h.prizePool))
          return;
        const ev = String(h.eventType || h.action || "EVENT");
        if (ev === "WALLET_LOG") return; // already in walletLogs
        const by = `${h.byName || h.actorName || "Staff"} (${String(h.byRole || "staff").toUpperCase()})`;
        items.push({
          id: `th-${d.id}`,
          cat: ev.includes("REDEEM") ? "redeem" : ev.includes("COIN") ? "coin" : "tourney",
          title: `${ev.replace(/_/g, " ")} — ${h.tourneyTitle || ""}`,
          detail: String(h.detail || h.prizePool || ""),
          actorText: `Admin/Mod: ${by}`,
          at: Number(h.at) || 0,
        });
      });

      // 5. Coin Redeem Requests
      rdSnap?.docs.forEach((d) => {
        const r = d.data() as Record<string, any>;
        if (norm(r.userKey) !== mKey && norm(r.userName) !== mNameLow) return;
        const status = String(r.status || "Pending");
        const by = r.decidedBy ? `${r.decidedBy}${r.decidedRole ? ` (${String(r.decidedRole).toUpperCase()})` : ""}` : "";
        items.push({
          id: `rd-${d.id}`,
          cat: "redeem",
          title: `Redeem: ${r.itemTitle || r.choice || "Reward"} (${status})`,
          detail: `${formatCoins(Number(r.coinsUsed) || 0)} Coins spent • ${r.requestText || r.detail || ""}${r.receivedAt ? " • ✅ Member Received" : ""}`,
          actorText: by ? `Decided by: ${by}` : "Waiting for Staff",
          amountText: `-${formatCoins(Number(r.coinsUsed) || 0)} 🪙`,
          positive: status === "Rejected",
          at: Number(r.decidedAt || r.at) || 0,
        });
      });

      // 6. Prediction / Poll History
      pollHistSnap?.docs.forEach((d) => {
        const p = d.data() as Record<string, any>;
        const won = String(p.status || "").toLowerCase().includes("won") || Number(p.payout || 0) > 0;
        const winSideTxt = p.winnerSide === "side1" ? "Side 1" : p.winnerSide === "side2" ? "Side 2" : "";
        const winName = p.winnerLabel || (p.winnerSide === "side1" ? p.opt1 : p.winnerSide === "side2" ? p.opt2 : "");
        const winnerDisplay = winName ? `${winSideTxt ? `${winSideTxt} — ` : ""}${winName}` : winSideTxt;
        const pickDisplay = p.optionLabel || (p.side === "side1" ? p.opt1 || "Side 1" : p.side === "side2" ? p.opt2 || "Side 2" : "");
        const stakeVal = Number(p.stake ?? p.amount ?? 0);
        const parts = [
          winnerDisplay ? `Winner: ${winnerDisplay}` : "",
          pickDisplay ? `Pick: ${pickDisplay}` : "",
          `Stake: ${stakeVal} Coins`,
          p.payout ? `Payout: +${p.payout} Coins` : "",
        ].filter(Boolean);
        items.push({
          id: `ph-${d.id}`,
          cat: "poll",
          title: `Poll: ${p.title || p.pollTitle || d.id} (${p.status || "settled"})`,
          detail: parts.join(" • "),
          actorText: p.settledBy ? `Poll Admin: ${p.settledBy}` : undefined,
          amountText: p.payout ? `+${p.payout} 🪙` : undefined,
          positive: won,
          at: Number(p.time?.toMillis?.() || p.time || p.at) || 0,
        });
      });

      // Sort newest first
      items.sort((a, b) => (b.at || 0) - (a.at || 0));
      setEntries(items);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [mKey, mNameLow, mUserLow]);

  const filtered = useMemo(
    () => (filter === "all" ? entries : entries.filter((e) => e.cat === filter)),
    [entries, filter]
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1850,
        background: "rgba(2, 6, 4, 0.9)",
        backdropFilter: "blur(6px)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "16px 10px 36px",
        overflowY: "auto",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 520,
          borderRadius: 20,
          background: "linear-gradient(160deg, #0b1611 0%, #060b0f 100%)",
          border: "1px solid rgba(57,255,20,0.42)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
          overflow: "hidden",
          display: "grid",
        }}
      >
        {/* Top Profile Header */}
        <div
          style={{
            padding: 14,
            borderBottom: "1px solid rgba(255,255,255,0.1)",
            display: "grid",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              {pic ? (
                <img
                  src={pic}
                  alt={mName}
                  style={{ width: 50, height: 50, borderRadius: "50%", objectFit: "cover", border: "2px solid #39ff14", flexShrink: 0 }}
                />
              ) : (
                <div
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg,#10b981,#0ea5e9)",
                    color: "#03110c",
                    fontWeight: 900,
                    fontSize: 20,
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  {mName[0]?.toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#f8fafc" }}>{mName}</div>
                <div style={{ fontSize: 11, color: "#39ff14", fontWeight: 700 }}>
                  @{String(member.username || "user").replace(/^@/, "")} • {mKey}
                </div>
                <div style={{ fontSize: 11, color: "#cbd5e1", fontWeight: 700 }}>
                  IGN: <b style={{ color: "#7dd3fc" }}>{ign}</b> • UID: <b style={{ color: "#fde047" }}>{uid}</b>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.2)",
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

          {socials.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {socials.map((s) => (
                <a
                  key={s.id}
                  href={s.link}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "3px 8px",
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    color: "#7dd3fc",
                    fontSize: 10.5,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <SocialLogo app={s.app} />
                  {s.app} ↗
                </a>
              ))}
            </div>
          )}

          {/* Live Summary Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <div style={{ padding: 9, borderRadius: 12, background: "rgba(57,255,20,0.08)", border: "1px solid rgba(57,255,20,0.3)", textAlign: "center" }}>
              <div style={{ fontSize: 9.5, color: "#86efac", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                <Wallet size={11} /> BALANCE
              </div>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#39ff14" }}>৳{walletBal.toLocaleString()}</div>
            </div>
            <div style={{ padding: 9, borderRadius: 12, background: "rgba(250,204,21,0.08)", border: "1px solid rgba(250,204,21,0.3)", textAlign: "center" }}>
              <div style={{ fontSize: 9.5, color: "#fde047", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                <Coins size={11} /> COINS
              </div>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#facc15" }}>{formatCoins(coinBal)}</div>
            </div>
            <div style={{ padding: 9, borderRadius: 12, background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.3)", textAlign: "center" }}>
              <div style={{ fontSize: 9.5, color: "#7dd3fc", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                <History size={11} /> LOGS
              </div>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#38bdf8" }}>{entries.length}</div>
            </div>
          </div>

          {/* Filter Pills */}
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
            {(["all", "money", "coin", "tourney", "poll", "redeem"] as HistCategory[]).map((c) => {
              const active = filter === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilter(c)}
                  style={{
                    flexShrink: 0,
                    padding: "5px 10px",
                    borderRadius: 999,
                    border: `1px solid ${active ? "#39ff14" : "rgba(255,255,255,0.14)"}`,
                    background: active ? "rgba(57,255,20,0.2)" : "rgba(255,255,255,0.04)",
                    color: active ? "#39ff14" : "#cbd5e1",
                    fontSize: 10.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {c.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Serial Timeline */}
        <div style={{ maxHeight: "56vh", overflowY: "auto", padding: 12, display: "grid", gap: 8 }}>

          {loading ? (
            <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 28 }}>
              Loading full lifetime history...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 28 }}>
              <Trophy size={24} style={{ opacity: 0.4, marginBottom: 6 }} />
              <div>এই ক্যাটাগরিতে এখনো কোনো history নেই।</div>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const cs = CAT_STYLE[item.cat];
              return (
                <div
                  key={item.id}
                  style={{
                    padding: "11px 12px",
                    borderRadius: 14,
                    background: "linear-gradient(160deg, rgba(14,22,19,0.96), rgba(8,12,14,0.98))",
                    border: `1px solid ${cs.color}48`,
                    borderLeft: `3.5px solid ${cs.color}`,
                    boxShadow: "0 6px 18px rgba(0,0,0,0.32)",
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div style={{ display: "grid", gap: 3, minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 9, fontWeight: 900, color: "#94a3b8" }}>#{idx + 1}</span>
                        <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: cs.bg, border: `1px solid ${cs.color}55`, color: cs.color }}>
                          {cs.label}
                        </span>
                      </div>
                      <b style={{ fontSize: 12.5, color: "#f8fafc", lineHeight: 1.3 }}>
                        {humanizeAction(item.title)}
                      </b>
                    </div>
                    {item.amountText && (
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 900,
                          padding: "3px 8px",
                          borderRadius: 9,
                          background: item.positive === false ? "rgba(239,68,68,0.16)" : "rgba(34,197,94,0.16)",
                          color: item.positive === false ? "#fda4af" : "#4ade80",
                          border: `1px solid ${item.positive === false ? "rgba(248,113,113,0.35)" : "rgba(74,222,128,0.35)"}`,
                          flexShrink: 0,
                        }}
                      >
                        {item.amountText}
                      </span>
                    )}
                  </div>
                  {item.detail && (
                    <div style={{ fontSize: 11.5, color: "#e2e8f0", lineHeight: 1.45, padding: "6px 8px", borderRadius: 9, background: "rgba(255,255,255,0.035)" }}>
                      {item.detail}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 10, color: "#94a3b8", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 4 }}>
                    <span style={{ color: "#7dd3fc", fontWeight: 700 }}>{item.actorText || "System"}</span>
                    <span>{fmtAuditDT(item.at)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

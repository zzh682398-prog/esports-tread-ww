import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import {
  Award,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { db } from "./firebase";
import {
  buildSortedPointSnapshot,
  canViewTeamStatus,
  safeTeamKey,
  TEAM_TOURNEY_HISTORY_COL,
  type TeamTourneyRecord,
  type ViewerIdentity,
} from "./teamTourneyHistory";
import type { Team } from "./teamTypes";

type StatusTab = "all" | "active" | "completed" | "cancelled";

function fmtDate(ts?: number): string {
  if (!ts) return "";
  return new Date(ts).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toNum(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, v);
  const digits = String(v ?? "").replace(/[^0-9.]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function buildLiveFallbackRecord(docId: string, d: Record<string, any>, teamName: string): TeamTourneyRecord | null {
  const tKey = safeTeamKey(teamName);
  const slots = Array.isArray(d.slots) ? d.slots : [];
  const pointRows = buildSortedPointSnapshot({ id: docId, ...d });
  const slot = slots.find((s: any) => safeTeamKey(s.teamName) === tKey);
  const ptRow =
    pointRows.find((r) => safeTeamKey(r.teamName) === tKey) ||
    (slot?.slotNo ? pointRows.find((r) => r.slotNo === slot.slotNo) : undefined);

  if (!slot && !ptRow) return null;

  const tourneyId = Number(d.id ?? docId);
  const entryFee =
    slot?.paidFee !== undefined ? Math.max(0, Number(slot.paidFee) || 0) : toNum(d.fee ?? d.entryFee);
  const prizeWon = Math.max(0, Number(slot?.prizeWon) || 0);
  const now = Number(d.completedAt || d.id || Date.now());

  return {
    id: `${tourneyId}_${tKey}`,
    tourneyId: Number.isFinite(tourneyId) ? tourneyId : Date.now(),
    teamKey: tKey,
    teamName: slot?.teamName || teamName,
    teamLogo: slot?.teamLogo || ptRow?.teamLogo || "",
    title: String(d.title || "Tournament"),
    mode: String(d.mode || "Squad"),
    tier: String(d.tier || "C"),
    host: String(d.host || ""),
    time: String(d.time || ""),
    status: String(d.status || "Open"),
    roomId: String(d.roomId || d.idRoom || "").trim(),
    roomPass: String(d.roomPass || d.password || d.pass || "").trim(),
    slotNo: Number(slot?.slotNo || ptRow?.slotNo || 0),
    maxSlots: Number(d.maxSlots || d.totalSlots || 0) || undefined,
    totalSlots: slots.length,
    entryFee,
    prizePool: String(d.prizePool ?? d.prize ?? "TBA"),
    prizeWon,
    netProfit: prizeWon - entryFee,
    rank: ptRow?.rank,
    booyahs: ptRow?.booyahs,
    posPts: ptRow?.posPts,
    kills: ptRow?.kills,
    totalPts: ptRow?.total,
    pointRows,
    players: Array.isArray(slot?.players) ? slot.players : [],
    leader: slot?.leader || "",
    refunded: false,
    deletedFromTourney: false,
    recordedAt: now,
    updatedAt: now,
    completedAt: d.completedAt ? Number(d.completedAt) : undefined,
  };
}

function StatusTourneyCard({
  rec,
  teamKey,
  onCopy,
}: {
  rec: TeamTourneyRecord;
  teamKey: string;
  onCopy: (val: string, label: string) => void;
}) {
  const [openTable, setOpenTable] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const stLow = (rec.status || "Open").toLowerCase();
  const isDone = stLow === "completed";
  const isCancelled = stLow === "cancelled" || rec.refunded;
  const net = Number(rec.netProfit ?? (rec.refunded ? rec.prizeWon : rec.prizeWon - rec.entryFee));
  const isProfit = net > 0;
  const isLoss = net < 0;

  const badgeColor = isCancelled
    ? { fg: "#fda4af", bg: "rgba(244,63,94,0.16)", bd: "rgba(244,63,94,0.4)" }
    : isDone
      ? { fg: "#fde047", bg: "rgba(250,204,21,0.14)", bd: "rgba(250,204,21,0.38)" }
      : { fg: "#39ff14", bg: "rgba(57,255,20,0.12)", bd: "rgba(57,255,20,0.35)" };

  return (
    <div
      style={{
        background: "linear-gradient(155deg, rgba(13,27,19,0.96), rgba(7,14,11,0.98))",
        border: `1px solid ${isCancelled ? "rgba(244,63,94,0.32)" : isDone ? "rgba(250,204,21,0.32)" : "rgba(57,255,20,0.32)"}`,
        borderRadius: 13,
        padding: 11,
        display: "grid",
        gap: 8,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
            <b style={{ fontSize: 13, color: "#f8fafc" }}>{rec.title}</b>
            {rec.tier && (
              <span style={{ fontSize: 9, fontWeight: 900, padding: "1px 5px", borderRadius: 5, background: "rgba(56,189,248,0.14)", color: "#7dd3fc" }}>
                T-{rec.tier}
              </span>
            )}
            {rec.deletedFromTourney && (
              <span
                title="Tourney history থেকে ডিলিট হলেও লাইফটাইম সেভড আছে"
                style={{ fontSize: 8.5, fontWeight: 900, padding: "1px 5px", borderRadius: 5, background: "rgba(167,139,250,0.16)", color: "#c4b5fd" }}
              >
                SAVED
              </span>
            )}
          </div>
          <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 2 }}>
            {rec.slotNo ? `Slot #${rec.slotNo}` : "Joined"}
            {rec.rank ? ` · Rank #${rec.rank}` : ""}
            {rec.mode ? ` · ${rec.mode}` : ""}
            {rec.host ? ` · Host: ${rec.host}` : ""}
          </div>
          <div style={{ fontSize: 10, color: "#64748b", marginTop: 1 }}>
            {rec.time ? `${rec.time}` : ""}
            {rec.completedAt || rec.recordedAt
              ? `${rec.time ? " · " : ""}${fmtDate(rec.completedAt || rec.recordedAt)}`
              : ""}
          </div>
        </div>
        <span
          style={{
            fontSize: 9.5,
            fontWeight: 900,
            padding: "2px 8px",
            borderRadius: 999,
            color: badgeColor.fg,
            background: badgeColor.bg,
            border: `1px solid ${badgeColor.bd}`,
            flexShrink: 0,
          }}
        >
          {isCancelled ? "CANCELLED" : rec.status?.toUpperCase() || "OPEN"}
        </span>
      </div>

      {/* Profit / Loss Financial Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5, fontSize: 10.5 }}>
        <div style={{ background: "#07110b", padding: "6px 7px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontSize: 9, color: "#94a3b8" }}>{rec.refunded ? "Fee (Refunded)" : "Entry Fee"}</div>
          <b style={{ color: rec.refunded ? "#7dd3fc" : "#e2e8f0" }}>৳{rec.entryFee}</b>
        </div>
        <div style={{ background: "#07110b", padding: "6px 7px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontSize: 9, color: "#94a3b8" }}>Prize Won</div>
          <b style={{ color: rec.prizeWon > 0 ? "#fde047" : "#94a3b8" }}>৳{rec.prizeWon}</b>
        </div>
        <div
          style={{
            background: isProfit
              ? "rgba(34,197,94,0.12)"
              : isLoss
                ? "rgba(244,63,94,0.12)"
                : "rgba(148,163,184,0.09)",
            padding: "6px 7px",
            borderRadius: 8,
            border: `1px solid ${
              isProfit ? "rgba(34,197,94,0.35)" : isLoss ? "rgba(244,63,94,0.35)" : "rgba(148,163,184,0.2)"
            }`,
          }}
        >
          <div style={{ fontSize: 9, color: isProfit ? "#86efac" : isLoss ? "#fda4af" : "#cbd5e1" }}>
            {rec.refunded && net === 0 ? "Status" : isProfit ? "Profit" : isLoss ? "Loss" : "Break-even"}
          </div>
          <b style={{ color: isProfit ? "#4ade80" : isLoss ? "#fb7185" : "#e2e8f0" }}>
            {rec.refunded && net === 0 ? "Refunded" : `${isProfit ? "+" : ""}৳${net}`}
          </b>
        </div>
      </div>

      {/* Team quick stats if point table exists */}
      {(rec.rank !== undefined || rec.kills !== undefined || rec.totalPts !== undefined) && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 10 }}>
          {rec.rank !== undefined && (
            <span style={{ padding: "2px 7px", borderRadius: 6, background: "rgba(250,204,21,0.12)", color: "#fde047", fontWeight: 800 }}>
              #{rec.rank} Rank
            </span>
          )}
          <span style={{ padding: "2px 7px", borderRadius: 6, background: "rgba(57,255,20,0.1)", color: "#86efac", fontWeight: 800 }}>
            Booyah: {rec.booyahs ?? 0}
          </span>
          <span style={{ padding: "2px 7px", borderRadius: 6, background: "rgba(56,189,248,0.1)", color: "#7dd3fc", fontWeight: 800 }}>
            Kills: {rec.kills ?? 0}
          </span>
          <span style={{ padding: "2px 7px", borderRadius: 6, background: "rgba(255,255,255,0.07)", color: "#f8fafc", fontWeight: 800 }}>
            Total: {rec.totalPts ?? 0} pts
          </span>
        </div>
      )}

      {/* Room ID & Pass — preserved permanently for joined members & Owner ONLY */}
      <div
        style={{
          background: "#08140d",
          border: "1px solid rgba(57,255,20,0.22)",
          borderRadius: 9,
          padding: "7px 8px",
          display: "grid",
          gap: 5,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, color: "#6ee7b7", fontWeight: 800 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <KeyRound size={12} /> Room ID & Pass
          </span>
          {rec.roomPass && (
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              style={{
                background: "none",
                border: "none",
                color: "#fde047",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                padding: 0,
              }}
            >
              {showPass ? <EyeOff size={11} /> : <Eye size={11} />}
              {showPass ? "Hide" : "Show"}
            </button>
          )}
        </div>
        {rec.roomId || rec.roomPass ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <button
              type="button"
              onClick={() => onCopy(rec.roomId, "Room ID")}
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 7,
                padding: "5px 7px",
                color: "#f8fafc",
                fontSize: 10.5,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                cursor: "pointer",
              }}
            >
              <span>ID: <b>{rec.roomId || "—"}</b></span>
              {rec.roomId && <Copy size={11} color="#39ff14" />}
            </button>
            <button
              type="button"
              onClick={() => onCopy(rec.roomPass, "Room Pass")}
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 7,
                padding: "5px 7px",
                color: "#f8fafc",
                fontSize: 10.5,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                cursor: "pointer",
              }}
            >
              <span>Pass: <b>{rec.roomPass ? (showPass ? rec.roomPass : "••••") : "—"}</b></span>
              {rec.roomPass && <Copy size={11} color="#fde047" />}
            </button>
          </div>
        ) : (
          <div style={{ fontSize: 10.5, color: "#64748b" }}>ID / Pass এখনো সেট করা হয়নি।</div>
        )}
      </div>

      {/* Expandable Full Point Table Snapshot */}
      <button
        type="button"
        onClick={() => setOpenTable(!openTable)}
        style={{
          background: "#102418",
          border: "1px solid rgba(57,255,20,0.3)",
          borderRadius: 8,
          fontSize: 10.5,
          fontWeight: 800,
          padding: "6px 8px",
          color: "#39ff14",
          cursor: "pointer",
        }}
      >
        {openTable ? "▲ Hide Point Table" : `▼ Point Table (${rec.pointRows.length})`}
      </button>

      {openTable && (
        <div style={{ overflowX: "auto", background: "#06100a", border: "1px solid #1b3124", borderRadius: 8, padding: 6 }}>
          {rec.pointRows.length === 0 ? (
            <div style={{ fontSize: 10.5, color: "#94a3b8", textAlign: "center", padding: 6 }}>
              এই টুর্নামেন্টে এখনো পয়েন্ট টেবিল সেভ করা হয়নি।
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5 }}>
              <thead>
                <tr style={{ color: "#94a3b8", borderBottom: "1px solid #1b3124" }}>
                  <th style={{ textAlign: "left", padding: 4 }}>#</th>
                  <th style={{ textAlign: "left", padding: 4 }}>Team</th>
                  <th style={{ textAlign: "center", padding: 4 }}>B</th>
                  <th style={{ textAlign: "center", padding: 4 }}>P</th>
                  <th style={{ textAlign: "center", padding: 4 }}>K</th>
                  <th style={{ textAlign: "right", padding: 4 }}>Pts</th>
                </tr>
              </thead>
              <tbody>
                {rec.pointRows.map((r, i) => {
                  const mine = safeTeamKey(r.teamName) === teamKey;
                  return (
                    <tr
                      key={`${r.slotNo}_${i}`}
                      style={{
                        background: mine ? "rgba(57,255,20,0.16)" : "transparent",
                        color: mine ? "#39ff14" : "#e2e8f0",
                        fontWeight: mine ? 800 : 500,
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                      }}
                    >
                      <td style={{ padding: 4 }}>{r.rank || i + 1}</td>
                      <td style={{ padding: 4, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.teamName}
                      </td>
                      <td style={{ textAlign: "center", padding: 4 }}>{r.booyahs}</td>
                      <td style={{ textAlign: "center", padding: 4 }}>{r.posPts}</td>
                      <td style={{ textAlign: "center", padding: 4 }}>{r.kills}</td>
                      <td style={{ textAlign: "right", padding: 4, fontWeight: 800 }}>{r.total}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export function TeamStatusModal({
  team,
  me,
  isOwnerViewer = false,
  onClose,
}: {
  team: Team;
  me: ViewerIdentity;
  isOwnerViewer?: boolean;
  onClose: () => void;
}) {
  const [histDocs, setHistDocs] = useState<TeamTourneyRecord[]>([]);
  const [liveDocs, setLiveDocs] = useState<TeamTourneyRecord[]>([]);
  const [tab, setTab] = useState<StatusTab>("all");
  const [copied, setCopied] = useState("");

  // Strictly ONLY joined team members and the Owner can view Team Status
  const allowed = canViewTeamStatus(team, me, isOwnerViewer);
  const teamKey = safeTeamKey(team.name);

  useEffect(() => {
    if (!allowed) return;

    const u1 = onSnapshot(
      collection(db, TEAM_TOURNEY_HISTORY_COL),
      (snap) => {
        const rows: TeamTourneyRecord[] = [];
        snap.docs.forEach((d) => {
          const data = d.data() as TeamTourneyRecord;
          if (data.teamKey === teamKey || safeTeamKey(data.teamName) === teamKey) {
            rows.push({
              ...data,
              id: d.id,
              pointRows: Array.isArray(data.pointRows) ? data.pointRows : [],
            });
          }
        });
        setHistDocs(rows);
      },
      () => {}
    );

    const u2 = onSnapshot(
      collection(db, "tournaments"),
      (snap) => {
        const rows: TeamTourneyRecord[] = [];
        snap.docs.forEach((d) => {
          const rec = buildLiveFallbackRecord(d.id, d.data() as Record<string, any>, team.name);
          if (rec) rows.push(rec);
        });
        setLiveDocs(rows);
      },
      () => {}
    );

    return () => {
      u1();
      u2();
    };
  }, [allowed, team.name, teamKey]);

  // Merge permanent lifetime history with any live tournament (lifetime fields preserved)
  const merged = useMemo(() => {
    const map = new Map<number, TeamTourneyRecord>();
    for (const r of histDocs) map.set(r.tourneyId, r);
    for (const live of liveDocs) {
      const prev = map.get(live.tourneyId);
      if (!prev) {
        map.set(live.tourneyId, live);
      } else {
        const entryFee = Math.max(live.entryFee, prev.entryFee);
        const prizeWon = Math.max(live.prizeWon, prev.prizeWon);
        const refunded = Boolean(prev.refunded || live.refunded);
        const pointRows = live.pointRows.length > 0 ? live.pointRows : prev.pointRows;
        map.set(live.tourneyId, {
          ...prev,
          ...live,
          roomId: live.roomId || prev.roomId,
          roomPass: live.roomPass || prev.roomPass,
          entryFee,
          prizeWon,
          refunded,
          netProfit: refunded ? prizeWon : prizeWon - entryFee,
          pointRows,
          rank: live.rank ?? prev.rank,
          booyahs: live.booyahs ?? prev.booyahs,
          posPts: live.posPts ?? prev.posPts,
          kills: live.kills ?? prev.kills,
          totalPts: live.totalPts ?? prev.totalPts,
          deletedFromTourney: prev.deletedFromTourney,
          recordedAt: prev.recordedAt || live.recordedAt,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.completedAt || b.updatedAt || b.recordedAt || 0) - (a.completedAt || a.updatedAt || a.recordedAt || 0)
    );
  }, [histDocs, liveDocs]);

  const active = merged.filter((x) => {
    const s = (x.status || "").toLowerCase();
    return s !== "completed" && s !== "cancelled" && !x.refunded;
  });
  const done = merged.filter((x) => (x.status || "").toLowerCase() === "completed");
  const cancelled = merged.filter((x) => (x.status || "").toLowerCase() === "cancelled" || x.refunded);

  const shown =
    tab === "active"
      ? active
      : tab === "completed"
        ? done
        : tab === "cancelled"
          ? cancelled
          : merged;

  // Lifetime aggregates
  const totals = useMemo(() => {
    let totalEntry = 0;
    let totalWon = 0;
    let totalKills = 0;
    let totalBooyahs = 0;
    let wins = 0;
    let bestRank = 0;
    for (const r of merged) {
      if (!r.refunded) totalEntry += Number(r.entryFee) || 0;
      totalWon += Number(r.prizeWon) || 0;
      totalKills += Number(r.kills) || 0;
      totalBooyahs += Number(r.booyahs) || 0;
      if (r.rank === 1) wins += 1;
      if (r.rank && (bestRank === 0 || r.rank < bestRank)) bestRank = r.rank;
    }
    return {
      totalEntry,
      totalWon,
      netProfit: totalWon - totalEntry,
      totalKills,
      totalBooyahs,
      wins,
      bestRank,
    };
  }, [merged]);

  function onCopy(val: string, label: string) {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(`${label} Copied`);
    setTimeout(() => setCopied(""), 1500);
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(0,0,0,0.82)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 460,
          maxHeight: "88vh",
          overflowY: "auto",
          display: "grid",
          gap: 10,
          padding: 14,
          borderRadius: 18,
          background: "linear-gradient(160deg, #0a1710 0%, #050a08 100%)",
          border: "1px solid rgba(57,255,20,0.38)",
          boxShadow: "0 20px 50px rgba(0,0,0,0.7)",
        }}
      >
        {/* Top Bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span>{team.name}</span>
              {team.tag && <span style={{ color: "#fde047", fontSize: 12 }}>[{team.tag}]</span>}
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 900,
                  padding: "2px 6px",
                  borderRadius: 999,
                  background: "rgba(57,255,20,0.14)",
                  color: "#39ff14",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                }}
              >
                <ShieldCheck size={10} /> LIFETIME
              </span>
            </div>
            <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 2 }}>
              Private Team Dossier · {team.members.length} Members · Members & Owner only
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.18)",
              background: "rgba(255,255,255,0.06)",
              color: "#f8fafc",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Strict Access Gate */}
        {!allowed ? (
          <div
            style={{
              padding: "26px 16px",
              borderRadius: 14,
              background: "rgba(244,63,94,0.08)",
              border: "1px solid rgba(244,63,94,0.32)",
              textAlign: "center",
              display: "grid",
              gap: 8,
              justifyItems: "center",
            }}
          >
            <Lock size={28} color="#fb7185" />
            <b style={{ color: "#fda4af", fontSize: 13 }}>Access Restricted</b>
            <div style={{ fontSize: 11.5, color: "#cbd5e1", lineHeight: 1.5 }}>
              এই টিমের লাইফটাইম স্ট্যাটাস, প্রফিট/লস এবং রুম ID/Pass শুধুমাত্র এই টিমে যুক্ত মেম্বার এবং Owner দেখতে পারবেন।
            </div>
          </div>
        ) : (
          <>
            {/* Lifetime Profit / Loss Hero Strip */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 6,
                padding: 8,
                borderRadius: 12,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <div>
                <div style={{ fontSize: 9.5, color: "#94a3b8" }}>Total Entry</div>
                <b style={{ fontSize: 13.5, color: "#f8fafc" }}>৳{totals.totalEntry}</b>
              </div>
              <div>
                <div style={{ fontSize: 9.5, color: "#94a3b8" }}>Total Won</div>
                <b style={{ fontSize: 13.5, color: "#fde047" }}>৳{totals.totalWon}</b>
              </div>
              <div>
                <div style={{ fontSize: 9.5, color: totals.netProfit >= 0 ? "#86efac" : "#fda4af", display: "flex", alignItems: "center", gap: 3 }}>
                  {totals.netProfit >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                  Net {totals.netProfit >= 0 ? "Profit" : "Loss"}
                </div>
                <b style={{ fontSize: 13.5, color: totals.netProfit > 0 ? "#4ade80" : totals.netProfit < 0 ? "#fb7185" : "#e2e8f0" }}>
                  {totals.netProfit > 0 ? "+" : ""}৳{totals.netProfit}
                </b>
              </div>
            </div>

            {/* Compact Lifetime Performance Counters */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5, textAlign: "center", fontSize: 10 }}>
              <div style={{ background: "#0b1911", padding: "6px 4px", borderRadius: 9 }}>
                <b style={{ fontSize: 13, color: "#f8fafc" }}>{merged.length}</b>
                <div style={{ color: "#94a3b8" }}>Played</div>
              </div>
              <div style={{ background: "#0b1911", padding: "6px 4px", borderRadius: 9 }}>
                <b style={{ fontSize: 13, color: "#fde047", display: "inline-flex", alignItems: "center", gap: 2 }}>
                  <Trophy size={11} /> {totals.wins}
                </b>
                <div style={{ color: "#94a3b8" }}>#1 Wins</div>
              </div>
              <div style={{ background: "#0b1911", padding: "6px 4px", borderRadius: 9 }}>
                <b style={{ fontSize: 13, color: "#39ff14" }}>{totals.totalKills}</b>
                <div style={{ color: "#94a3b8" }}>Kills</div>
              </div>
              <div style={{ background: "#0b1911", padding: "6px 4px", borderRadius: 9 }}>
                <b style={{ fontSize: 13, color: "#7dd3fc", display: "inline-flex", alignItems: "center", gap: 2 }}>
                  <Award size={11} /> {totals.bestRank ? `#${totals.bestRank}` : "—"}
                </b>
                <div style={{ color: "#94a3b8" }}>Best</div>
              </div>
            </div>

            {/* Filter Tabs */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
              {([
                { k: "all", label: `All (${merged.length})` },
                { k: "active", label: `Live (${active.length})` },
                { k: "completed", label: `Done (${done.length})` },
                { k: "cancelled", label: `Cancel (${cancelled.length})` },
              ] as { k: StatusTab; label: string }[]).map((x) => (
                <button
                  key={x.k}
                  type="button"
                  onClick={() => setTab(x.k)}
                  style={{
                    padding: "6px 4px",
                    borderRadius: 9,
                    border: `1px solid ${tab === x.k ? "#39ff14" : "rgba(255,255,255,0.12)"}`,
                    background: tab === x.k ? "#39ff14" : "#0b1410",
                    color: tab === x.k ? "#040906" : "#cbd5e1",
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {x.label}
                </button>
              ))}
            </div>

            {copied && (
              <div style={{ fontSize: 11, color: "#39ff14", fontWeight: 800, textAlign: "center" }}>
                ✓ {copied}
              </div>
            )}

            {shown.length === 0 ? (
              <div style={{ fontSize: 12, color: "#94a3b8", textAlign: "center", padding: 18 }}>
                কোনো টুর্নামেন্ট হিস্ট্রি পাওয়া যায়নি।
              </div>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {shown.map((rec) => (
                  <StatusTourneyCard key={rec.id} rec={rec} teamKey={teamKey} onCopy={onCopy} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
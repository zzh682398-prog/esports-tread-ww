import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Crown,
  Download,
  Edit3,
  Eye,
  Flame,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type { UserAcc } from "./HomeView";
import {
  canEditContent,
  canManageMatchLifecycle,
  resolveStaffRole,
  writeActivityHistory,
  type StaffRole,
} from "./modService";
import {
  downloadPointTablePng,
  getPointTheme,
  POINT_THEMES,
  type PointTableTheme,
  type PointThemeId,
} from "./pointTableThemes";
import {
  markMatchCompleted,
  previewAutoPayouts,
  savePointTable,
  type PointConfig,
  type PointRow,
  type Tourney,
} from "./TourneyOps";

// Official Free Fire World Series (FFWS) placement points
const FFWS_PLACE_PTS: Record<number, number> = {
  1: 12,
  2: 9,
  3: 8,
  4: 7,
  5: 6,
  6: 5,
  7: 4,
  8: 3,
  9: 2,
  10: 1,
};

function getFfwsPlacePts(rank: number): number {
  return FFWS_PLACE_PTS[rank] ?? 0;
}

type FullCfg = {
  bannerTitle: string;
  bannerSub: string;
  colNumber: string;
  colName: string;
  colBooyah: string;
  colPos: string;
  colKill: string;
  colTotal: string;
  colFooter: string;
  theme: PointThemeId;
  topCount: 12 | 18;
  scoringPreset: "ffws" | "ffws_18" | "custom";
  killMultiplier: number;
  showMatches: boolean;
  qualifyTop: 0 | 3 | 6 | 12;
  showMvpStrip: boolean;
  mvpText: string;
  stageBadge: string;
};

const DEFAULT_CFG: FullCfg = {
  bannerTitle: "OVERALL STANDINGS",
  bannerSub: "OFFICIAL POINT TABLE",
  colNumber: "#",
  colName: "TEAM",
  colBooyah: "BOOYAH",
  colPos: "PLACE",
  colKill: "ELIMS",
  colTotal: "TOTAL",
  colFooter: "ESPORTS OFFICIAL STANDINGS",
  theme: "emerald_gold",
  topCount: 12,
  scoringPreset: "ffws",
  killMultiplier: 1,
  showMatches: false,
  qualifyTop: 0,
  showMvpStrip: true,
  mvpText: "",
  stageBadge: "",
};

function resolveTopCount(t: Tourney): 12 | 18 {
  const cfgCount = Number(t.pointConfig?.topCount);
  if (cfgCount === 18) return 18;
  if (cfgCount === 12) return 12;
  const maxS = Math.max(t.maxSlots || 0, (t.slots || []).length, (t.pointRows || []).length);
  return maxS > 12 ? 18 : 12;
}

function buildRowsForCount(t: Tourney, count: 12 | 18): PointRow[] {
  const slotMap = new Map((t.slots || []).map((s) => [s.slotNo, s]));
  const savedMap = new Map((t.pointRows || []).map((r) => [r.slotNo, r]));
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    const slot = slotMap.get(num);
    const saved = savedMap.get(num);
    return {
      slotNo: num,
      teamName: slot?.teamName || saved?.teamName || `SLOT ${String(num).padStart(2, "0")}`,
      teamLogo: slot?.teamLogo || saved?.teamLogo || "",
      matches: Number(saved?.matches) || 0,
      booyahs: Number(saved?.booyahs) || 0,
      posPts: Number(saved?.posPts) || 0,
      kills: Number(saved?.kills) || 0,
      totalOverride: saved?.totalOverride ?? null,
    };
  });
}

function buildConfig(t: Tourney): FullCfg {
  const topCount = resolveTopCount(t);
  return {
    bannerTitle: t.pointConfig?.bannerTitle || "OVERALL STANDINGS",
    bannerSub: t.pointConfig?.bannerSub || `${t.title || "TOURNAMENT"} • ${t.time || "LIVE"}`,
    colNumber: t.pointConfig?.colNumber || DEFAULT_CFG.colNumber,
    colName: t.pointConfig?.colName || DEFAULT_CFG.colName,
    colBooyah: t.pointConfig?.colBooyah || DEFAULT_CFG.colBooyah,
    colPos: t.pointConfig?.colPos || DEFAULT_CFG.colPos,
    colKill: t.pointConfig?.colKill || DEFAULT_CFG.colKill,
    colTotal: t.pointConfig?.colTotal || DEFAULT_CFG.colTotal,
    colFooter: t.pointConfig?.colFooter || t.title || DEFAULT_CFG.colFooter,
    theme: (t.pointConfig?.theme as PointThemeId) || "classic",
    topCount,
    scoringPreset: t.pointConfig?.scoringPreset || (topCount === 18 ? "ffws_18" : "ffws"),
    killMultiplier: Number(t.pointConfig?.killMultiplier) > 0 ? Number(t.pointConfig?.killMultiplier) : 1,
    showMatches: Boolean(t.pointConfig?.showMatches),
    qualifyTop: ([0, 3, 6, 12].includes(Number(t.pointConfig?.qualifyTop))
      ? Number(t.pointConfig?.qualifyTop)
      : 0) as 0 | 3 | 6 | 12,
    showMvpStrip: t.pointConfig?.showMvpStrip !== undefined ? Boolean(t.pointConfig.showMvpStrip) : true,
    mvpText: t.pointConfig?.mvpText || "",
    stageBadge: t.pointConfig?.stageBadge || "",
  };
}

function calcTotal(r: PointRow): number {
  return r.totalOverride !== null && r.totalOverride !== undefined && !Number.isNaN(Number(r.totalOverride))
    ? Math.max(0, Number(r.totalOverride))
    : Math.max(0, (Number(r.posPts) || 0) + (Number(r.kills) || 0));
}

function isManualOverride(r: PointRow): boolean {
  return r.totalOverride !== null && r.totalOverride !== undefined && !Number.isNaN(Number(r.totalOverride));
}

function StandingsColumn({
  rows,
  startRank,
  cfg,
  theme,
}: {
  rows: (PointRow & { total: number })[];
  startRank: number;
  cfg: FullCfg;
  theme: PointTableTheme;
}) {
  const cols = cfg.showMatches
    ? "30px minmax(82px, 1fr) 30px 36px 38px 36px 42px"
    : "32px minmax(88px, 1fr) 40px 40px 40px 44px";

  return (
    <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
      {/* Header strip */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: cols,
          gap: 3,
          alignItems: "center",
          padding: "7px 8px",
          borderRadius: 8,
          background: theme.headerBg,
          color: theme.headerText,
          fontSize: 8.5,
          fontWeight: 900,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
        }}
      >
        <span style={{ textAlign: "center" }}>{cfg.colNumber}</span>
        <span>{cfg.colName}</span>
        {cfg.showMatches && <span style={{ textAlign: "center" }}>M</span>}
        <span style={{ textAlign: "center" }}>{cfg.colBooyah.slice(0, 5)}</span>
        <span style={{ textAlign: "center" }}>{cfg.colPos.slice(0, 5)}</span>
        <span style={{ textAlign: "center" }}>{cfg.colKill.slice(0, 5)}</span>
        <span style={{ textAlign: "right" }}>{cfg.colTotal.slice(0, 5)}</span>
      </div>

      {/* Rows */}
      {rows.map((r, idx) => {
        const rank = startRank + idx;
        const isFirst = rank === 1;
        const isTop3 = rank <= 3;
        const isAlt = idx % 2 === 1;
        const rowBg = isFirst ? theme.rowFirstBg : isAlt ? theme.rowAltBg : theme.rowBg;
        const rowColor = isFirst ? theme.rowFirstText : theme.teamText;
        const statCol = isFirst ? theme.rowFirstText : theme.statText;
        const rankChip = theme.id === "cyber_lime";
        const showCutoff = cfg.qualifyTop > 0 && rank === cfg.qualifyTop && idx < rows.length - 1;

        return (
          <div key={`${r.slotNo}_${rank}`} style={{ display: "grid", gap: 4 }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: cols,
                gap: 3,
                alignItems: "center",
                padding: rankChip ? "0 8px 0 0" : "6px 8px",
                minHeight: 34,
                borderRadius: 8,
                background: rowBg,
                border: `1px solid ${isFirst ? theme.rowFirstBorder : isTop3 ? theme.frameBorder : theme.rowBorder}`,
                boxShadow: isFirst ? `0 0 12px ${theme.accentGlow}` : "none",
                color: rowColor,
                fontSize: 10.5,
                overflow: "hidden",
              }}
            >
              {/* Rank */}
              <div
                style={{
                  display: "grid",
                  placeItems: "center",
                  height: "100%",
                  minHeight: 34,
                  background: rankChip ? "#ffffff" : "transparent",
                  color: isFirst
                    ? rankChip
                      ? "#f97316"
                      : theme.rankFirstColor
                    : rankChip
                      ? "#111827"
                      : theme.rankColor,
                  fontWeight: 900,
                  fontSize: 11.5,
                }}
              >
                {isFirst ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
                    <Crown size={10} />1
                  </span>
                ) : (
                  rank
                )}
              </div>

              {/* Logo + Name */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                  paddingLeft: rankChip ? 4 : 0,
                }}
              >
                {r.teamLogo ? (
                  <img
                    src={r.teamLogo}
                    alt={r.teamName}
                    style={{ width: 20, height: 20, borderRadius: 5, objectFit: "cover", flexShrink: 0 }}
                  />
                ) : (
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 5,
                      background: theme.logoBg,
                      color: theme.logoText,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 9.5,
                      fontWeight: 900,
                      flexShrink: 0,
                    }}
                  >
                    {(r.teamName || "T").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: 10.5,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    textTransform: "uppercase",
                  }}
                >
                  {r.teamName}
                </span>
              </div>

              {cfg.showMatches && (
                <span style={{ textAlign: "center", fontWeight: 700, color: statCol, opacity: 0.9 }}>
                  {r.matches || 0}
                </span>
              )}
              <span
                style={{
                  textAlign: "center",
                  fontWeight: 700,
                  color: isFirst && theme.id !== "emerald_gold" ? "#fef08a" : theme.booyahText,
                }}
              >
                {r.booyahs || 0}
              </span>
              <span style={{ textAlign: "center", fontWeight: 600, color: statCol }}>{r.posPts}</span>
              <span style={{ textAlign: "center", fontWeight: 600, color: statCol }}>{r.kills}</span>
              <b
                style={{
                  textAlign: "right",
                  fontSize: 11.5,
                  color: isFirst ? theme.totalFirstText : theme.totalText,
                }}
              >
                {r.total}
              </b>
            </div>

            {showCutoff && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "1px 4px" }}>
                <div style={{ flex: 1, borderTop: `1.5px dashed ${theme.isLightBackdrop ? "#16a34a" : "#39ff14"}` }} />
                <span
                  style={{
                    fontSize: 8,
                    fontWeight: 900,
                    letterSpacing: "0.08em",
                    color: theme.isLightBackdrop ? "#15803d" : "#4ade80",
                    textTransform: "uppercase",
                  }}
                >
                  ▲ TOP {cfg.qualifyTop} QUALIFY LINE
                </span>
                <div style={{ flex: 1, borderTop: `1.5px dashed ${theme.isLightBackdrop ? "#16a34a" : "#39ff14"}` }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function TourneyPoints({
  t,
  canView,
  isHost,
  user,
  setMsg,
}: {
  t: Tourney;
  canView: boolean;
  isHost: boolean;
  user?: UserAcc;
  setMsg: (m: string) => void;
}) {
  const [role, setRole] = useState<StaffRole>("user");
  const [cfg, setCfg] = useState<FullCfg>(() => buildConfig(t));
  const [rows, setRows] = useState<PointRow[]>(() => buildRowsForCount(t, resolveTopCount(t)));
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [showFfwsTools, setShowFfwsTools] = useState(false);
  const [showMatchAdder, setShowMatchAdder] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Quick FFWS Match Adder state
  const [addSlot, setAddSlot] = useState<number>(1);
  const [addRank, setAddRank] = useState<number>(1);
  const [addKills, setAddKills] = useState<string>("0");

  useEffect(() => {
    const nextCfg = buildConfig(t);
    setCfg(nextCfg);
    setRows(buildRowsForCount(t, nextCfg.topCount));
  }, [t]);

  useEffect(() => {
    if (user) resolveStaffRole(user).then(setRole).catch(() => {});
  }, [user?.email, user?.name]);

  const canEdit = isHost || canEditContent(role);
  if (!canView && !canEdit) return null;

  const theme = getPointTheme(cfg.theme);

  // Official FFWS tie-breaker: Total -> Booyahs -> Place Pts -> Kills -> Slot
  const rankedRows = useMemo(
    () =>
      [...rows]
        .slice(0, cfg.topCount)
        .map((r) => ({ ...r, booyahs: Number(r.booyahs) || 0, matches: Number(r.matches) || 0, total: calcTotal(r) }))
        .sort(
          (a, b) =>
            b.total - a.total ||
            (b.booyahs || 0) - (a.booyahs || 0) ||
            (Number(b.posPts) || 0) - (Number(a.posPts) || 0) ||
            b.kills - a.kills ||
            a.slotNo - b.slotNo
        ),
    [rows, cfg.topCount]
  );

  const top1 = rankedRows[0];
  const topFragger = useMemo(() => {
    const sortedKills = [...rankedRows].sort((a, b) => b.kills - a.kills || b.total - a.total);
    return sortedKills[0] && sortedKills[0].kills > 0 ? sortedKills[0] : null;
  }, [rankedRows]);

  const totalElims = useMemo(() => rankedRows.reduce((s, r) => s + (Number(r.kills) || 0), 0), [rankedRows]);
  const totalBooyahs = useMemo(() => rankedRows.reduce((s, r) => s + (Number(r.booyahs) || 0), 0), [rankedRows]);

  const mvpSpotlightLine = useMemo(() => {
    if (!cfg.showMvpStrip) return "";
    if (cfg.mvpText.trim()) return `👑 MVP: ${cfg.mvpText.trim()}`;
    if (topFragger) return `🔥 TOP FRAGGER: ${topFragger.teamName} • ${topFragger.kills} ELIMS  |  TOTAL ELIMS: ${totalElims}`;
    return "";
  }, [cfg.showMvpStrip, cfg.mvpText, topFragger, totalElims]);

  const hasSavedTable = Array.isArray(t.pointRows) && t.pointRows.length > 0;
  const twoCol = cfg.topCount === 18;

  const switchTopCount = (nextCount: 12 | 18) => {
    if (!canEdit) return;
    setCfg((prev) => ({
      ...prev,
      topCount: nextCount,
      scoringPreset: nextCount === 18 ? "ffws_18" : "ffws",
    }));
    setRows((prev) => {
      const prevMap = new Map(prev.map((r) => [r.slotNo, r]));
      const slotMap = new Map((t.slots || []).map((s) => [s.slotNo, s]));
      const savedMap = new Map((t.pointRows || []).map((r) => [r.slotNo, r]));
      return Array.from({ length: nextCount }, (_, idx) => {
        const num = idx + 1;
        const cur = prevMap.get(num);
        if (cur) return cur;
        const slot = slotMap.get(num);
        const saved = savedMap.get(num);
        return {
          slotNo: num,
          teamName: slot?.teamName || saved?.teamName || `SLOT ${String(num).padStart(2, "0")}`,
          teamLogo: slot?.teamLogo || saved?.teamLogo || "",
          matches: Number(saved?.matches) || 0,
          booyahs: Number(saved?.booyahs) || 0,
          posPts: Number(saved?.posPts) || 0,
          kills: Number(saved?.kills) || 0,
          totalOverride: saved?.totalOverride ?? null,
        };
      });
    });
  };

  /**
   * AUTO-TOTAL FIX:
   * Whenever posPts, kills, or booyahs are updated, clear totalOverride to null
   * so Total IMMEDIATELY recalculates automatically as (posPts + kills)!
   * Staff can still manually edit Total anytime to override.
   */
  const updateRow = <K extends keyof PointRow>(slotNo: number, field: K, val: PointRow[K]) => {
    if (!canEdit) return;
    setRows((prev) =>
      prev.map((r) => {
        if (r.slotNo !== slotNo) return r;
        if (field === "posPts" || field === "kills" || field === "booyahs") {
          return { ...r, [field]: val, totalOverride: null };
        }
        return { ...r, [field]: val };
      })
    );
  };

  const resetRowAutoTotal = (slotNo: number) => {
    setRows((prev) => prev.map((r) => (r.slotNo === slotNo ? { ...r, totalOverride: null } : r)));
  };

  const addMatchResultToTeam = () => {
    if (!canEdit) return;
    const placePts = getFfwsPlacePts(addRank);
    const rawKills = Math.max(0, Number(addKills) || 0);
    const killPts = Math.round(rawKills * (cfg.killMultiplier || 1));
    const booyahAdd = addRank === 1 ? 1 : 0;

    setRows((prev) =>
      prev.map((r) => {
        if (r.slotNo !== addSlot) return r;
        return {
          ...r,
          matches: (Number(r.matches) || 0) + 1,
          booyahs: (Number(r.booyahs) || 0) + booyahAdd,
          posPts: (Number(r.posPts) || 0) + placePts,
          kills: (Number(r.kills) || 0) + killPts,
          totalOverride: null, // ALWAYS auto-recalculate Total!
        };
      })
    );
    const targetName = rows.find((r) => r.slotNo === addSlot)?.teamName || `Slot ${addSlot}`;
    setMsg(`+${placePts + killPts} pts added to ${targetName} (#${addRank}, ${rawKills} kills${booyahAdd ? ", BOOYAH!" : ""})`);
    setAddKills("0");
  };

  const onSave = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    try {
      const cleanRows = rows.slice(0, cfg.topCount).map((r) => ({
        ...r,
        matches: Math.max(0, Number(r.matches) || 0),
        booyahs: Math.max(0, Number(r.booyahs) || 0),
        posPts: Math.max(0, Number(r.posPts) || 0),
        kills: Math.max(0, Number(r.kills) || 0),
      }));
      const saveCfg: PointConfig = {
        bannerTitle: cfg.bannerTitle.trim() || "OVERALL STANDINGS",
        bannerSub: cfg.bannerSub.trim() || t.title,
        colNumber: cfg.colNumber.trim() || "#",
        colName: cfg.colName.trim() || "TEAM",
        colBooyah: cfg.colBooyah.trim() || "BOOYAH",
        colPos: cfg.colPos.trim() || "PLACE",
        colKill: cfg.colKill.trim() || "ELIMS",
        colTotal: cfg.colTotal.trim() || "TOTAL",
        colFooter: cfg.colFooter.trim() || t.title,
        theme: cfg.theme,
        topCount: cfg.topCount,
        scoringPreset: cfg.scoringPreset,
        killMultiplier: cfg.killMultiplier,
        showMatches: cfg.showMatches,
        qualifyTop: cfg.qualifyTop,
        showMvpStrip: cfg.showMvpStrip,
        mvpText: cfg.mvpText.trim(),
        stageBadge: cfg.stageBadge.trim(),
      };
      await savePointTable(t.id, cleanRows, saveCfg, setMsg);
      const top3 = [...cleanRows]
        .map((r) => ({ ...r, total: calcTotal(r) }))
        .sort(
          (a, b) =>
            b.total - a.total ||
            (b.booyahs || 0) - (a.booyahs || 0) ||
            b.posPts - a.posPts ||
            b.kills - a.kills
        )
        .slice(0, 3)
        .map((r, i) => `#${i + 1} ${r.teamName} (${r.total} pts)`)
        .join(", ");
      const activeRole = user ? await resolveStaffRole(user) : "host";
      await writeActivityHistory(
        { email: user?.email || "", name: user?.name || t.host || "Staff", role: activeRole },
        "TOURNEY",
        "POINTS_SAVED",
        `${t.title} [Top ${cfg.topCount} • ${theme.name}]: ${top3}`,
        { tourneyTitle: t.title, pointTableSummary: top3 }
      );
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const onDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadPointTablePng({
        title: cfg.bannerTitle,
        subTitle: cfg.bannerSub,
        footer: cfg.colFooter,
        tourneyName: t.title,
        themeId: cfg.theme,
        topCount: cfg.topCount,
        showMatches: cfg.showMatches,
        qualifyTop: cfg.qualifyTop,
        mvpLine: mvpSpotlightLine,
        stageBadge: cfg.stageBadge || `TOP ${cfg.topCount} STANDINGS`,
        rows: rankedRows.map((r, idx) => ({
          rank: idx + 1,
          slotNo: r.slotNo,
          teamName: r.teamName,
          teamLogo: r.teamLogo,
          matches: r.matches || 0,
          booyahs: r.booyahs || 0,
          posPts: r.posPts,
          kills: r.kills,
          total: r.total,
        })),
        labels: {
          colNumber: cfg.colNumber,
          colName: cfg.colName,
          colBooyah: cfg.colBooyah,
          colPos: cfg.colPos,
          colKill: cfg.colKill,
          colTotal: cfg.colTotal,
        },
      });
      setMsg("Point table PNG ডাউনলোড হয়েছে!");
    } catch {
      setMsg("ডাউনলোড করা যায়নি, আবার চেষ্টা করুন।");
    } finally {
      setDownloading(false);
    }
  };

  const isDone = t.status === "Completed";
  const pays = previewAutoPayouts(t);
  const totalPay = pays.reduce((s, x) => s + x.amount, 0);
  const previewAddPP = getFfwsPlacePts(addRank);
  const previewAddKP = Math.round((Math.max(0, Number(addKills) || 0)) * (cfg.killMultiplier || 1));

  return (
    <>
      {/* Compact sleek card inside Points section */}
      <div
        style={{
          borderRadius: 14,
          padding: "11px 13px",
          background: "linear-gradient(155deg, rgba(13,24,19,0.96), rgba(7,12,14,0.98))",
          border: `1px solid ${theme.outerBorder}`,
          display: "grid",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  background: theme.swatch,
                  border: "1px solid rgba(255,255,255,0.45)",
                  flexShrink: 0,
                }}
              />
              <b style={{ fontSize: 13, color: "#f8fafc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {t.title}
              </b>
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 900,
                  padding: "1px 6px",
                  borderRadius: 999,
                  background: isDone ? "rgba(250,204,21,0.14)" : "rgba(57,255,20,0.12)",
                  color: isDone ? "#fde047" : "#39ff14",
                }}
              >
                {isDone ? "DONE" : t.status?.toUpperCase() || "LIVE"}
              </span>
            </div>
            <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 2 }}>
              Top {cfg.topCount} • {theme.name} • {t.mode || "Squad"}
              {hasSavedTable && top1 ? (
                <span style={{ color: "#fde047", fontWeight: 700 }}>
                  {" "}• <Trophy size={10} style={{ display: "inline", verticalAlign: "-1px" }} /> #1 {top1.teamName} ({top1.total} pts)
                </span>
              ) : (
                <span> • Not updated yet</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setOpenModal(true);
            }}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg, #39ff14 0%, #10b981 100%)",
              color: "#031109",
              fontSize: 11.5,
              fontWeight: 900,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <Eye size={13} /> See Point Table
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setOpenModal(true);
              }}
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid rgba(250,204,21,0.45)",
                background: "rgba(250,204,21,0.12)",
                color: "#fde047",
                fontSize: 11.5,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Edit3 size={12} /> Edit PT
            </button>
          )}
        </div>
      </div>

      {/* Full-Screen Premium Point Table Viewer & Editor Modal */}
      {openModal && (
        <div
          onClick={() => {
            setOpenModal(false);
            setEditing(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1300,
            background: "rgba(2,6,8,0.88)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            padding: "12px 10px 28px",
            overflowY: "auto",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: twoCol && !editing ? 900 : 610,
              borderRadius: 18,
              background: "#070e0c",
              border: "1px solid rgba(255,255,255,0.14)",
              boxShadow: "0 24px 64px rgba(0,0,0,0.75)",
              overflow: "hidden",
              display: "grid",
            }}
          >
            {/* Sticky Modal Action Bar */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                background: "rgba(10,18,15,0.96)",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                flexWrap: "wrap",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: "#f8fafc" }}>{t.title}</div>
                <div style={{ fontSize: 10, color: "#94a3b8" }}>
                  Top {cfg.topCount} • {theme.name} • {cfg.scoringPreset === "custom" ? `Custom (${cfg.killMultiplier}x)` : "FFWS Official"}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={downloading}
                  onClick={onDownload}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 9,
                    border: "1px solid rgba(56,189,248,0.42)",
                    background: "rgba(56,189,248,0.14)",
                    color: "#7dd3fc",
                    fontSize: 11,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    cursor: "pointer",
                  }}
                >
                  <Download size={12} /> {downloading ? "Saving..." : "Download"}
                </button>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing(!editing)}
                    style={{
                      padding: "6px 10px",
                      borderRadius: 9,
                      border: `1px solid ${editing ? "#f87171" : "rgba(250,204,21,0.45)"}`,
                      background: editing ? "rgba(248,113,113,0.16)" : "rgba(250,204,21,0.14)",
                      color: editing ? "#fca5a5" : "#fde047",
                      fontSize: 11,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      cursor: "pointer",
                    }}
                  >
                    <Edit3 size={12} /> {editing ? "Close Edit" : "Edit PT"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setOpenModal(false);
                    setEditing(false);
                  }}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.18)",
                    background: "rgba(255,255,255,0.06)",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Staff Premium Customization & FFWS Editor Panel */}
            {canEdit && editing && (
              <div
                style={{
                  padding: 12,
                  background: "linear-gradient(180deg, rgba(15,23,42,0.96), rgba(9,15,20,0.98))",
                  borderBottom: "1px solid rgba(255,255,255,0.1)",
                  display: "grid",
                  gap: 10,
                }}
              >
                {/* Row 1: Top 12 / Top 18 + Tool toggles */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    {([12, 18] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => switchTopCount(cnt)}
                        style={{
                          padding: "5px 11px",
                          borderRadius: 8,
                          border: `1px solid ${cfg.topCount === cnt ? "#39ff14" : "rgba(255,255,255,0.16)"}`,
                          background: cfg.topCount === cnt ? "#39ff14" : "rgba(255,255,255,0.04)",
                          color: cfg.topCount === cnt ? "#041008" : "#e2e8f0",
                          fontSize: 10.5,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        TOP {cnt}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setShowMatchAdder(!showMatchAdder)}
                      style={{
                        padding: "5px 9px",
                        borderRadius: 8,
                        border: `1px solid ${showMatchAdder ? "#39ff14" : "rgba(57,255,20,0.38)"}`,
                        background: showMatchAdder ? "rgba(57,255,20,0.2)" : "rgba(57,255,20,0.09)",
                        color: "#39ff14",
                        fontSize: 10,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        cursor: "pointer",
                      }}
                    >
                      <Plus size={11} /> Add Match
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFfwsTools(!showFfwsTools)}
                      style={{
                        padding: "5px 9px",
                        borderRadius: 8,
                        border: `1px solid ${showFfwsTools ? "#fde047" : "rgba(250,204,21,0.36)"}`,
                        background: showFfwsTools ? "rgba(250,204,21,0.2)" : "rgba(250,204,21,0.08)",
                        color: "#fde047",
                        fontSize: 10,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        cursor: "pointer",
                      }}
                    >
                      <Sparkles size={11} /> FFWS Pro
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLabels(!showLabels)}
                      style={{
                        padding: "5px 9px",
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,0.16)",
                        background: showLabels ? "rgba(56,189,248,0.16)" : "rgba(255,255,255,0.05)",
                        color: showLabels ? "#7dd3fc" : "#cbd5e1",
                        fontSize: 10,
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        cursor: "pointer",
                      }}
                    >
                      <SlidersHorizontal size={11} /> Labels
                    </button>
                  </div>
                </div>

                {/* Quick FFWS Match Result Adder */}
                {showMatchAdder && (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 11,
                      background: "rgba(16,185,129,0.09)",
                      border: "1px solid rgba(52,211,153,0.36)",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5 }}>
                      <b style={{ color: "#6ee7b7" }}>⚡ FFWS Match Calculator (Auto Add)</b>
                      <span style={{ color: "#fde047", fontWeight: 800 }}>
                        +{previewAddPP} PP + {previewAddKP} KP = +{previewAddPP + previewAddKP} pts
                      </span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1.6fr 0.9fr 0.8fr auto", gap: 6, alignItems: "center" }}>
                      <select
                        value={addSlot}
                        onChange={(e) => setAddSlot(Number(e.target.value))}
                        style={{ padding: "6px 6px", fontSize: 11 }}
                      >
                        {rows.slice(0, cfg.topCount).map((r) => (
                          <option key={r.slotNo} value={r.slotNo}>
                            S{r.slotNo}: {r.teamName}
                          </option>
                        ))}
                      </select>
                      <select
                        value={addRank}
                        onChange={(e) => setAddRank(Number(e.target.value))}
                        style={{ padding: "6px 6px", fontSize: 11 }}
                      >
                        {Array.from({ length: cfg.topCount }, (_, i) => i + 1).map((rk) => (
                          <option key={rk} value={rk}>
                            #{rk} ({getFfwsPlacePts(rk)}p)
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={addKills}
                        onChange={(e) => setAddKills(e.target.value)}
                        placeholder="Kills"
                        style={{ padding: "6px 6px", fontSize: 11, textAlign: "center" }}
                      />
                      <button
                        type="button"
                        onClick={addMatchResultToTeam}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 8,
                          border: "none",
                          background: "#39ff14",
                          color: "#041108",
                          fontSize: 11,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        + Add
                      </button>
                    </div>
                    <div style={{ fontSize: 9.5, color: "#94a3b8" }}>
                      FFWS Official: #1=12, #2=9, #3=8, #4=7, #5=6, #6=5, #7=4, #8=3, #9=2, #10=1, #11+=0 • Kill ×{cfg.killMultiplier} • Total auto updates!
                    </div>
                  </div>
                )}

                {/* FFWS Pro Settings Drawer */}
                {showFfwsTools && (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 11,
                      background: "rgba(250,204,21,0.07)",
                      border: "1px solid rgba(250,204,21,0.32)",
                      display: "grid",
                      gap: 8,
                      fontSize: 10.5,
                    }}
                  >
                    <b style={{ color: "#fde047" }}>🏆 FFWS Pro Standings System</b>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <label style={{ display: "grid", gap: 3, color: "#cbd5e1" }}>
                        Scoring System
                        <select
                          value={cfg.scoringPreset}
                          onChange={(e) => {
                            const p = e.target.value as FullCfg["scoringPreset"];
                            setCfg({
                              ...cfg,
                              scoringPreset: p,
                              killMultiplier: p === "custom" ? cfg.killMultiplier : 1,
                            });
                          }}
                          style={{ padding: "5px 6px", fontSize: 11 }}
                        >
                          <option value="ffws">FFWS Official (12-10-1x)</option>
                          <option value="ffws_18">FFWS 18-Team League (1x)</option>
                          <option value="custom">Custom Kill Multiplier</option>
                        </select>
                      </label>

                      <label style={{ display: "grid", gap: 3, color: "#cbd5e1" }}>
                        Kill Points (per kill)
                        <select
                          value={cfg.killMultiplier}
                          onChange={(e) => setCfg({ ...cfg, killMultiplier: Number(e.target.value) || 1, scoringPreset: "custom" })}
                          style={{ padding: "5px 6px", fontSize: 11 }}
                        >
                          <option value={1}>1 pt / kill (FFWS)</option>
                          <option value={1.5}>1.5 pt / kill</option>
                          <option value={2}>2 pt / kill (Old Rush)</option>
                        </select>
                      </label>

                      <label style={{ display: "grid", gap: 3, color: "#cbd5e1" }}>
                        Qualify Cutoff Line
                        <select
                          value={cfg.qualifyTop}
                          onChange={(e) => setCfg({ ...cfg, qualifyTop: Number(e.target.value) as FullCfg["qualifyTop"] })}
                          style={{ padding: "5px 6px", fontSize: 11 }}
                        >
                          <option value={0}>OFF</option>
                          <option value={3}>Top 3 Podium</option>
                          <option value={6}>Top 6 Qualified</option>
                          <option value={12}>Top 12 Grand Final</option>
                        </select>
                      </label>

                      <label style={{ display: "grid", gap: 3, color: "#cbd5e1" }}>
                        Stage Pill Badge
                        <input
                          value={cfg.stageBadge}
                          onChange={(e) => setCfg({ ...cfg, stageBadge: e.target.value })}
                          placeholder="e.g. GRAND FINALS"
                          style={{ padding: "5px 7px", fontSize: 11 }}
                        />
                      </label>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => setCfg({ ...cfg, showMatches: !cfg.showMatches })}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 8,
                          border: `1px solid ${cfg.showMatches ? "#39ff14" : "rgba(255,255,255,0.16)"}`,
                          background: cfg.showMatches ? "rgba(57,255,20,0.18)" : "rgba(255,255,255,0.04)",
                          color: cfg.showMatches ? "#39ff14" : "#cbd5e1",
                          fontSize: 10,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        Matches (M) Col: {cfg.showMatches ? "ON" : "OFF"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setCfg({ ...cfg, showMvpStrip: !cfg.showMvpStrip })}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 8,
                          border: `1px solid ${cfg.showMvpStrip ? "#fde047" : "rgba(255,255,255,0.16)"}`,
                          background: cfg.showMvpStrip ? "rgba(250,204,21,0.18)" : "rgba(255,255,255,0.04)",
                          color: cfg.showMvpStrip ? "#fde047" : "#cbd5e1",
                          fontSize: 10,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        MVP / Top Fragger: {cfg.showMvpStrip ? "ON" : "OFF"}
                      </button>
                    </div>

                    {cfg.showMvpStrip && (
                      <input
                        value={cfg.mvpText}
                        onChange={(e) => setCfg({ ...cfg, mvpText: e.target.value })}
                        placeholder="Custom MVP text (blank = auto highest-kill team)"
                        style={{ padding: "5px 8px", fontSize: 11 }}
                      />
                    )}
                  </div>
                )}

                {/* 4 Clickable Banner Theme Cards */}
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde047", display: "flex", alignItems: "center", gap: 5 }}>
                    <Palette size={12} /> Select Banner Theme (4 Styles)
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))", gap: 6 }}>
                    {POINT_THEMES.map((th) => {
                      const active = cfg.theme === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setCfg((prev) => ({ ...prev, theme: th.id }))}
                          style={{
                            padding: 6,
                            borderRadius: 10,
                            border: `2px solid ${active ? "#39ff14" : "rgba(255,255,255,0.12)"}`,
                            background: active ? "rgba(57,255,20,0.09)" : "rgba(255,255,255,0.03)",
                            display: "grid",
                            gap: 4,
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              height: 26,
                              borderRadius: 6,
                              background: th.swatch,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              paddingRight: 5,
                            }}
                          >
                            {active && (
                              <span
                                style={{
                                  width: 15,
                                  height: 15,
                                  borderRadius: 999,
                                  background: "#39ff14",
                                  color: "#041008",
                                  display: "grid",
                                  placeItems: "center",
                                }}
                              >
                                <Check size={10} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 10, fontWeight: 800, color: "#f8fafc" }}>{th.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Banner Text & Column Labels */}
                {showLabels && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 11 }}>
                    <input value={cfg.bannerTitle} onChange={(e) => setCfg({ ...cfg, bannerTitle: e.target.value })} placeholder="Banner Title" />
                    <input value={cfg.bannerSub} onChange={(e) => setCfg({ ...cfg, bannerSub: e.target.value })} placeholder="Banner Subtitle" />
                    <input value={cfg.colNumber} onChange={(e) => setCfg({ ...cfg, colNumber: e.target.value })} placeholder="Rank Label" />
                    <input value={cfg.colName} onChange={(e) => setCfg({ ...cfg, colName: e.target.value })} placeholder="Team Label" />
                    <input value={cfg.colBooyah} onChange={(e) => setCfg({ ...cfg, colBooyah: e.target.value })} placeholder="Booyah Label" />
                    <input value={cfg.colPos} onChange={(e) => setCfg({ ...cfg, colPos: e.target.value })} placeholder="Place Label" />
                    <input value={cfg.colKill} onChange={(e) => setCfg({ ...cfg, colKill: e.target.value })} placeholder="Elims/Kills Label" />
                    <input value={cfg.colTotal} onChange={(e) => setCfg({ ...cfg, colTotal: e.target.value })} placeholder="Total Label" />
                    <input
                      value={cfg.colFooter}
                      onChange={(e) => setCfg({ ...cfg, colFooter: e.target.value })}
                      placeholder="Footer Tagline"
                      style={{ gridColumn: "1 / -1" }}
                    />
                  </div>
                )}

                {/* Editable Rows with Live AUTO-TOTAL */}
                <div style={{ display: "grid", gap: 5, maxHeight: 340, overflowY: "auto", paddingRight: 2 }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: cfg.showMatches
                        ? "26px minmax(82px, 1fr) 36px 36px 42px 42px 54px"
                        : "28px minmax(90px, 1fr) 42px 46px 46px 58px",
                      gap: 4,
                      fontSize: 8.5,
                      fontWeight: 800,
                      color: "#fde047",
                      padding: "0 4px",
                      textTransform: "uppercase",
                    }}
                  >
                    <span>#</span>
                    <span>Team</span>
                    {cfg.showMatches && <span style={{ textAlign: "center" }}>M</span>}
                    <span style={{ textAlign: "center" }}>Boo</span>
                    <span style={{ textAlign: "center" }}>Place</span>
                    <span style={{ textAlign: "center" }}>Kills</span>
                    <span style={{ textAlign: "right" }}>Auto Tot</span>
                  </div>
                  {rows.slice(0, cfg.topCount).map((r) => {
                    const manual = isManualOverride(r);
                    return (
                      <div
                        key={r.slotNo}
                        style={{
                          display: "grid",
                          gridTemplateColumns: cfg.showMatches
                            ? "26px minmax(82px, 1fr) 36px 36px 42px 42px 54px"
                            : "28px minmax(90px, 1fr) 42px 46px 46px 58px",
                          gap: 4,
                          alignItems: "center",
                          padding: "4px 4px",
                          borderRadius: 8,
                          background: "rgba(255,255,255,0.035)",
                          border: `1px solid ${manual ? "rgba(250,204,21,0.38)" : "rgba(255,255,255,0.08)"}`,
                        }}
                      >
                        <span style={{ fontSize: 10.5, fontWeight: 900, color: "#39ff14", textAlign: "center" }}>
                          {String(r.slotNo).padStart(2, "0")}
                        </span>
                        <input
                          value={r.teamName}
                          onChange={(e) => updateRow(r.slotNo, "teamName", e.target.value)}
                          style={{ width: "100%", minWidth: 0, padding: "4px 6px", fontSize: 11 }}
                        />
                        {cfg.showMatches && (
                          <input
                            type="number"
                            min={0}
                            value={r.matches || 0}
                            onChange={(e) => updateRow(r.slotNo, "matches", Math.max(0, Number(e.target.value) || 0))}
                            style={{ width: "100%", padding: "4px 2px", fontSize: 11, textAlign: "center" }}
                          />
                        )}
                        <input
                          type="number"
                          min={0}
                          value={r.booyahs || 0}
                          onChange={(e) => updateRow(r.slotNo, "booyahs", Math.max(0, Number(e.target.value) || 0))}
                          style={{ width: "100%", padding: "4px 2px", fontSize: 11, textAlign: "center" }}
                        />
                        <input
                          type="number"
                          min={0}
                          value={r.posPts}
                          onChange={(e) => updateRow(r.slotNo, "posPts", Math.max(0, Number(e.target.value) || 0))}
                          style={{ width: "100%", padding: "4px 2px", fontSize: 11, textAlign: "center" }}
                        />
                        <input
                          type="number"
                          min={0}
                          value={r.kills}
                          onChange={(e) => updateRow(r.slotNo, "kills", Math.max(0, Number(e.target.value) || 0))}
                          style={{ width: "100%", padding: "4px 2px", fontSize: 11, textAlign: "center" }}
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                          <input
                            type="number"
                            min={0}
                            value={calcTotal(r)}
                            title={manual ? "Manual override (Place/Kills বদলালে আবার auto হবে)" : "Auto = Place + Kills"}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateRow(r.slotNo, "totalOverride", raw === "" ? null : Math.max(0, Number(raw) || 0));
                            }}
                            style={{
                              width: "100%",
                              padding: "4px 3px",
                              fontSize: 11,
                              textAlign: "right",
                              fontWeight: 900,
                              color: manual ? "#fb923c" : "#39ff14",
                            }}
                          />
                          {manual && (
                            <button
                              type="button"
                              title="Reset to Auto (Place + Kills)"
                              onClick={() => resetRowAutoTotal(r.slotNo)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "#fde047",
                                cursor: "pointer",
                                padding: 0,
                                display: "grid",
                                placeItems: "center",
                                flexShrink: 0,
                              }}
                            >
                              <RotateCcw size={10} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 9.5, color: "#94a3b8" }}>
                  <b style={{ color: "#39ff14" }}>Auto Total:</b> Place বা Kills বসালে Total সাথে সাথে auto হিসাব হবে (সবুজ)। চাইলে Total ঘরে সরাসরি edit করে manual override-ও করতে পারবেন (কমলা)।
                </div>

                <button
                  type="button"
                  disabled={saving}
                  className="button-submit"
                  onClick={onSave}
                  style={{ width: "100%", padding: "10px 14px", fontSize: 12.5, fontWeight: 900 }}
                >
                  {saving ? "Saving..." : `Save & Confirm Top ${cfg.topCount} Point Table`}
                </button>
              </div>
            )}

            {/* Live Styled Esports Standings Banner Preview */}
            <div style={{ padding: 12 }}>
              <div
                style={{
                  borderRadius: 16,
                  padding: "16px 12px 14px",
                  background: theme.outerBg,
                  border: `1.5px solid ${theme.outerBorder}`,
                  boxShadow: `0 12px 32px ${theme.accentGlow}`,
                  display: "grid",
                  gap: 11,
                }}
              >
                {/* Banner Title Block */}
                <div style={{ textAlign: "center", display: "grid", gap: 3 }}>
                  <div
                    style={{
                      display: "inline-flex",
                      justifySelf: "center",
                      padding: "2px 12px",
                      borderRadius: 999,
                      background: theme.isLightBackdrop ? "rgba(17,24,39,0.1)" : "rgba(255,255,255,0.12)",
                      fontSize: 9,
                      fontWeight: 900,
                      letterSpacing: "0.14em",
                      color: theme.subColor,
                      textTransform: "uppercase",
                    }}
                  >
                    ◆ {cfg.stageBadge.trim() || `TOP ${cfg.topCount} OFFICIAL`} ◆
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: theme.titleColor,
                      textShadow: theme.isLightBackdrop ? "0 2px 10px rgba(76,29,149,0.18)" : "0 3px 12px rgba(0,0,0,0.45)",
                      lineHeight: 1.08,
                    }}
                  >
                    {theme.id === "cyber_lime" && (cfg.bannerTitle || "").toUpperCase().includes(" ") ? (
                      <>
                        <span>{cfg.bannerTitle.split(" ")[0]} </span>
                        <span style={{ color: theme.titleAccentColor }}>
                          {cfg.bannerTitle.split(" ").slice(1).join(" ")}
                        </span>
                      </>
                    ) : (
                      cfg.bannerTitle
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      letterSpacing: "0.1em",
                      color: theme.subColor,
                      textTransform: "uppercase",
                      opacity: 0.92,
                    }}
                  >
                    {cfg.bannerSub}
                  </div>
                </div>

                {/* Inner Table Frame */}
                <div
                  style={{
                    borderRadius: 12,
                    padding: 8,
                    background: theme.frameBg,
                    border: `1.5px solid ${theme.frameBorder}`,
                    display: "grid",
                    gridTemplateColumns: twoCol
                      ? "repeat(auto-fit, minmax(290px, 1fr))"
                      : "1fr",
                    gap: 10,
                    overflowX: "auto",
                  }}
                >
                  {twoCol ? (
                    <>
                      <StandingsColumn
                        rows={rankedRows.slice(0, 9)}
                        startRank={1}
                        cfg={cfg}
                        theme={theme}
                      />
                      <StandingsColumn
                        rows={rankedRows.slice(9, 18)}
                        startRank={10}
                        cfg={cfg}
                        theme={theme}
                      />
                    </>
                  ) : (
                    <StandingsColumn
                      rows={rankedRows}
                      startRank={1}
                      cfg={cfg}
                      theme={theme}
                    />
                  )}
                </div>

                {/* MVP / Top Fragger Spotlight & Live Stats */}
                {mvpSpotlightLine && (
                  <div
                    style={{
                      padding: "7px 10px",
                      borderRadius: 10,
                      background: theme.isLightBackdrop ? "rgba(17,24,39,0.88)" : "rgba(255,255,255,0.1)",
                      border: `1px solid ${theme.frameBorder}`,
                      color: theme.isLightBackdrop ? "#fde047" : theme.subColor,
                      fontSize: 10.5,
                      fontWeight: 900,
                      textAlign: "center",
                      letterSpacing: "0.04em",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    <Flame size={12} />
                    <span>{mvpSpotlightLine}</span>
                  </div>
                )}

                {/* Mini summary strip */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: 14,
                    fontSize: 9.5,
                    fontWeight: 800,
                    color: theme.footerText,
                    flexWrap: "wrap",
                  }}
                >
                  <span>Teams: {cfg.topCount}</span>
                  <span>•</span>
                  <span>Booyahs: {totalBooyahs}</span>
                  <span>•</span>
                  <span>Total Elims: {totalElims}</span>
                </div>

                {/* Footer */}
                <div
                  style={{
                    textAlign: "center",
                    fontSize: 9.5,
                    fontWeight: 900,
                    letterSpacing: "0.14em",
                    color: theme.footerText,
                    textTransform: "uppercase",
                  }}
                >
                  ◆ {cfg.colFooter || t.title} ◆
                </div>
              </div>

              {/* Match Complete Action inside Viewer for Mod/Owner/Admin */}
              {!editing && !isDone && canManageMatchLifecycle(role) && (
                <button
                  type="button"
                  className="button-submit"
                  style={{
                    marginTop: 10,
                    width: "100%",
                    background: "linear-gradient(135deg,#10b981,#059669)",
                  }}
                  onClick={() =>
                    markMatchCompleted(t, setMsg, {
                      name: user?.name || t.host || "Staff",
                      email: user?.email || "",
                      role,
                    })
                  }
                >
                  {pays.length > 0 && !t.prizesAutoPaid
                    ? `Complete Match & Auto Pay (${pays.length} Teams • ৳${totalPay})`
                    : "Complete Match"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
export type PointThemeId = "classic" | "emerald_gold" | "royal_violet" | "cyber_lime";

export type PointTableTheme = {
  id: PointThemeId;
  name: string;
  tag: string;
  swatch: string;
  outerBg: string;
  outerBorder: string;
  titleColor: string;
  titleAccentColor: string;
  subColor: string;
  frameBg: string;
  frameBorder: string;
  headerBg: string;
  headerText: string;
  rowBg: string;
  rowAltBg: string;
  rowFirstBg: string;
  rowFirstText: string;
  rowBorder: string;
  rowFirstBorder: string;
  rankColor: string;
  rankFirstColor: string;
  teamText: string;
  statText: string;
  booyahText: string;
  totalText: string;
  totalFirstText: string;
  logoBg: string;
  logoText: string;
  footerText: string;
  accentGlow: string;
  isLightBackdrop: boolean;
  // Canvas solid/gradient hex stops
  canvasBgTop: string;
  canvasBgMid: string;
  canvasBgBot: string;
  canvasGlowA: string;
  canvasGlowB: string;
  canvasFrameBg: string;
  canvasFrameStroke: string;
  canvasHeaderA: string;
  canvasHeaderB: string;
  canvasHeaderText: string;
  canvasRowA: string;
  canvasRowB: string;
  canvasRowAltA: string;
  canvasRowAltB: string;
  canvasRowFirstA: string;
  canvasRowFirstB: string;
  canvasRowFirstText: string;
  canvasRowText: string;
  canvasTitleA: string;
  canvasTitleB: string;
  canvasSub: string;
  canvasStat: string;
  canvasTotal: string;
  canvasFooter: string;
};

export const POINT_THEMES: PointTableTheme[] = [
  {
    id: "classic",
    name: "Classic Amber",
    tag: "DEFAULT",
    swatch: "linear-gradient(135deg, #f59e0b, #ea580c 60%, #7c2d12)",
    outerBg: "linear-gradient(150deg, #f59e0b 0%, #ea580c 56%, #9a3412 100%)",
    outerBorder: "rgba(253,224,71,0.45)",
    titleColor: "#ffffff",
    titleAccentColor: "#fef08a",
    subColor: "#fef08a",
    frameBg: "rgba(15,23,42,0.52)",
    frameBorder: "rgba(254,240,138,0.32)",
    headerBg: "linear-gradient(90deg, #111827, #1f2937)",
    headerText: "#fde047",
    rowBg: "linear-gradient(90deg, rgba(17,24,39,0.92), rgba(30,41,59,0.88))",
    rowAltBg: "linear-gradient(90deg, rgba(15,23,42,0.95), rgba(24,33,48,0.92))",
    rowFirstBg: "linear-gradient(90deg, #111827 0%, #78350f 55%, #b45309 100%)",
    rowFirstText: "#ffffff",
    rowBorder: "rgba(255,255,255,0.12)",
    rowFirstBorder: "#facc15",
    rankColor: "#fbbf24",
    rankFirstColor: "#fde047",
    teamText: "#f8fafc",
    statText: "#e2e8f0",
    booyahText: "#facc15",
    totalText: "#fde047",
    totalFirstText: "#fef08a",
    logoBg: "rgba(251,191,36,0.2)",
    logoText: "#fde047",
    footerText: "rgba(255,255,255,0.82)",
    accentGlow: "rgba(250,204,21,0.3)",
    isLightBackdrop: false,
    canvasBgTop: "#f59e0b",
    canvasBgMid: "#ea580c",
    canvasBgBot: "#7c2d12",
    canvasGlowA: "rgba(254,240,138,0.28)",
    canvasGlowB: "rgba(251,146,60,0.25)",
    canvasFrameBg: "rgba(15,23,42,0.42)",
    canvasFrameStroke: "rgba(253,224,71,0.5)",
    canvasHeaderA: "#111827",
    canvasHeaderB: "#1f2937",
    canvasHeaderText: "#fde047",
    canvasRowA: "#111827",
    canvasRowB: "#1e293b",
    canvasRowAltA: "#0f172a",
    canvasRowAltB: "#172033",
    canvasRowFirstA: "#78350f",
    canvasRowFirstB: "#d97706",
    canvasRowFirstText: "#fef08a",
    canvasRowText: "#f8fafc",
    canvasTitleA: "#ffffff",
    canvasTitleB: "#fef08a",
    canvasSub: "#fef08a",
    canvasStat: "#e2e8f0",
    canvasTotal: "#fde047",
    canvasFooter: "#fef3c7",
  },
  {
    id: "emerald_gold",
    name: "Emerald Gold",
    tag: "K.O. STAGE",
    swatch: "linear-gradient(135deg, #064e3b 0%, #052e23 48%, #e5b869 100%)",
    outerBg:
      "radial-gradient(circle at 88% 36%, rgba(16,185,129,0.42), transparent 46%), radial-gradient(circle at 12% 72%, rgba(34,211,238,0.22), transparent 44%), linear-gradient(160deg, #031510 0%, #062b20 50%, #020c0a 100%)",
    outerBorder: "rgba(45,212,191,0.48)",
    titleColor: "#f3d893",
    titleAccentColor: "#e2aa5b",
    subColor: "#f8fafc",
    frameBg: "rgba(3,20,16,0.72)",
    frameBorder: "rgba(45,212,191,0.58)",
    headerBg: "linear-gradient(90deg, #f3dc9a 0%, #e0a65d 100%)",
    headerText: "#18181b",
    rowBg: "linear-gradient(90deg, #f2d999 0%, #dfab68 100%)",
    rowAltBg: "linear-gradient(90deg, #ebd08c 0%, #d89f5b 100%)",
    rowFirstBg: "linear-gradient(90deg, #fef08a 0%, #f5c469 52%, #e0913e 100%)",
    rowFirstText: "#111827",
    rowBorder: "rgba(6,78,59,0.38)",
    rowFirstBorder: "#10b981",
    rankColor: "#14532d",
    rankFirstColor: "#042f2e",
    teamText: "#111827",
    statText: "#1c1917",
    booyahText: "#064e3b",
    totalText: "#09090b",
    totalFirstText: "#09090b",
    logoBg: "rgba(17,24,39,0.12)",
    logoText: "#111827",
    footerText: "rgba(243,216,147,0.86)",
    accentGlow: "rgba(16,185,129,0.35)",
    isLightBackdrop: false,
    canvasBgTop: "#031510",
    canvasBgMid: "#063124",
    canvasBgBot: "#020b09",
    canvasGlowA: "rgba(16,185,129,0.42)",
    canvasGlowB: "rgba(45,212,191,0.28)",
    canvasFrameBg: "rgba(3,20,16,0.72)",
    canvasFrameStroke: "#2dd4bf",
    canvasHeaderA: "#f3dc9a",
    canvasHeaderB: "#e0a65d",
    canvasHeaderText: "#111827",
    canvasRowA: "#f2d999",
    canvasRowB: "#dfab68",
    canvasRowAltA: "#e9cc86",
    canvasRowAltB: "#d69c58",
    canvasRowFirstA: "#fef08a",
    canvasRowFirstB: "#e5a045",
    canvasRowFirstText: "#0f172a",
    canvasRowText: "#111827",
    canvasTitleA: "#f6dfa0",
    canvasTitleB: "#e0a65d",
    canvasSub: "#f8fafc",
    canvasStat: "#1f2937",
    canvasTotal: "#09090b",
    canvasFooter: "#d1fae5",
  },
  {
    id: "royal_violet",
    name: "Royal Violet",
    tag: "LEAGUE 18",
    swatch: "linear-gradient(135deg, #c4b5fd 0%, #6d28d9 52%, #1e1b4b 100%)",
    outerBg:
      "radial-gradient(circle at 18% 12%, rgba(255,255,255,0.88), transparent 44%), radial-gradient(circle at 86% 88%, rgba(139,92,246,0.52), transparent 50%), linear-gradient(155deg, #e0e7ff 0%, #a5b4fc 44%, #8b5cf6 100%)",
    outerBorder: "rgba(109,40,217,0.45)",
    titleColor: "#ffffff",
    titleAccentColor: "#ede9fe",
    subColor: "#ffffff",
    frameBg: "rgba(49,46,129,0.16)",
    frameBorder: "rgba(109,40,217,0.32)",
    headerBg: "linear-gradient(90deg, #7c3aed 0%, #4c1d95 100%)",
    headerText: "#f8fafc",
    rowBg: "linear-gradient(90deg, #1e1b4b 0%, #312e81 100%)",
    rowAltBg: "linear-gradient(90deg, #252162 0%, #3b3592 100%)",
    rowFirstBg: "linear-gradient(90deg, #6d28d9 0%, #a21caf 100%)",
    rowFirstText: "#ffffff",
    rowBorder: "rgba(167,139,250,0.3)",
    rowFirstBorder: "#f0abfc",
    rankColor: "#c4b5fd",
    rankFirstColor: "#fdf4ff",
    teamText: "#f8fafc",
    statText: "#e0e7ff",
    booyahText: "#f0abfc",
    totalText: "#ffffff",
    totalFirstText: "#fef08a",
    logoBg: "rgba(255,255,255,0.16)",
    logoText: "#ffffff",
    footerText: "#ffffff",
    accentGlow: "rgba(124,58,237,0.35)",
    isLightBackdrop: true,
    canvasBgTop: "#e0e7ff",
    canvasBgMid: "#a5b4fc",
    canvasBgBot: "#7c3aed",
    canvasGlowA: "rgba(255,255,255,0.6)",
    canvasGlowB: "rgba(139,92,246,0.4)",
    canvasFrameBg: "rgba(30,27,75,0.14)",
    canvasFrameStroke: "rgba(76,29,149,0.35)",
    canvasHeaderA: "#7c3aed",
    canvasHeaderB: "#4c1d95",
    canvasHeaderText: "#ffffff",
    canvasRowA: "#1e1b4b",
    canvasRowB: "#312e81",
    canvasRowAltA: "#262165",
    canvasRowAltB: "#3b3596",
    canvasRowFirstA: "#6d28d9",
    canvasRowFirstB: "#c026d3",
    canvasRowFirstText: "#ffffff",
    canvasRowText: "#f8fafc",
    canvasTitleA: "#ffffff",
    canvasTitleB: "#f5f3ff",
    canvasSub: "#eef2ff",
    canvasStat: "#e0e7ff",
    canvasTotal: "#fef08a",
    canvasFooter: "#ffffff",
  },
  {
    id: "cyber_lime",
    name: "Cyber Lime",
    tag: "INVITATIONAL",
    swatch: "linear-gradient(135deg, #a3e635 0%, #fb923c 48%, #6d28d9 100%)",
    outerBg:
      "radial-gradient(circle at 10% 10%, rgba(124,58,237,0.22), transparent 40%), radial-gradient(circle at 92% 86%, rgba(132,204,22,0.42), transparent 45%), linear-gradient(148deg, #f8fafc 0%, #dbeafe 42%, #e9d5ff 78%, #ecfccb 100%)",
    outerBorder: "rgba(17,24,39,0.28)",
    titleColor: "#18181b",
    titleAccentColor: "#f97316",
    subColor: "#1e1b4b",
    frameBg: "rgba(255,255,255,0.84)",
    frameBorder: "#18181b",
    headerBg: "linear-gradient(90deg, #84cc16 0%, #bef264 100%)",
    headerText: "#111827",
    rowBg: "linear-gradient(90deg, #11131a 0%, #1d202b 100%)",
    rowAltBg: "linear-gradient(90deg, #161922 0%, #232735 100%)",
    rowFirstBg: "linear-gradient(90deg, #fb923c 0%, #a855f7 56%, #5b21b6 100%)",
    rowFirstText: "#ffffff",
    rowBorder: "rgba(17,24,39,0.18)",
    rowFirstBorder: "#84cc16",
    rankColor: "#111827",
    rankFirstColor: "#111827",
    teamText: "#f8fafc",
    statText: "#e2e8f0",
    booyahText: "#bef264",
    totalText: "#bef264",
    totalFirstText: "#fef08a",
    logoBg: "#ffffff",
    logoText: "#111827",
    footerText: "#18181b",
    accentGlow: "rgba(132,204,22,0.35)",
    isLightBackdrop: true,
    canvasBgTop: "#f8fafc",
    canvasBgMid: "#dbeafe",
    canvasBgBot: "#d9f99d",
    canvasGlowA: "rgba(124,58,237,0.22)",
    canvasGlowB: "rgba(132,204,22,0.36)",
    canvasFrameBg: "rgba(255,255,255,0.92)",
    canvasFrameStroke: "#18181b",
    canvasHeaderA: "#84cc16",
    canvasHeaderB: "#bef264",
    canvasHeaderText: "#111827",
    canvasRowA: "#11131a",
    canvasRowB: "#1e2230",
    canvasRowAltA: "#171a24",
    canvasRowAltB: "#252938",
    canvasRowFirstA: "#f97316",
    canvasRowFirstB: "#6d28d9",
    canvasRowFirstText: "#ffffff",
    canvasRowText: "#f8fafc",
    canvasTitleA: "#111827",
    canvasTitleB: "#f97316",
    canvasSub: "#1e1b4b",
    canvasStat: "#e2e8f0",
    canvasTotal: "#bef264",
    canvasFooter: "#18181b",
  },
];

export function getPointTheme(id?: string): PointTableTheme {
  return POINT_THEMES.find((t) => t.id === id) || POINT_THEMES[0];
}

export type DownloadPointRow = {
  rank: number;
  slotNo: number;
  teamName: string;
  teamLogo?: string;
  matches?: number;
  booyahs: number;
  posPts: number;
  kills: number;
  total: number;
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function loadSafeImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawTableColumn(
  ctx: CanvasRenderingContext2D,
  theme: PointTableTheme,
  rows: DownloadPointRow[],
  logos: Map<number, HTMLImageElement | null>,
  x: number,
  y: number,
  w: number,
  labels: { colNumber: string; colName: string; colBooyah: string; colPos: string; colKill: string; colTotal: string },
  rowH: number,
  gap: number,
  showMatches: boolean,
  qualifyTop: number
) {
  const headerH = 44;
  // Column ratios
  const cRank = Math.round(w * 0.08);
  const cM = showMatches ? Math.round(w * 0.075) : 0;
  const cTeam = Math.round(w * (showMatches ? 0.39 : 0.455));
  const cBoo = Math.round(w * 0.105);
  const cPos = Math.round(w * 0.12);
  const cKill = Math.round(w * 0.11);
  const cTot = w - (cRank + cTeam + cM + cBoo + cPos + cKill);

  const xRank = x;
  const xTeam = xRank + cRank;
  const xBoo = xTeam + cTeam;
  const xM = xBoo + cBoo;
  const xPos = xM + cM;
  const xKill = xPos + cPos;
  const xTot = xKill + cKill;

  // Header strip
  const hg = ctx.createLinearGradient(x, y, x + w, y);
  hg.addColorStop(0, theme.canvasHeaderA);
  hg.addColorStop(1, theme.canvasHeaderB);
  ctx.fillStyle = hg;
  roundRect(ctx, x, y, w, headerH, 9);
  ctx.fill();

  ctx.fillStyle = theme.canvasHeaderText;
  ctx.font = "900 12.5px Inter, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  const hy = y + headerH / 2 + 1;
  ctx.textAlign = "center";
  ctx.fillText(labels.colNumber.slice(0, 3).toUpperCase(), xRank + cRank / 2, hy);
  ctx.textAlign = "left";
  ctx.fillText(labels.colName.slice(0, 12).toUpperCase(), xTeam + 10, hy);
  ctx.textAlign = "center";
  ctx.fillText(labels.colBooyah.slice(0, 6).toUpperCase(), xBoo + cBoo / 2, hy);
  if (showMatches) ctx.fillText("M", xM + cM / 2, hy);
  ctx.fillText(labels.colPos.slice(0, 6).toUpperCase(), xPos + cPos / 2, hy);
  ctx.fillText(labels.colKill.slice(0, 6).toUpperCase(), xKill + cKill / 2, hy);
  ctx.fillText(labels.colTotal.slice(0, 6).toUpperCase(), xTot + cTot / 2, hy);

  rows.forEach((r, idx) => {
    const ry = y + headerH + 10 + idx * (rowH + gap);
    const isFirst = r.rank === 1;
    const isAlt = idx % 2 === 1;

    const rg = ctx.createLinearGradient(x, ry, x + w, ry);
    if (isFirst) {
      rg.addColorStop(0, theme.canvasRowFirstA);
      rg.addColorStop(1, theme.canvasRowFirstB);
    } else if (isAlt) {
      rg.addColorStop(0, theme.canvasRowAltA);
      rg.addColorStop(1, theme.canvasRowAltB);
    } else {
      rg.addColorStop(0, theme.canvasRowA);
      rg.addColorStop(1, theme.canvasRowB);
    }

    ctx.fillStyle = rg;
    roundRect(ctx, x, ry, w, rowH, 8);
    ctx.fill();

    // Cyber Lime gets white left rank chip
    if (theme.id === "cyber_lime") {
      ctx.fillStyle = "#ffffff";
      roundRect(ctx, x, ry, cRank + 44, rowH, 8);
      ctx.fill();
      ctx.fillStyle = isFirst ? "#f97316" : "#111827";
      ctx.font = "900 18px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(r.rank), xRank + cRank / 2, ry + rowH / 2 + 1);
    } else {
      ctx.fillStyle = isFirst ? theme.canvasRowFirstText : theme.canvasRowText;
      ctx.font = "900 18px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(r.rank), xRank + cRank / 2, ry + rowH / 2 + 1);
    }

    // Logo / Initial
    const logoSize = Math.min(30, rowH - 12);
    const lx = xTeam + 6;
    const ly = ry + (rowH - logoSize) / 2;
    const img = logos.get(r.slotNo);
    if (img) {
      ctx.save();
      roundRect(ctx, lx, ly, logoSize, logoSize, 6);
      ctx.clip();
      ctx.drawImage(img, lx, ly, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.fillStyle = theme.id === "cyber_lime" ? "#e2e8f0" : "rgba(255,255,255,0.16)";
      roundRect(ctx, lx, ly, logoSize, logoSize, 6);
      ctx.fill();
      ctx.fillStyle = theme.id === "cyber_lime" || theme.id === "emerald_gold" ? "#111827" : "#f8fafc";
      ctx.font = "900 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((r.teamName || "T").slice(0, 1).toUpperCase(), lx + logoSize / 2, ly + logoSize / 2 + 1);
    }

    // Team name
    const nameX = lx + logoSize + 10;
    const maxNameW = Math.max(40, cTeam - logoSize - 20);
    ctx.fillStyle = isFirst ? theme.canvasRowFirstText : theme.canvasRowText;
    ctx.font = "800 15.5px Inter, system-ui, sans-serif";
    ctx.textAlign = "left";
    let label = r.teamName.toUpperCase();
    while (label.length > 3 && ctx.measureText(label).width > maxNameW) {
      label = label.slice(0, -1);
    }
    if (label !== r.teamName.toUpperCase()) label = label.trimEnd() + "…";
    ctx.fillText(label, nameX, ry + rowH / 2 + 1);

    // Stats
    const textCol = isFirst ? theme.canvasRowFirstText : theme.canvasStat;
    ctx.fillStyle = textCol;
    ctx.font = "700 15.5px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(r.booyahs), xBoo + cBoo / 2, ry + rowH / 2 + 1);
    if (showMatches) ctx.fillText(String(r.matches ?? 0), xM + cM / 2, ry + rowH / 2 + 1);
    ctx.fillText(String(r.posPts), xPos + cPos / 2, ry + rowH / 2 + 1);
    ctx.fillText(String(r.kills), xKill + cKill / 2, ry + rowH / 2 + 1);

    // Total
    ctx.fillStyle = isFirst && theme.id === "emerald_gold" ? "#09090b" : isFirst ? "#fef08a" : theme.canvasTotal;
    ctx.font = "900 19px Inter, system-ui, sans-serif";
    ctx.fillText(String(r.total), xTot + cTot / 2, ry + rowH / 2 + 1);

    // Qualify cutoff line
    if (qualifyTop > 0 && r.rank === qualifyTop && idx < rows.length - 1) {
      const ly2 = ry + rowH + gap / 2;
      ctx.save();
      ctx.strokeStyle = theme.isLightBackdrop ? "#16a34a" : "#39ff14";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(x + 8, ly2);
      ctx.lineTo(x + w - 8, ly2);
      ctx.stroke();
      ctx.restore();
    }
  });
}

export async function downloadPointTablePng(opts: {
  title: string;
  subTitle: string;
  footer?: string;
  tourneyName: string;
  themeId: PointThemeId;
  topCount: 12 | 18;
  showMatches?: boolean;
  qualifyTop?: number;
  mvpLine?: string;
  stageBadge?: string;
  rows: DownloadPointRow[];
  labels: {
    colNumber: string;
    colName: string;
    colBooyah: string;
    colPos: string;
    colKill: string;
    colTotal: string;
  };
}): Promise<void> {
  const theme = getPointTheme(opts.themeId);
  const visible = opts.rows.slice(0, opts.topCount);
  const twoCol = opts.topCount === 18;
  const showMatches = Boolean(opts.showMatches);
  const qualifyTop = Number(opts.qualifyTop) || 0;
  const mvpExtraH = opts.mvpLine ? 56 : 0;

  const W = twoCol ? 1380 : 980;
  const rowH = twoCol ? 48 : 50;
  const gap = 8;
  const maxRowsInCol = twoCol ? 9 : visible.length || 12;
  const headerTop = 212;
  const tableH = 44 + 10 + maxRowsInCol * (rowH + gap) + 26;
  const H = headerTop + tableH + mvpExtraH + 92;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, theme.canvasBgTop);
  bg.addColorStop(0.5, theme.canvasBgMid);
  bg.addColorStop(1, theme.canvasBgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient glows
  const g1 = ctx.createRadialGradient(W * 0.85, H * 0.3, 20, W * 0.85, H * 0.3, W * 0.45);
  g1.addColorStop(0, theme.canvasGlowA);
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.14, H * 0.78, 20, W * 0.14, H * 0.78, W * 0.42);
  g2.addColorStop(0, theme.canvasGlowB);
  g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric accents
  ctx.save();
  ctx.globalAlpha = theme.isLightBackdrop ? 0.18 : 0.08;
  ctx.fillStyle = theme.canvasHeaderA;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.24, 0);
  ctx.lineTo(0, H * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W * 0.72, H);
  ctx.lineTo(W, H * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top Pill Tag
  const pillLabel = `◆  ${(opts.stageBadge || `TOP ${opts.topCount} STANDINGS`).toUpperCase()}  ◆`;
  ctx.fillStyle = theme.isLightBackdrop ? "rgba(17,24,39,0.12)" : "rgba(255,255,255,0.14)";
  roundRect(ctx, W / 2 - 170, 32, 340, 30, 15);
  ctx.fill();
  ctx.fillStyle = theme.canvasSub;
  ctx.font = "800 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillLabel.slice(0, 34), W / 2, 47);

  // Main Title
  const tg = ctx.createLinearGradient(W * 0.2, 74, W * 0.8, 134);
  tg.addColorStop(0, theme.canvasTitleA);
  tg.addColorStop(1, theme.canvasTitleB);
  ctx.fillStyle = tg;
  ctx.font = "900 54px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  if (!theme.isLightBackdrop) {
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 16;
  }
  ctx.fillText((opts.title || "OVERALL STANDINGS").toUpperCase().slice(0, 28), W / 2, 114);
  ctx.shadowBlur = 0;

  // Subtitle
  ctx.fillStyle = theme.canvasSub;
  ctx.font = "800 20px Inter, system-ui, sans-serif";
  ctx.fillText((opts.subTitle || opts.tourneyName || "OFFICIAL BOARD").toUpperCase().slice(0, 48), W / 2, 162);

  // Frame
  const padX = 48;
  const frameX = padX;
  const frameY = headerTop - 16;
  const frameW = W - padX * 2;
  const frameH = tableH + 10;
  ctx.fillStyle = theme.canvasFrameBg;
  ctx.strokeStyle = theme.canvasFrameStroke;
  ctx.lineWidth = 2.5;
  roundRect(ctx, frameX, frameY, frameW, frameH, 16);
  ctx.fill();
  ctx.stroke();

  // Preload logos safely
  const logos = new Map<number, HTMLImageElement | null>();
  await Promise.all(
    visible.map(async (r) => {
      if (r.teamLogo) {
        const img = await loadSafeImage(r.teamLogo);
        logos.set(r.slotNo, img);
      }
    })
  );

  // Draw 1 or 2 columns
  const innerPad = 18;
  if (twoCol) {
    const colGap = 22;
    const colW = (frameW - innerPad * 2 - colGap) / 2;
    drawTableColumn(
      ctx,
      theme,
      visible.slice(0, 9),
      logos,
      frameX + innerPad,
      headerTop + 2,
      colW,
      opts.labels,
      rowH,
      gap,
      showMatches,
      qualifyTop
    );
    drawTableColumn(
      ctx,
      theme,
      visible.slice(9, 18),
      logos,
      frameX + innerPad + colW + colGap,
      headerTop + 2,
      colW,
      opts.labels,
      rowH,
      gap,
      showMatches,
      qualifyTop
    );
  } else {
    drawTableColumn(
      ctx,
      theme,
      visible,
      logos,
      frameX + innerPad,
      headerTop + 2,
      frameW - innerPad * 2,
      opts.labels,
      rowH,
      gap,
      showMatches,
      qualifyTop
    );
  }

  // Optional MVP / Top Fragger Spotlight Bar
  if (opts.mvpLine) {
    const my = frameY + frameH + 14;
    ctx.fillStyle = theme.isLightBackdrop ? "rgba(17,24,39,0.88)" : "rgba(255,255,255,0.12)";
    ctx.strokeStyle = theme.canvasHeaderA;
    ctx.lineWidth = 1.5;
    roundRect(ctx, frameX, my, frameW, 40, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.isLightBackdrop ? "#fde047" : theme.canvasSub;
    ctx.font = "900 14px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.mvpLine.toUpperCase().slice(0, 72), W / 2, my + 20);
  }

  // Footer
  ctx.fillStyle = theme.canvasFooter;
  ctx.font = "800 14px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    (opts.footer || `◆  ${opts.tourneyName || "ESPORTS OFFICIAL STANDINGS"}  ◆`).toUpperCase(),
    W / 2,
    H - 36
  );

  // Trigger download
  const slug = String(opts.tourneyName || "standings")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "standings";
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}_top${opts.topCount}_pt.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

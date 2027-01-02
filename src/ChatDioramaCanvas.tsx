import { useEffect, useRef } from "react";
import type { ChatThemeId } from "./chatThemes";

type Palette = {
  edge1: string;
  edge2: string;
  surfaceTop: string;
  surfaceBot: string;
  track: string;
  particle: string;
  accent: string;
  accent2: string;
  fig1: string;
  fig2: string;
  rise?: boolean;
};

const PALETTES: Record<ChatThemeId, Palette> = {
  none: {
    edge1: "rgba(52,211,153,0.35)",
    edge2: "rgba(16,185,129,0.18)",
    surfaceTop: "rgba(8,22,18,0.8)",
    surfaceBot: "rgba(5,12,10,0.92)",
    track: "rgba(110,231,183,0.22)",
    particle: "#a7f3d0",
    accent: "#34d399",
    accent2: "#06b6d4",
    fig1: "#e2e8f0",
    fig2: "#6ee7b7",
  },
  frost_chibi: {
    edge1: "rgba(224,242,254,0.94)",
    edge2: "rgba(56,189,248,0.58)",
    surfaceTop: "rgba(186,230,253,0.26)",
    surfaceBot: "rgba(10,44,72,0.88)",
    track: "rgba(240,249,255,0.48)",
    particle: "#f0f9ff",
    accent: "#7dd3fc",
    accent2: "#fef08a",
    fig1: "#f43f5e",
    fig2: "#38bdf8",
  },
  el_ice: {
    edge1: "rgba(240,249,255,0.96)",
    edge2: "rgba(96,165,250,0.62)",
    surfaceTop: "rgba(219,234,254,0.3)",
    surfaceBot: "rgba(12,38,80,0.9)",
    track: "rgba(255,255,255,0.54)",
    particle: "#ffffff",
    accent: "#bae6fd",
    accent2: "#60a5fa",
    fig1: "#2563eb",
    fig2: "#fb923c",
  },
  ff_kelly: {
    edge1: "rgba(250,204,21,0.9)",
    edge2: "rgba(20,184,166,0.52)",
    surfaceTop: "rgba(250,204,21,0.16)",
    surfaceBot: "rgba(16,24,14,0.9)",
    track: "rgba(250,204,21,0.44)",
    particle: "#fef08a",
    accent: "#facc15",
    accent2: "#2dd4bf",
    fig1: "#facc15",
    fig2: "#14b8a6",
  },
  ff_alok: {
    edge1: "rgba(34,211,238,0.88)",
    edge2: "rgba(16,185,129,0.55)",
    surfaceTop: "rgba(34,211,238,0.18)",
    surfaceBot: "rgba(4,26,30,0.92)",
    track: "rgba(52,211,153,0.4)",
    particle: "#a5f3fc",
    accent: "#22d3ee",
    accent2: "#34d399",
    fig1: "#f8fafc",
    fig2: "#34d399",
  },
  ff_chrono: {
    edge1: "rgba(129,140,248,0.9)",
    edge2: "rgba(56,189,248,0.58)",
    surfaceTop: "rgba(99,102,241,0.22)",
    surfaceBot: "rgba(10,16,46,0.92)",
    track: "rgba(125,211,252,0.36)",
    particle: "#c7d2fe",
    accent: "#38bdf8",
    accent2: "#818cf8",
    fig1: "#f1f5f9",
    fig2: "#38bdf8",
  },
  ff_wukong: {
    edge1: "rgba(74,222,128,0.84)",
    edge2: "rgba(22,101,52,0.72)",
    surfaceTop: "rgba(132,204,22,0.18)",
    surfaceBot: "rgba(8,26,14,0.92)",
    track: "rgba(163,230,53,0.34)",
    particle: "#bbf7d0",
    accent: "#4ade80",
    accent2: "#facc15",
    fig1: "#dc2626",
    fig2: "#4ade80",
  },
  ff_hayato: {
    edge1: "rgba(244,63,94,0.9)",
    edge2: "rgba(159,18,57,0.7)",
    surfaceTop: "rgba(251,113,133,0.18)",
    surfaceBot: "rgba(32,8,14,0.92)",
    track: "rgba(253,186,116,0.34)",
    particle: "#fed7aa",
    accent: "#f43f5e",
    accent2: "#fb923c",
    fig1: "#1e293b",
    fig2: "#e11d48",
    rise: true,
  },
  el_fire: {
    edge1: "rgba(251,146,60,0.94)",
    edge2: "rgba(220,38,38,0.68)",
    surfaceTop: "rgba(249,115,22,0.22)",
    surfaceBot: "rgba(42,10,4,0.92)",
    track: "rgba(253,224,71,0.38)",
    particle: "#fde68a",
    accent: "#f97316",
    accent2: "#fde047",
    fig1: "#fb923c",
    fig2: "#ef4444",
    rise: true,
  },
  el_water: {
    edge1: "rgba(103,232,249,0.9)",
    edge2: "rgba(2,132,199,0.65)",
    surfaceTop: "rgba(6,182,212,0.3)",
    surfaceBot: "rgba(4,34,62,0.9)",
    track: "rgba(207,250,254,0.45)",
    particle: "#cffafe",
    accent: "#22d3ee",
    accent2: "#facc15",
    fig1: "#fb7185",
    fig2: "#facc15",
    rise: true,
  },
  el_thunder: {
    edge1: "rgba(253,224,71,0.9)",
    edge2: "rgba(147,51,234,0.68)",
    surfaceTop: "rgba(168,85,247,0.22)",
    surfaceBot: "rgba(22,10,44,0.92)",
    track: "rgba(254,240,138,0.4)",
    particle: "#fef9c3",
    accent: "#fde047",
    accent2: "#a855f7",
    fig1: "#fde047",
    fig2: "#d8b4fe",
  },
  el_sakura: {
    edge1: "rgba(251,207,232,0.9)",
    edge2: "rgba(244,114,182,0.58)",
    surfaceTop: "rgba(244,114,182,0.22)",
    surfaceBot: "rgba(52,14,36,0.9)",
    track: "rgba(252,231,243,0.42)",
    particle: "#fce7f3",
    accent: "#f472b6",
    accent2: "#fda4af",
    fig1: "#fdf2f8",
    fig2: "#fb7185",
  },
  el_galaxy: {
    edge1: "rgba(216,180,254,0.88)",
    edge2: "rgba(76,29,149,0.7)",
    surfaceTop: "rgba(139,92,246,0.22)",
    surfaceBot: "rgba(10,8,32,0.94)",
    track: "rgba(186,230,253,0.3)",
    particle: "#f3e8ff",
    accent: "#c084fc",
    accent2: "#38bdf8",
    fig1: "#f8fafc",
    fig2: "#38bdf8",
  },
  el_emerald: {
    edge1: "rgba(57,255,20,0.8)",
    edge2: "rgba(6,95,70,0.7)",
    surfaceTop: "rgba(16,185,129,0.2)",
    surfaceBot: "rgba(4,24,16,0.92)",
    track: "rgba(74,222,128,0.36)",
    particle: "#bbf7d0",
    accent: "#39ff14",
    accent2: "#10b981",
    fig1: "#86efac",
    fig2: "#39ff14",
    rise: true,
  },
  el_phoenix: {
    edge1: "rgba(253,224,71,0.92)",
    edge2: "rgba(180,83,9,0.7)",
    surfaceTop: "rgba(251,191,36,0.24)",
    surfaceBot: "rgba(40,18,4,0.92)",
    track: "rgba(254,243,199,0.4)",
    particle: "#fef3c7",
    accent: "#fbbf24",
    accent2: "#f97316",
    fig1: "#fde047",
    fig2: "#fb923c",
    rise: true,
  },
  el_cyber: {
    edge1: "rgba(232,121,249,0.88)",
    edge2: "rgba(34,211,238,0.62)",
    surfaceTop: "rgba(168,85,247,0.2)",
    surfaceBot: "rgba(8,10,30,0.94)",
    track: "rgba(34,211,238,0.44)",
    particle: "#fae8ff",
    accent: "#22d3ee",
    accent2: "#e879f9",
    fig1: "#f0abfc",
    fig2: "#22d3ee",
  },
  el_spirit: {
    edge1: "rgba(94,234,212,0.86)",
    edge2: "rgba(124,58,237,0.6)",
    surfaceTop: "rgba(94,234,212,0.18)",
    surfaceBot: "rgba(12,14,34,0.92)",
    track: "rgba(204,251,241,0.34)",
    particle: "#fde68a",
    accent: "#5eead4",
    accent2: "#a78bfa",
    fig1: "#f0fdfa",
    fig2: "#fde047",
    rise: true,
  },
};

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Computes how many actors are visible right now in a smooth wave:
 * - Solo hero (1) -> Small squad (4-5) -> Full lively scene (8-10) -> smoothly back to solo!
 */
function getCrowdVisibility(t: number, slot: number, compact: boolean): number {
  if (compact) {
    // In picker card previews show a rich 5-6 actor snapshot immediately
    return slot < 6 ? 1 : 0;
  }
  const cycle = (t % 24) / 24;
  // Target count curves smoothly: 1 -> 5 -> 10 -> 4 -> 1
  let target = 1;
  if (cycle < 0.2) target = 1;
  else if (cycle < 0.4) target = 1 + ((cycle - 0.2) / 0.2) * 4;
  else if (cycle < 0.55) target = 5 + ((cycle - 0.4) / 0.15) * 5;
  else if (cycle < 0.78) target = 10;
  else if (cycle < 0.92) target = 10 - ((cycle - 0.78) / 0.14) * 6;
  else target = 4 - ((cycle - 0.92) / 0.08) * 3;
  return clamp01(target - slot + 0.45);
}

/**
 * Draws curved organic elemental edges creeping inward from all 4 sides.
 */
function drawOrganicCreepEdges(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  creep: number,
  p: Palette,
  t: number,
  themeId: ChatThemeId
) {
  if (creep <= 0.01) return;
  const reachX = Math.min(w * 0.56, w * 0.6 * creep);
  const reachY = Math.min(h * 0.6, h * 0.62 * creep);

  ctx.save();
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, p.surfaceTop);
  baseGrad.addColorStop(1, p.surfaceBot);
  ctx.globalAlpha = Math.min(1, creep * 1.15);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const drawSide = (isRight: boolean) => {
    ctx.beginPath();
    if (isRight) {
      ctx.moveTo(w, 0);
      for (let i = 0; i <= 6; i++) {
        const y = (h / 6) * i;
        const wave = Math.sin(t * 0.9 + i * 1.7) * 3 + (i % 2 === 0 ? 6 : -3);
        const cx = w - Math.max(4, reachX * (0.4 + 0.15 * Math.sin(i * 1.3)) + wave * creep);
        if (i === 0) ctx.lineTo(cx, y);
        else ctx.quadraticCurveTo(cx - 7 * creep, (h / 6) * (i - 0.5), cx, y);
      }
      ctx.lineTo(w, h);
    } else {
      ctx.moveTo(0, 0);
      for (let i = 0; i <= 6; i++) {
        const y = (h / 6) * i;
        const wave = Math.cos(t * 0.9 + i * 1.6) * 3 + (i % 2 === 0 ? 6 : -3);
        const cx = Math.max(4, reachX * (0.4 + 0.15 * Math.cos(i * 1.2)) + wave * creep);
        if (i === 0) ctx.lineTo(cx, y);
        else ctx.quadraticCurveTo(cx + 7 * creep, (h / 6) * (i - 0.5), cx, y);
      }
      ctx.lineTo(0, h);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(isRight ? w : 0, 0, isRight ? w - reachX : reachX, 0);
    g.addColorStop(0, p.edge1);
    g.addColorStop(0.55, p.edge2);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = Math.min(0.84, creep * 0.88);
    ctx.fillStyle = g;
    ctx.fill();
  };
  drawSide(false);
  drawSide(true);

  const topG = ctx.createLinearGradient(0, 0, 0, Math.max(10, reachY * 0.5));
  topG.addColorStop(0, p.edge1);
  topG.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = Math.min(0.56, creep * 0.58);
  ctx.fillStyle = topG;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.quadraticCurveTo(w * 0.72, reachY * 0.52, w * 0.5, reachY * 0.24);
  ctx.quadraticCurveTo(w * 0.25, reachY * 0.58, 0, reachY * 0.26);
  ctx.closePath();
  ctx.fill();

  // Ice fern cracks only on ice/chrono themes
  if (themeId === "frost_chibi" || themeId === "el_ice" || themeId === "ff_chrono") {
    ctx.strokeStyle = p.edge1;
    ctx.lineWidth = 0.9;
    ctx.globalAlpha = Math.min(0.66, creep * 0.68);
    const drawFern = (ox: number, oy: number, dir: number) => {
      for (let b = 0; b < 3; b++) {
        const len = (9 + b * 5) * creep;
        const ang = (b - 1) * 0.42;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(ang) * len * dir, oy + Math.sin(ang) * len);
        ctx.stroke();
      }
    };
    drawFern(0, h * 0.2, 1);
    drawFern(0, h * 0.82, 1);
    drawFern(w, h * 0.22, -1);
    drawFern(w, h * 0.8, -1);
  }
  ctx.restore();
}

/**
 * Compact, cute, short chibi-proportion mini person (~11px tall at scale 1).
 */
function drawShortPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  coat: string,
  trim: string,
  pose: "skate" | "sit" | "dive" | "dance" | "run" | "samurai" | "stroll" | "staff" | "cheer",
  t: number,
  facing: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  // Soft shadow
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 4.4, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pose === "dive") ctx.rotate(Math.sin(t * 3) * 0.4 - 0.6);
  else if (pose === "skate" || pose === "run") ctx.rotate(0.14);

  // Short stubby legs
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  if (pose === "sit") {
    ctx.beginPath();
    ctx.moveTo(-0.5, -2.5);
    ctx.lineTo(3.8, -1.2);
    ctx.lineTo(5, 1);
    ctx.stroke();
  } else if (pose === "skate") {
    const st = Math.sin(t * 5.2) * 2.6;
    ctx.beginPath();
    ctx.moveTo(-1, -3);
    ctx.lineTo(-1.8 - st * 0.5, 0.5);
    ctx.moveTo(1, -3);
    ctx.lineTo(1.8 + st, 0.2);
    ctx.stroke();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.4 - st * 0.5, 0.9);
    ctx.lineTo(0 - st * 0.5, 0.9);
    ctx.moveTo(0.2 + st, 0.6);
    ctx.lineTo(3.4 + st, 0.6);
    ctx.stroke();
  } else if (pose === "run") {
    const st = Math.sin(t * 11) * 3.4;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(st, 0.8);
    ctx.moveTo(0, -3);
    ctx.lineTo(-st, 0.8);
    ctx.stroke();
  } else {
    const sw = pose === "stroll" ? Math.sin(t * 4) * 1.4 : 0;
    ctx.beginPath();
    ctx.moveTo(-1.4, -3);
    ctx.lineTo(-1.8 + sw, 0.7);
    ctx.moveTo(1.4, -3);
    ctx.lineTo(1.8 - sw, 0.7);
    ctx.stroke();
  }

  // Short plump coat/torso
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.roundRect(-2.8, -7.2, 5.6, 4.7, 2);
  ctx.fill();

  // Flowing scarf / headband / ribbon
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-1.2, -7.2);
  ctx.quadraticCurveTo(-4.8, -7.5 + Math.sin(t * 7) * 1.5, -7, -6.2 + Math.cos(t * 7) * 1.2);
  ctx.stroke();

  // Special weapons / props per pose
  if (pose === "samurai") {
    const swing = Math.sin(t * 5.2);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -5.5);
    ctx.lineTo(8.5, -9.5 + swing * 4.5);
    ctx.stroke();
    // Katana flame slash arc
    if (swing > 0.35) {
      ctx.strokeStyle = "rgba(251,146,60,0.78)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(4, -5, 7, -1.1, 0.5);
      ctx.stroke();
    }
  } else if (pose === "staff") {
    ctx.save();
    ctx.translate(2, -5.2);
    ctx.rotate(Math.sin(t * 7) * 0.9);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.restore();
  } else if (pose === "dance" || pose === "cheer") {
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -5.5);
    ctx.lineTo(4.2, -9.5 + Math.sin(t * 10) * 1.8);
    ctx.moveTo(-2, -5.5);
    ctx.lineTo(-4.2, -9.5 + Math.cos(t * 10) * 1.8);
    ctx.stroke();
  }

  // Cute round head (~40% of total height for adorable short chibi look!)
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, -9.6, 2.9, 0, Math.PI * 2);
  ctx.fill();

  // Hair / cap / beanie
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(0, -10.5, 3, Math.PI, 0);
  ctx.fill();

  ctx.restore();
}

function drawPenguin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  slide: boolean,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (slide) ctx.rotate(1.1);
  else ctx.rotate(Math.sin(t * 6) * 0.14);

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.ellipse(0, -4, 2.8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(0.6, -3.5, 1.7, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Orange beak
  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.moveTo(2, -6.5);
  ctx.lineTo(4.2, -5.8);
  ctx.lineTo(2, -5.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowman(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0.8, 4.5, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f0f9ff";
  ctx.beginPath();
  ctx.arc(0, -3.2, 3.8, 0, Math.PI * 2);
  ctx.arc(0, -8.2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Red scarf + carrot nose
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-2.6, -6.5, 5.2, 1.3);
  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.moveTo(1.5, -8.4);
  ctx.lineTo(4.6, -8);
  ctx.lineTo(1.5, -7.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIgloo(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#e0f2fe";
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Warm amber glowing doorway
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIceFishing(
  ctx: CanvasRenderingContext2D,
  holeX: number,
  groundY: number,
  scale: number,
  t: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // Dark ice hole
  ctx.fillStyle = "#082032";
  ctx.strokeStyle = "rgba(224,242,254,0.85)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(holeX, groundY + 0.8, 6.5 * scale, 2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const fx = holeX - 10 * scale;
  drawShortPerson(ctx, fx, groundY + 0.5, scale, "#2563eb", "#fb923c", "sit", t, 1, 1);

  const tug = Math.max(0, Math.sin(t * 2.2));
  const rx = holeX - 0.5;
  const ry = groundY - (9 - tug * 2) * scale;
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + 3 * scale, groundY - 5 * scale);
  ctx.lineTo(rx, ry);
  ctx.stroke();
  ctx.strokeStyle = "rgba(241,245,249,0.75)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(holeX, groundY + 0.8);
  ctx.stroke();

  // Leaping tiny silver fish
  const cyc = (t * 0.45) % 1;
  if (cyc > 0.62 && cyc < 0.92) {
    const prog = (cyc - 0.62) / 0.3;
    const x = holeX + Math.sin(prog * Math.PI) * 2.5;
    const y = groundY - Math.sin(prog * Math.PI) * 11 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((prog - 0.5) * 1.4);
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.ellipse(0, 0, 3 * scale, 1.3 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBushActor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  peek: boolean,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + Math.sin(t * 7) * 0.5);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.arc(-4, -3, 3.8, 0, Math.PI * 2);
  ctx.arc(0, -5, 4.4, 0, Math.PI * 2);
  ctx.arc(4, -3, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.arc(-1, -5.8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (peek) {
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(-1.6, -3.5, 0.9, 0, Math.PI * 2);
    ctx.arc(1.6, -3.5, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTinyFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  dir: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.8, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-3.4, 0);
  ctx.lineTo(-6, -2);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCyberLightCycle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  trail: string,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // Glowing neon ribbon trail behind bike
  const g = ctx.createLinearGradient(x - 42 * scale, y, x, y);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, trail);
  ctx.strokeStyle = g;
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(x - 42 * scale, y - 3 * scale);
  ctx.lineTo(x - 6 * scale, y - 3 * scale);
  ctx.stroke();

  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-8, -6.5, 16, 4, 2);
  ctx.fill();
  ctx.fillStyle = "#090d16";
  ctx.beginPath();
  ctx.arc(-6, -1.5, 2.4, 0, Math.PI * 2);
  ctx.arc(6, -1.5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-6, -1.5, 2.4, 0, Math.PI * 2);
  ctx.arc(6, -1.5, 2.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawThemeWorld(
  ctx: CanvasRenderingContext2D,
  themeId: ChatThemeId,
  w: number,
  h: number,
  groundY: number,
  t: number,
  compact: boolean,
  p: Palette
) {
  const sc = compact ? 0.72 : 0.94;
  const vis = (slot: number) => getCrowdVisibility(t, slot, compact);

  // Subtle horizon line on ground themes
  if (themeId !== "el_galaxy" && themeId !== "el_water" && themeId !== "el_spirit") {
    ctx.save();
    ctx.fillStyle = p.track;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, groundY - 0.5, w, h - groundY + 1);
    ctx.restore();
  }

  switch (themeId) {
    // 1. FROST ARCADE (Ice ONLY — NO CAR! Skaters, Fisher, Snowman, Penguins, Sled, Jumper)
    case "frost_chibi": {
      // Slot 0: Hero Figure Skater (solo star!)
      const sx = w * 0.46 + Math.sin(t * 0.9) * Math.min(w * 0.28, 66);
      drawShortPerson(ctx, sx, groundY, sc, "#f43f5e", "#fef08a", "skate", t, Math.cos(t * 0.9) >= 0 ? 1 : -1, vis(0));
      // Slot 1: Ice Fisher with leaping fish
      if (w > 95) drawIceFishing(ctx, w * 0.8, groundY, sc * 0.92, t, vis(1));
      // Slot 2: Cute Snowman
      drawSnowman(ctx, w * 0.14, groundY, sc * 0.95, vis(2));
      // Slot 3: Sliding Penguin
      const px = ((t * 24) % (w + 30)) - 15;
      drawPenguin(ctx, px, groundY - 0.5, sc * 0.9, t, true, vis(3));
      // Slot 4: Second Skater (blue coat)
      const s2x = w * 0.34 + Math.cos(t * 1.1) * Math.min(w * 0.22, 52);
      drawShortPerson(ctx, s2x, groundY, sc * 0.9, "#38bdf8", "#f8fafc", "skate", t + 1.5, -Math.sin(t * 1.1) >= 0 ? 1 : -1, vis(4));
      // Slot 5: Waddling Penguin
      drawPenguin(ctx, w * 0.26 + Math.sin(t * 0.8) * 14, groundY, sc * 0.85, t, false, vis(5));
      // Slot 6: Snowball Jumper/Diver with splash!
      const dc = (t * 0.55) % 1;
      const dx = w * 0.58;
      drawShortPerson(ctx, dx, groundY - Math.max(0, Math.sin(dc * Math.PI)) * 11, sc * 0.86, "#a855f7", "#e0f2fe", dc > 0.25 && dc < 0.78 ? "dive" : "skate", t, 1, vis(6));
      // Slot 7: Third Skater (emerald)
      drawShortPerson(ctx, ((t * 19 + w * 0.7) % (w + 24)) - 12, groundY, sc * 0.84, "#10b981", "#fef08a", "skate", t + 3, 1, vis(7));
      // Slot 8: Tiny baby Penguin trailing
      drawPenguin(ctx, ((t * 24 - 14 + w + 30) % (w + 30)) - 15, groundY, sc * 0.65, t + 1, true, vis(8));
      // Slot 9: Cheerful skater waving
      drawShortPerson(ctx, w * 0.92, groundY, sc * 0.82, "#fb923c", "#f0f9ff", "cheer", t, -1, vis(9));
      break;
    }

    // 2. GLACIER CRYSTAL (Pure Arctic — Igloo, Aurora, Penguins, Skaters, Fisher — NO CAR!)
    case "el_ice": {
      // Aurora shimmer ribbon
      ctx.save();
      ctx.globalAlpha = 0.24;
      const ag = ctx.createLinearGradient(0, 0, w, 0);
      ag.addColorStop(0, "transparent");
      ag.addColorStop(0.35, "#38bdf8");
      ag.addColorStop(0.7, "#67e8f9");
      ag.addColorStop(1, "transparent");
      ctx.strokeStyle = ag;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 9 + Math.sin(t) * 2);
      ctx.quadraticCurveTo(w * 0.5, 4 + Math.cos(t * 1.1) * 3, w, 10 + Math.sin(t + 1) * 2);
      ctx.stroke();
      ctx.restore();

      drawShortPerson(ctx, w * 0.48 + Math.sin(t * 0.95) * Math.min(w * 0.26, 62), groundY, sc, "#2563eb", "#e0f2fe", "skate", t, Math.cos(t * 0.95) >= 0 ? 1 : -1, vis(0));
      drawIgloo(ctx, w * 0.14, groundY, sc * 1.05, vis(1));
      if (w > 95) drawIceFishing(ctx, w * 0.82, groundY, sc * 0.9, t, vis(2));
      drawPenguin(ctx, ((t * 20) % (w + 26)) - 13, groundY, sc * 0.88, t, true, vis(3));
      drawPenguin(ctx, w * 0.28 + Math.sin(t * 1.2) * 10, groundY, sc * 0.8, t + 1, false, vis(4));
      drawSnowman(ctx, w * 0.64, groundY, sc * 0.88, vis(5));
      drawShortPerson(ctx, w * 0.36 + Math.cos(t) * 28, groundY, sc * 0.86, "#fb923c", "#f0f9ff", "skate", t + 2, 1, vis(6));
      drawPenguin(ctx, w * 0.52 + Math.sin(t * 1.6) * 18, groundY, sc * 0.72, t + 2, false, vis(7));
      drawShortPerson(ctx, w * 0.91, groundY, sc * 0.82, "#38bdf8", "#fef08a", "cheer", t, -1, vis(8));
      break;
    }

    // 3. KELLY DASH (Golden Track Sprinting — Runners, Hurdles, Speed Trails)
    case "ff_kelly": {
      // Track dashes flying past
      ctx.save();
      ctx.strokeStyle = "rgba(250,204,21,0.5)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const lx = w - (((t * 95 + i * (w / 5)) % (w + 30)));
        ctx.beginPath();
        ctx.moveTo(lx, 8 + (i % 3) * 8);
        ctx.lineTo(lx + 16, 8 + (i % 3) * 8);
        ctx.stroke();
      }
      ctx.restore();

      const drawHurdle = (hx: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx - 2.5, groundY);
        ctx.lineTo(hx - 2.5, groundY - 6);
        ctx.lineTo(hx + 2.5, groundY - 6);
        ctx.lineTo(hx + 2.5, groundY);
        ctx.stroke();
        ctx.fillStyle = "#facc15";
        ctx.fillRect(hx - 3, groundY - 6.6, 6, 1.8);
        ctx.restore();
      };

      // Slot 0: Hero Kelly sprinting fast with golden afterimage
      const kx = ((t * 58) % (w + 36)) - 18;
      drawShortPerson(ctx, kx - 9, groundY, sc * 0.9, "#fde047", "#2dd4bf", "run", t - 0.1, 1, vis(0) * 0.35);
      drawShortPerson(ctx, kx, groundY - Math.abs(Math.sin(t * 10)) * 2.5, sc, "#facc15", "#0f172a", "run", t, 1, vis(0));
      drawHurdle(w * 0.56, vis(1));
      drawShortPerson(ctx, ((t * 48 + w * 0.35) % (w + 36)) - 18, groundY, sc * 0.92, "#2dd4bf", "#fef08a", "run", t + 1, 1, vis(2));
      drawShortPerson(ctx, ((t * 64 + w * 0.65) % (w + 36)) - 18, groundY, sc * 0.88, "#facc15", "#f8fafc", "run", t + 2, 1, vis(3));
      drawHurdle(w * 0.25, vis(4));
      drawShortPerson(ctx, w * 0.88, groundY, sc * 0.84, "#f8fafc", "#facc15", "cheer", t, -1, vis(5));
      drawShortPerson(ctx, ((t * 52 + w * 0.15) % (w + 36)) - 18, groundY, sc * 0.85, "#fb923c", "#fef08a", "run", t + 3, 1, vis(6));
      drawShortPerson(ctx, ((t * 44 + w * 0.8) % (w + 36)) - 18, groundY, sc * 0.82, "#38bdf8", "#facc15", "run", t + 4, 1, vis(7));
      drawShortPerson(ctx, w * 0.08, groundY, sc * 0.82, "#fde047", "#2dd4bf", "cheer", t + 1, 1, vis(8));
      break;
    }

    // 4. ALOK DROP (DJ Turntable Booth, Bouncing Equalizer Bars, Dancing Crowd!)
    case "ff_alok": {
      // Live pulsing equalizer bars along the back wall
      ctx.save();
      const bars = Math.floor(w / 10);
      for (let i = 0; i < bars; i++) {
        const bh = 4 + Math.abs(Math.sin(t * 5 + i * 0.7)) * (compact ? 11 : 17);
        ctx.fillStyle = i % 2 === 0 ? "rgba(34,211,238,0.28)" : "rgba(52,211,153,0.26)";
        ctx.fillRect(i * 10 + 1, groundY - bh, 6, bh);
      }
      ctx.restore();

      // DJ Booth center
      const bx = w * 0.5;
      if (vis(0) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(0);
        drawShortPerson(ctx, bx, groundY - 3, sc * 0.96, "#f8fafc", "#22d3ee", "dance", t, 1, 1);
        ctx.fillStyle = "#082f49";
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 11, groundY - 6, 22, 6.5);
        ctx.strokeRect(bx - 11, groundY - 6, 22, 6.5);
        ctx.restore();
      }
      // Dancing crowd fanning outward around Alok!
      const spots = [0.36, 0.64, 0.25, 0.75, 0.16, 0.84, 0.09, 0.91, 0.42];
      spots.forEach((frac, i) => {
        const bounce = Math.abs(Math.sin(t * 6.5 + i)) * 3;
        drawShortPerson(
          ctx,
          w * frac,
          groundY - bounce,
          sc * (0.82 + (i % 2) * 0.08),
          i % 2 === 0 ? "#22d3ee" : "#34d399",
          i % 3 === 0 ? "#facc15" : "#f8fafc",
          "dance",
          t + i,
          frac < 0.5 ? 1 : -1,
          vis(i + 1)
        );
      });
      break;
    }

    // 5. CHRONO SHIELD (Hex Time-Turner Dome, Scanning Drones, Hover Operatives)
    case "ff_chrono": {
      const cx = w * 0.5;
      if (vis(0) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(0);
        ctx.strokeStyle = "#38bdf8";
        ctx.fillStyle = "rgba(56,189,248,0.16)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, groundY, compact ? 15 : 22, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        drawShortPerson(ctx, cx, groundY, sc, "#f1f5f9", "#38bdf8", "cheer", t, 1, 1);
        ctx.restore();
      }
      // Scanning hovering drones
      const drawDrone = (dx: number, dy: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        // Scan light cone
        ctx.fillStyle = "rgba(56,189,248,0.18)";
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx - 8, groundY);
        ctx.lineTo(dx + 8, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.roundRect(dx - 5, dy - 2, 10, 4, 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(dx, dy + 0.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawDrone(w * 0.25 + Math.sin(t) * 16, 11 + Math.cos(t * 2) * 2, vis(1));
      drawDrone(w * 0.76 + Math.cos(t * 1.1) * 16, 10 + Math.sin(t * 2) * 2, vis(2));
      drawCyberLightCycle(ctx, ((t * 48) % (w + 60)) - 30, groundY - 2, sc * 0.85, "#e0f2fe", "#38bdf8", vis(3));
      [0.2, 0.34, 0.66, 0.8, 0.1, 0.9].forEach((f, i) => {
        drawShortPerson(ctx, w * f, groundY, sc * 0.84, i % 2 ? "#818cf8" : "#cbd5e1", "#38bdf8", "run", t + i, f < 0.5 ? 1 : -1, vis(i + 4));
      });
      break;
    }

    // 6. WUKONG BUSH (Bamboo Stalks, Sneaking Bushes with Eyes, Golden Bo Staff Spinning!)
    case "ff_wukong": {
      ctx.save();
      ctx.fillStyle = "rgba(22,101,52,0.55)";
      [0.08, 0.22, 0.72, 0.88].forEach((f) => ctx.fillRect(w * f, 0, 3, h));
      ctx.restore();

      // Slot 0: Hero Wukong spinning golden bo staff
      drawShortPerson(ctx, w * 0.48 + Math.sin(t * 0.8) * 24, groundY, sc * 1.02, "#dc2626", "#facc15", "staff", t, Math.cos(t * 0.8) >= 0 ? 1 : -1, vis(0));
      // Sneaking bushes darting around!
      drawBushActor(ctx, ((t * 22) % (w + 30)) - 15, groundY, sc, t, true, vis(1));
      drawBushActor(ctx, w * 0.24 + Math.sin(t * 1.1) * 14, groundY, sc * 0.9, t + 1, Math.sin(t * 2) > 0, vis(2));
      drawBushActor(ctx, w * 0.76 + Math.cos(t * 0.9) * 14, groundY, sc * 0.95, t + 2, true, vis(3));
      // Clone Wukongs leaping
      drawShortPerson(ctx, w * 0.34, groundY - Math.abs(Math.sin(t * 3)) * 6, sc * 0.86, "#b91c1c", "#fde047", "staff", t + 1, 1, vis(4));
      drawShortPerson(ctx, w * 0.68, groundY - Math.abs(Math.cos(t * 3.2)) * 6, sc * 0.86, "#15803d", "#facc15", "staff", t + 2, -1, vis(5));
      drawBushActor(ctx, w * 0.12, groundY, sc * 0.82, t + 3, false, vis(6));
      drawBushActor(ctx, w * 0.89, groundY, sc * 0.84, t + 4, true, vis(7));
      drawBushActor(ctx, w * 0.58, groundY, sc * 0.78, t + 5, false, vis(8));
      break;
    }

    // 7. HAYATO FLAME (Japanese Dojo — NO FISHING! Red Torii Gate, Lanterns, Flaming Katana Sparring!)
    case "ff_hayato": {
      // Iconic tiny red torii gate silhouette in back
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#9f1239";
      const tx = w * 0.16;
      ctx.fillRect(tx - 10, groundY - 20, 2.6, 20);
      ctx.fillRect(tx + 7.4, groundY - 20, 2.6, 20);
      ctx.fillRect(tx - 13, groundY - 21, 26, 2.6);
      ctx.fillRect(tx - 11, groundY - 16, 22, 2);
      // Warm hanging dojo paper lanterns
      [0.32, 0.72].forEach((lf, i) => {
        const lx = w * lf;
        const sway = Math.sin(t * 1.6 + i) * 1.8;
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.arc(lx + sway, 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Slot 0: Hero Hayato slashing blazing katana!
      drawShortPerson(ctx, w * 0.5 + Math.sin(t * 1.1) * 18, groundY, sc * 1.02, "#1e293b", "#f43f5e", "samurai", t, Math.cos(t * 1.1) >= 0 ? 1 : -1, vis(0));
      // Straw training dummy wobbling on right
      if (vis(1) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(1);
        ctx.translate(w * 0.82, groundY);
        ctx.rotate(Math.sin(t * 5) * 0.12);
        ctx.fillStyle = "#a16207";
        ctx.fillRect(-2, -10, 4, 10);
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(-3.5, -9, 7, 3);
        ctx.restore();
      }
      // Sparring tiny samurai warriors!
      drawShortPerson(ctx, w * 0.34, groundY, sc * 0.88, "#7f1d1d", "#fb923c", "samurai", t + 1.2, 1, vis(2));
      drawShortPerson(ctx, w * 0.66, groundY, sc * 0.88, "#0f172a", "#fde047", "samurai", t + 2.4, -1, vis(3));
      drawShortPerson(ctx, ((t * 42) % (w + 30)) - 15, groundY, sc * 0.85, "#1e293b", "#f43f5e", "run", t, 1, vis(4));
      drawShortPerson(ctx, w * 0.22, groundY, sc * 0.82, "#450a0a", "#fb7185", "samurai", t + 3, 1, vis(5));
      drawShortPerson(ctx, w * 0.9, groundY, sc * 0.82, "#1e293b", "#fb923c", "samurai", t + 4, -1, vis(6));
      drawShortPerson(ctx, w * 0.44, groundY, sc * 0.8, "#991b1b", "#fde68a", "run", t + 5, -1, vis(7));
      drawShortPerson(ctx, w * 0.08, groundY, sc * 0.8, "#1e293b", "#f43f5e", "samurai", t + 6, 1, vis(8));
      break;
    }

    // 8. INFERNO BLAZE (Hopping Cute Flame Spirits, Lava Geysers, Soaring Ember Bird!)
    case "el_fire": {
      const drawFlameSpirit = (fx: number, fy: number, s: number, phase: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(fx, fy - Math.abs(Math.sin(t * 4.5 + phase)) * 5);
        ctx.scale(s, s);
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.quadraticCurveTo(6, -4, 4, 0);
        ctx.arc(0, 0, 4, 0, Math.PI);
        ctx.quadraticCurveTo(-6, -4, 0, -11);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(0, -2.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      // Bubbling lava geyser eruption
      if (vis(1) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(1) * 0.7;
        const gh = 6 + Math.abs(Math.sin(t * 3.5)) * 12;
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.ellipse(w * 0.25, groundY, 4, gh, 0, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      }
      [0.5, 0.36, 0.66, 0.16, 0.82, 0.58, 0.42, 0.74, 0.9].forEach((f, i) => {
        drawFlameSpirit(w * f + Math.sin(t * 1.4 + i) * 6, groundY, sc * (0.96 - (i % 3) * 0.1), i, vis(i));
      });
      break;
    }

    // 9. OCEAN TIDE (Swimming Tropical Fish, Leaping Dolphin, Turtle, Jellyfish, Boat!)
    case "el_water": {
      // Gentle surface wave
      ctx.save();
      ctx.strokeStyle = "rgba(165,243,252,0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const wy = 9 + Math.sin(t * 2.5 + x * 0.06) * 2.5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
      ctx.restore();

      // Slot 0: Leaping Dolphin / Hero fish!
      const dx = ((t * 32) % (w + 40)) - 20;
      const dy = groundY - 8 - Math.sin(t * 3) * 7;
      drawTinyFish(ctx, dx, dy, sc * 1.55, "#e0f2fe", 1, vis(0));
      // Colorful tropical fish school!
      const fishCols = ["#facc15", "#fb7185", "#38bdf8", "#4ade80", "#fb923c", "#f472b6", "#22d3ee", "#fde047"];
      fishCols.forEach((col, i) => {
        const spd = 20 + (i % 3) * 8;
        const dir = i % 2 === 0 ? 1 : -1;
        const fx = dir > 0
          ? ((t * spd + i * 38) % (w + 30)) - 15
          : w - (((t * spd + i * 38) % (w + 30)) - 15);
        const fy = 14 + (i % 4) * ((h - 20) / 3.5) + Math.sin(t * 3 + i) * 2.5;
        drawTinyFish(ctx, fx, fy, sc * 0.85, col, dir, vis(i + 1));
      });
      // Bobbing pink jellyfish
      if (vis(3) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(3);
        const jx = w * 0.78;
        const jy = 18 + Math.sin(t * 2) * 5;
        ctx.fillStyle = "rgba(244,114,182,0.85)";
        ctx.beginPath();
        ctx.arc(jx, jy, 4.5, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = "rgba(251,207,232,0.7)";
        ctx.lineWidth = 0.8;
        [-2, 0, 2].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(jx + ox, jy);
          ctx.lineTo(jx + ox + Math.sin(t * 4 + ox) * 1.5, jy + 5);
          ctx.stroke();
        });
        ctx.restore();
      }
      break;
    }

    // 10. VOLT STORM (Floating Thunderclouds, Tesla Pylons, Crackling Spark Sprites!)
    case "el_thunder": {
      const drawCloud = (cx: number, cy: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "#581c87";
        ctx.beginPath();
        ctx.arc(cx - 5, cy, 4.5, 0, Math.PI * 2);
        ctx.arc(cx, cy - 2, 5.5, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (Math.sin(t * 4 + cx) > 0.65) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 3);
          ctx.lineTo(cx - 3, cy + 12);
          ctx.lineTo(cx + 2, cy + 14);
          ctx.lineTo(cx - 2, groundY);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawCloud(w * 0.5 + Math.sin(t * 0.6) * 28, 10, vis(0));
      drawCloud(w * 0.22, 11, vis(1));
      drawCloud(w * 0.8, 10, vis(2));
      [0.14, 0.34, 0.48, 0.64, 0.76, 0.88].forEach((f, i) => {
        drawShortPerson(ctx, w * f + Math.sin(t * 5 + i) * 8, groundY, sc * 0.85, "#fde047", "#a855f7", "run", t + i, i % 2 ? 1 : -1, vis(i + 3));
      });
      break;
    }

    // 11. SAKURA BREEZE (Strolling Parasol Figures, Arched Red Bridge, Bunnies!)
    case "el_sakura": {
      const drawParasolWalker = (wx: number, a: number, col: string) => {
        if (a <= 0.02) return;
        drawShortPerson(ctx, wx, groundY, sc * 0.9, col, "#fce7f3", "stroll", t, 1, a);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(wx + 2, groundY - 12 * sc, 6.2 * sc, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      // Gentle arched bridge silhouette
      if (vis(1) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(1) * 0.65;
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w * 0.5, groundY + 12, 26, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
      }
      drawParasolWalker(w * 0.48 + Math.sin(t * 0.45) * 32, vis(0), "#fdf2f8");
      drawParasolWalker(w * 0.24 + Math.cos(t * 0.4) * 18, vis(2), "#fbcfe8");
      drawParasolWalker(w * 0.78 - Math.sin(t * 0.42) * 18, vis(3), "#fda4af");
      // Tiny white bunnies hopping!
      [0.14, 0.36, 0.64, 0.88, 0.58].forEach((f, i) => {
        const a = vis(i + 4);
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        const bx = w * f + Math.sin(t + i) * 8;
        const by = groundY - Math.abs(Math.sin(t * 4 + i)) * 4;
        ctx.fillStyle = "#fdf2f8";
        ctx.beginPath();
        ctx.arc(bx, by - 2.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      break;
    }

    // 12. COSMIC VOID (Floating Astronauts, Flying Rocket, Ringed Planet, Satellites!)
    case "el_galaxy": {
      // Ringed planet corner
      if (vis(1) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(1) * 0.85;
        const px = w * 0.16;
        const py = h * 0.48;
        ctx.fillStyle = "#a855f7";
        ctx.beginPath();
        ctx.arc(px, py, 7 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(px, py, 12 * sc, 2.6 * sc, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Flying mini rocket!
      const rx = ((t * 42) % (w + 48)) - 24;
      const ry = h * 0.42 + Math.sin(t * 1.6) * 6;
      if (vis(0) > 0.02) {
        ctx.save();
        ctx.globalAlpha = vis(0);
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(rx - 6, ry - 2);
        ctx.lineTo(rx - 14 - Math.random() * 4, ry);
        ctx.lineTo(rx - 6, ry + 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.roundRect(rx - 6, ry - 3, 12, 6, 3);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(rx + 2, ry, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Weightless floating tiny astronauts!
      [0.34, 0.56, 0.72, 0.84, 0.25, 0.45, 0.65].forEach((f, i) => {
        const a = vis(i + 2);
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        const ax = w * f + Math.sin(t * 0.8 + i) * 10;
        const ay = h * 0.55 + Math.cos(t * 1.1 + i * 2) * 8;
        ctx.translate(ax, ay);
        ctx.rotate(Math.sin(t + i) * 0.35);
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0, -3, 2.8, 0, Math.PI * 2);
        ctx.roundRect(-2.5, -0.5, 5, 4.5, 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(1, -3, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      break;
    }

    // 13. TOXIC VENOM (Bouncing Lime Slime Blobs, Radar Sweep, Bubbling Flasks!)
    case "el_emerald": {
      // Radar sweep beam
      ctx.save();
      const beamX = (t * 54) % w;
      const rg = ctx.createLinearGradient(beamX - 24, 0, beamX, 0);
      rg.addColorStop(0, "transparent");
      rg.addColorStop(1, "rgba(57,255,20,0.22)");
      ctx.fillStyle = rg;
      ctx.fillRect(beamX - 24, 0, 24, h);
      ctx.restore();

      const drawSlime = (sx: number, s: number, ph: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        const bounce = Math.abs(Math.sin(t * 4.2 + ph)) * 7;
        ctx.fillStyle = "#39ff14";
        ctx.beginPath();
        ctx.arc(sx, groundY - bounce - 2, 4.2 * s, Math.PI, 0);
        ctx.quadraticCurveTo(sx + 4.4 * s, groundY - bounce + 1, sx - 4.4 * s, groundY - bounce + 1);
        ctx.fill();
        ctx.fillStyle = "#052e16";
        ctx.beginPath();
        ctx.arc(sx - 1.4 * s, groundY - bounce - 2.2, 0.8, 0, Math.PI * 2);
        ctx.arc(sx + 1.4 * s, groundY - bounce - 2.2, 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      [0.5, 0.34, 0.66, 0.2, 0.8, 0.42, 0.58, 0.1, 0.9].forEach((f, i) => {
        drawSlime(w * f + Math.sin(t + i) * 7, sc * (0.95 - (i % 3) * 0.1), i, vis(i));
      });
      break;
    }

    // 14. ROYAL PHOENIX (Soaring Golden Phoenix, Sky Lanterns, Golden Birds!)
    case "el_phoenix": {
      const drawPhoenix = (px: number, py: number, s: number, ph: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(px, py);
        ctx.scale(s, s);
        const flap = Math.sin(t * 9 + ph) * 5;
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, flap);
        ctx.quadraticCurveTo(-3, -4, 0, 0);
        ctx.quadraticCurveTo(3, -4, 9, flap);
        ctx.stroke();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawPhoenix(((t * 38) % (w + 40)) - 20, h * 0.42 + Math.sin(t * 2) * 5, sc * 1.15, 0, vis(0));
      [0.24, 0.42, 0.62, 0.78, 0.14, 0.88, 0.34, 0.52].forEach((f, i) => {
        drawPhoenix(w * f + Math.sin(t * 1.3 + i) * 10, h * 0.55 + Math.cos(t * 1.8 + i) * 7, sc * 0.7, i + 1, vis(i + 1));
      });
      break;
    }

    // 15. GLITCH NEON (Neon Tron Light-Cycles, Pixel Cyber-Bots, Synthwave Sun!)
    case "el_cyber": {
      // Glowing synthwave horizon sun
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#e879f9";
      ctx.beginPath();
      ctx.arc(w * 0.5, groundY, compact ? 13 : 18, Math.PI, 0);
      ctx.fill();
      ctx.restore();

      drawCyberLightCycle(ctx, ((t * 68) % (w + 60)) - 30, groundY - 1, sc * 0.96, "#22d3ee", "#22d3ee", vis(0));
      drawCyberLightCycle(ctx, ((t * 52 + w * 0.5) % (w + 60)) - 30, groundY - 1, sc * 0.84, "#e879f9", "#e879f9", vis(1));
      [0.18, 0.34, 0.52, 0.68, 0.82, 0.26, 0.74].forEach((f, i) => {
        drawShortPerson(ctx, w * f, groundY - Math.abs(Math.sin(t * 6 + i)) * 3, sc * 0.82, i % 2 ? "#22d3ee" : "#e879f9", "#f8fafc", "dance", t + i, 1, vis(i + 2));
      });
      break;
    }

    // 16. GHOST LANTERN (Cute Glowing Ghosts, Floating Amber Sky-Lanterns, Wisps!)
    case "el_spirit": {
      const drawGhost = (gx: number, gy: number, s: number, ph: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a * 0.9;
        ctx.translate(gx, gy + Math.sin(t * 2.5 + ph) * 4);
        ctx.scale(s, s);
        ctx.fillStyle = "#ccfbf1";
        ctx.beginPath();
        ctx.arc(0, -3, 4.5, Math.PI, 0);
        ctx.lineTo(4.5, 3);
        ctx.lineTo(1.5, 1.5);
        ctx.lineTo(0, 3);
        ctx.lineTo(-1.5, 1.5);
        ctx.lineTo(-4.5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-1.6, -2.5, 0.9, 0, Math.PI * 2);
        ctx.arc(1.6, -2.5, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      // Floating warm amber sky lanterns!
      const drawLantern = (lx: number, ly: number, a: number) => {
        if (a <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.roundRect(lx - 2.6, ly - 3.6, 5.2, 6.2, 2);
        ctx.fill();
        ctx.restore();
      };
      drawGhost(w * 0.5 + Math.sin(t * 0.7) * 26, h * 0.58, sc * 1.05, 0, vis(0));
      drawLantern(w * 0.28, h * 0.42 + Math.sin(t) * 5, vis(1));
      drawGhost(w * 0.72, h * 0.62, sc * 0.88, 1.5, vis(2));
      drawLantern(w * 0.62, h * 0.36 + Math.cos(t * 1.2) * 5, vis(3));
      drawGhost(w * 0.16, h * 0.62, sc * 0.84, 3, vis(4));
      drawLantern(w * 0.84, h * 0.44 + Math.sin(t * 1.4) * 5, vis(5));
      drawGhost(w * 0.38, h * 0.65, sc * 0.8, 4.2, vis(6));
      drawLantern(w * 0.46, h * 0.34 + Math.cos(t) * 4, vis(7));
      drawGhost(w * 0.9, h * 0.64, sc * 0.78, 5, vis(8));
      break;
    }

    default:
      break;
  }
}

export function ChatDioramaCanvas({
  themeId,
  active,
  instant = false,
  compact = false,
  wallpaper = false,
}: {
  themeId: ChatThemeId;
  active: boolean;
  instant?: boolean;
  compact?: boolean;
  wallpaper?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const startRef = useRef<number>(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || themeId === "none") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const p = PALETTES[themeId] || PALETTES.frost_chibi;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let w = 300;
    let h = 42;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(80, rect.width || 300);
      h = Math.max(24, rect.height || 42);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (active) startRef.current = performance.now();

    const seeds = Array.from({ length: wallpaper ? 26 : compact ? 9 : 16 }, (_, i) => ({
      x: (i * 73 + 17) % 100,
      y: (i * 41 + 9) % 100,
      sp: 0.4 + ((i * 19) % 10) * 0.11,
      sz: 0.9 + (i % 3) * 0.65,
      ph: i * 1.13,
    }));

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const elapsed = Math.max(0, (now - startRef.current) / 1000);
      const t = instant ? now / 1000 : elapsed;
      const creep = wallpaper ? 0.52 : instant ? 1 : Math.min(1, elapsed / 1.35);

      drawOrganicCreepEdges(ctx, w, h, creep, p, t, themeId);

      if (wallpaper) {
        ctx.save();
        seeds.forEach((s) => {
          const px = ((s.x / 100) * w + Math.sin(t * s.sp + s.ph) * 14 + w) % w;
          const py = p.rise
            ? h - (((s.y / 100) * h + t * 18 * s.sp) % h)
            : ((s.y / 100) * h + t * 17 * s.sp) % h;
          ctx.fillStyle = p.particle;
          ctx.globalAlpha = 0.24 + 0.18 * Math.sin(t * 1.8 + s.ph);
          ctx.beginPath();
          ctx.arc(px, py, s.sz * 1.1, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
        return;
      }

      const groundY = h - (compact ? 4.5 : 6.5);
      const actorAlpha = instant ? 1 : clamp01((creep - 0.3) / 0.55);
      if (actorAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = actorAlpha;
        drawThemeWorld(ctx, themeId, w, h, groundY, t, compact, p);
        ctx.restore();
      }

      // Theme-specific weather particles
      ctx.save();
      seeds.forEach((s) => {
        const px = ((s.x / 100) * w + Math.sin(t * s.sp * 1.4 + s.ph) * 8 + w) % w;
        const py = p.rise
          ? h - (((s.y / 100) * h + t * 16 * s.sp) % (h + 6))
          : ((s.y / 100) * h + t * 16 * s.sp) % (h + 6);
        ctx.globalAlpha = Math.min(0.86, creep) * (0.4 + 0.45 * Math.sin(t * 2.5 + s.ph));
        ctx.fillStyle = p.particle;
        if (themeId === "el_water") {
          ctx.strokeStyle = p.particle;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.arc(px, py, s.sz * 1.1, 0, Math.PI * 2);
          ctx.stroke();
        } else if (themeId === "el_sakura" || themeId === "ff_wukong") {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 2 + s.ph);
          ctx.beginPath();
          ctx.ellipse(0, 0, s.sz * 1.35, s.sz * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, s.sz, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
    };

    if (reduce) {
      drawFrame(performance.now() + 2600);
      return () => ro.disconnect();
    }

    const loop = (now: number) => {
      drawFrame(now);
      if (active || instant || wallpaper) {
        raf = window.requestAnimationFrame(loop);
      }
    };

    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [themeId, active, instant, compact, wallpaper]);

  if (themeId === "none") return null;

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
        pointerEvents: "none",
      }}
    />
  );
}

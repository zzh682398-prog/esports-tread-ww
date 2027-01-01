import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

export type ChatThemeCategory = "classic" | "ff" | "element";

export type ChatThemeId =
  | "none"
  | "frost_chibi"
  | "ff_kelly"
  | "ff_alok"
  | "ff_chrono"
  | "ff_wukong"
  | "ff_hayato"
  | "el_fire"
  | "el_ice"
  | "el_water"
  | "el_thunder"
  | "el_sakura"
  | "el_galaxy"
  | "el_emerald"
  | "el_phoenix"
  | "el_cyber"
  | "el_spirit";

export type ChatTheme = {
  id: ChatThemeId;
  name: string;
  shortName: string;
  category: ChatThemeCategory;
  tagline: string;
  accent: string;
  accent2: string;
  textAccent: string;
  glow: string;
  bubbleMineBg: string;
  bubbleOtherBg: string;
  bubbleMineBorder: string;
  bubbleOtherBorder: string;
  inputBg: string;
  inputBorder: string;
  shadowBg: string;
  sendBg: string;
  sendFg: string;
  particleColor: string;
  cornerGlow: string;
};

export const DEFAULT_CHAT_THEME: ChatThemeId = "frost_chibi";

export const CHAT_THEMES: ChatTheme[] = [
  // 1 Classic (Original ice-shadow idle character theme)
  {
    id: "frost_chibi",
    name: "Frost Arcade",
    shortName: "Frost",
    category: "classic",
    tagline: "Cryo headset legend · drifting frost shards",
    accent: "#7dd3fc",
    accent2: "#38bdf8",
    textAccent: "#bae6fd",
    glow: "0 0 18px rgba(125,211,252,0.34)",
    bubbleMineBg: "linear-gradient(135deg, rgba(14,116,144,0.44), rgba(15,23,42,0.88))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(56,189,248,0.16), rgba(15,23,42,0.88))",
    bubbleMineBorder: "1.5px solid rgba(125,211,252,0.62)",
    bubbleOtherBorder: "1.5px solid rgba(125,211,252,0.38)",
    inputBg: "linear-gradient(135deg, rgba(8,26,38,0.96), rgba(10,18,28,0.96))",
    inputBorder: "1.5px solid rgba(125,211,252,0.52)",
    shadowBg: "linear-gradient(90deg, rgba(186,230,253,0.18), rgba(12,74,110,0.42), rgba(186,230,253,0.2))",
    sendBg: "linear-gradient(135deg, #7dd3fc, #0284c7)",
    sendFg: "#04121d",
    particleColor: "#e0f2fe",
    cornerGlow: "rgba(125,211,252,0.45)",
  },

  // 5 Free Fire Inspired Character Themes
  {
    id: "ff_kelly",
    name: "Kelly Dash",
    shortName: "Kelly",
    category: "ff",
    tagline: "Golden speed trails · sprint afterimage",
    accent: "#facc15",
    accent2: "#2dd4bf",
    textAccent: "#fef08a",
    glow: "0 0 20px rgba(250,204,21,0.38)",
    bubbleMineBg: "linear-gradient(135deg, rgba(202,138,4,0.36), rgba(13,40,42,0.9))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(250,204,21,0.14), rgba(15,23,42,0.9))",
    bubbleMineBorder: "1.5px solid rgba(250,204,21,0.7)",
    bubbleOtherBorder: "1.5px solid rgba(45,212,191,0.45)",
    inputBg: "linear-gradient(135deg, rgba(28,22,4,0.96), rgba(8,28,28,0.96))",
    inputBorder: "1.5px solid rgba(250,204,21,0.6)",
    shadowBg: "linear-gradient(90deg, rgba(250,204,21,0.22), rgba(15,118,110,0.36), rgba(250,204,21,0.22))",
    sendBg: "linear-gradient(135deg, #facc15, #14b8a6)",
    sendFg: "#071412",
    particleColor: "#fef08a",
    cornerGlow: "rgba(250,204,21,0.5)",
  },
  {
    id: "ff_alok",
    name: "Alok Drop",
    shortName: "Alok",
    category: "ff",
    tagline: "Neon DJ beat · dancing equalizer aura",
    accent: "#22d3ee",
    accent2: "#34d399",
    textAccent: "#67e8f9",
    glow: "0 0 20px rgba(34,211,238,0.38)",
    bubbleMineBg: "linear-gradient(135deg, rgba(8,145,178,0.42), rgba(6,78,59,0.52))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(34,211,238,0.16), rgba(6,38,34,0.86))",
    bubbleMineBorder: "1.5px solid rgba(52,211,153,0.68)",
    bubbleOtherBorder: "1.5px solid rgba(34,211,238,0.45)",
    inputBg: "linear-gradient(135deg, rgba(6,28,36,0.96), rgba(4,30,24,0.96))",
    inputBorder: "1.5px solid rgba(34,211,238,0.58)",
    shadowBg: "linear-gradient(90deg, rgba(34,211,238,0.24), rgba(16,185,129,0.28), rgba(34,211,238,0.24))",
    sendBg: "linear-gradient(135deg, #22d3ee, #10b981)",
    sendFg: "#021514",
    particleColor: "#a5f3fc",
    cornerGlow: "rgba(34,211,238,0.48)",
  },
  {
    id: "ff_chrono",
    name: "Chrono Shield",
    shortName: "Chrono",
    category: "ff",
    tagline: "Time-dome hex barrier · plasma guardian",
    accent: "#38bdf8",
    accent2: "#818cf8",
    textAccent: "#c7d2fe",
    glow: "0 0 20px rgba(99,102,241,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(30,64,175,0.44), rgba(14,116,144,0.38))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(99,102,241,0.18), rgba(15,23,42,0.92))",
    bubbleMineBorder: "1.5px solid rgba(129,140,248,0.7)",
    bubbleOtherBorder: "1.5px solid rgba(56,189,248,0.45)",
    inputBg: "linear-gradient(135deg, rgba(12,18,46,0.96), rgba(8,26,44,0.96))",
    inputBorder: "1.5px solid rgba(129,140,248,0.62)",
    shadowBg: "linear-gradient(90deg, rgba(56,189,248,0.24), rgba(79,70,229,0.34), rgba(56,189,248,0.24))",
    sendBg: "linear-gradient(135deg, #38bdf8, #6366f1)",
    sendFg: "#04081a",
    particleColor: "#bae6fd",
    cornerGlow: "rgba(129,140,248,0.52)",
  },
  {
    id: "ff_wukong",
    name: "Wukong Bush",
    shortName: "Wukong",
    category: "ff",
    tagline: "Stealth jungle armor · glowing leaf mist",
    accent: "#4ade80",
    accent2: "#a3e635",
    textAccent: "#bbf7d0",
    glow: "0 0 18px rgba(74,222,128,0.34)",
    bubbleMineBg: "linear-gradient(135deg, rgba(22,101,52,0.52), rgba(54,83,20,0.44))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(74,222,128,0.15), rgba(12,26,18,0.92))",
    bubbleMineBorder: "1.5px solid rgba(163,230,53,0.6)",
    bubbleOtherBorder: "1.5px solid rgba(74,222,128,0.4)",
    inputBg: "linear-gradient(135deg, rgba(8,26,14,0.96), rgba(18,28,10,0.96))",
    inputBorder: "1.5px solid rgba(74,222,128,0.54)",
    shadowBg: "linear-gradient(90deg, rgba(74,222,128,0.2), rgba(63,98,18,0.38), rgba(163,230,53,0.2))",
    sendBg: "linear-gradient(135deg, #4ade80, #84cc16)",
    sendFg: "#051508",
    particleColor: "#d9f99d",
    cornerGlow: "rgba(132,204,22,0.44)",
  },
  {
    id: "ff_hayato",
    name: "Hayato Flame",
    shortName: "Hayato",
    category: "ff",
    tagline: "Crimson katana flash · samurai ember aura",
    accent: "#f43f5e",
    accent2: "#fb923c",
    textAccent: "#fecdd3",
    glow: "0 0 20px rgba(244,63,94,0.42)",
    bubbleMineBg: "linear-gradient(135deg, rgba(159,18,57,0.46), rgba(69,10,10,0.72))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(244,63,94,0.16), rgba(28,12,18,0.92))",
    bubbleMineBorder: "1.5px solid rgba(251,113,133,0.72)",
    bubbleOtherBorder: "1.5px solid rgba(251,146,60,0.44)",
    inputBg: "linear-gradient(135deg, rgba(34,8,14,0.96), rgba(26,12,8,0.96))",
    inputBorder: "1.5px solid rgba(244,63,94,0.62)",
    shadowBg: "linear-gradient(90deg, rgba(244,63,94,0.24), rgba(127,29,29,0.42), rgba(251,146,60,0.22))",
    sendBg: "linear-gradient(135deg, #f43f5e, #f97316)",
    sendFg: "#fff1f2",
    particleColor: "#fed7aa",
    cornerGlow: "rgba(244,63,94,0.52)",
  },

  // 10 Element & Unique Themes
  {
    id: "el_fire",
    name: "Inferno Blaze",
    shortName: "Fire",
    category: "element",
    tagline: "Volcanic magma flare · rising ember bursts",
    accent: "#f97316",
    accent2: "#ef4444",
    textAccent: "#fed7aa",
    glow: "0 0 20px rgba(249,115,22,0.44)",
    bubbleMineBg: "linear-gradient(135deg, rgba(194,65,12,0.46), rgba(127,29,29,0.56))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(249,115,22,0.16), rgba(32,14,8,0.92))",
    bubbleMineBorder: "1.5px solid rgba(251,146,60,0.76)",
    bubbleOtherBorder: "1.5px solid rgba(239,68,68,0.44)",
    inputBg: "linear-gradient(135deg, rgba(34,12,4,0.96), rgba(28,8,8,0.96))",
    inputBorder: "1.5px solid rgba(249,115,22,0.64)",
    shadowBg: "linear-gradient(90deg, rgba(249,115,22,0.26), rgba(153,27,27,0.42), rgba(250,204,21,0.22))",
    sendBg: "linear-gradient(135deg, #fb923c, #dc2626)",
    sendFg: "#fff7ed",
    particleColor: "#fde68a",
    cornerGlow: "rgba(249,115,22,0.56)",
  },
  {
    id: "el_ice",
    name: "Glacier Crystal",
    shortName: "Ice",
    category: "element",
    tagline: "Crystal refraction · blizzard snowfall",
    accent: "#bae6fd",
    accent2: "#60a5fa",
    textAccent: "#e0f2fe",
    glow: "0 0 20px rgba(186,230,253,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(29,78,216,0.34), rgba(14,116,144,0.42))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(186,230,253,0.18), rgba(10,22,38,0.9))",
    bubbleMineBorder: "1.5px solid rgba(186,230,253,0.75)",
    bubbleOtherBorder: "1.5px solid rgba(96,165,250,0.45)",
    inputBg: "linear-gradient(135deg, rgba(10,24,42,0.96), rgba(8,32,44,0.96))",
    inputBorder: "1.5px solid rgba(186,230,253,0.62)",
    shadowBg: "linear-gradient(90deg, rgba(224,242,254,0.24), rgba(30,64,175,0.32), rgba(186,230,253,0.24))",
    sendBg: "linear-gradient(135deg, #e0f2fe, #3b82f6)",
    sendFg: "#041428",
    particleColor: "#f0f9ff",
    cornerGlow: "rgba(186,230,253,0.52)",
  },
  {
    id: "el_water",
    name: "Ocean Tide",
    shortName: "Water",
    category: "element",
    tagline: "Rolling liquid wave · rising pearl bubbles",
    accent: "#06b6d4",
    accent2: "#3b82f6",
    textAccent: "#a5f3fc",
    glow: "0 0 20px rgba(6,182,212,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(6,95,120,0.54), rgba(30,58,138,0.5))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(6,182,212,0.18), rgba(6,24,38,0.9))",
    bubbleMineBorder: "1.5px solid rgba(34,211,238,0.7)",
    bubbleOtherBorder: "1.5px solid rgba(59,130,246,0.45)",
    inputBg: "linear-gradient(135deg, rgba(4,24,36,0.96), rgba(6,18,40,0.96))",
    inputBorder: "1.5px solid rgba(6,182,212,0.6)",
    shadowBg: "linear-gradient(90deg, rgba(6,182,212,0.24), rgba(29,78,216,0.34), rgba(103,232,249,0.24))",
    sendBg: "linear-gradient(135deg, #06b6d4, #2563eb)",
    sendFg: "#021822",
    particleColor: "#cffafe",
    cornerGlow: "rgba(6,182,212,0.5)",
  },
  {
    id: "el_thunder",
    name: "Volt Storm",
    shortName: "Thunder",
    category: "element",
    tagline: "High-voltage arc strike · storm surge",
    accent: "#fde047",
    accent2: "#a855f7",
    textAccent: "#fef08a",
    glow: "0 0 20px rgba(253,224,71,0.38)",
    bubbleMineBg: "linear-gradient(135deg, rgba(107,33,168,0.46), rgba(133,77,14,0.42))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(168,85,247,0.18), rgba(24,12,42,0.92))",
    bubbleMineBorder: "1.5px solid rgba(253,224,71,0.74)",
    bubbleOtherBorder: "1.5px solid rgba(168,85,247,0.48)",
    inputBg: "linear-gradient(135deg, rgba(22,10,38,0.96), rgba(28,22,6,0.96))",
    inputBorder: "1.5px solid rgba(253,224,71,0.6)",
    shadowBg: "linear-gradient(90deg, rgba(253,224,71,0.22), rgba(126,34,206,0.36), rgba(253,224,71,0.22))",
    sendBg: "linear-gradient(135deg, #fde047, #9333ea)",
    sendFg: "#140822",
    particleColor: "#fef9c3",
    cornerGlow: "rgba(253,224,71,0.5)",
  },
  {
    id: "el_sakura",
    name: "Sakura Breeze",
    shortName: "Sakura",
    category: "element",
    tagline: "Silk blossom vortex · diagonal petals",
    accent: "#f472b6",
    accent2: "#fda4af",
    textAccent: "#fbcfe8",
    glow: "0 0 20px rgba(244,114,182,0.38)",
    bubbleMineBg: "linear-gradient(135deg, rgba(157,23,77,0.44), rgba(131,24,67,0.42))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(244,114,182,0.18), rgba(32,12,24,0.9))",
    bubbleMineBorder: "1.5px solid rgba(249,168,212,0.72)",
    bubbleOtherBorder: "1.5px solid rgba(244,114,182,0.42)",
    inputBg: "linear-gradient(135deg, rgba(32,12,24,0.96), rgba(28,12,18,0.96))",
    inputBorder: "1.5px solid rgba(244,114,182,0.58)",
    shadowBg: "linear-gradient(90deg, rgba(251,207,232,0.24), rgba(157,23,77,0.34), rgba(253,164,175,0.24))",
    sendBg: "linear-gradient(135deg, #f472b6, #fb7185)",
    sendFg: "#240614",
    particleColor: "#fce7f3",
    cornerGlow: "rgba(244,114,182,0.5)",
  },
  {
    id: "el_galaxy",
    name: "Cosmic Void",
    shortName: "Galaxy",
    category: "element",
    tagline: "Comet streak · deep nebula starfield",
    accent: "#c084fc",
    accent2: "#38bdf8",
    textAccent: "#e9d5ff",
    glow: "0 0 20px rgba(192,132,252,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(88,28,135,0.52), rgba(15,23,42,0.9))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(192,132,252,0.16), rgba(10,12,30,0.94))",
    bubbleMineBorder: "1.5px solid rgba(192,132,252,0.72)",
    bubbleOtherBorder: "1.5px solid rgba(56,189,248,0.42)",
    inputBg: "linear-gradient(135deg, rgba(16,8,34,0.96), rgba(6,10,28,0.96))",
    inputBorder: "1.5px solid rgba(192,132,252,0.58)",
    shadowBg: "linear-gradient(90deg, rgba(192,132,252,0.22), rgba(30,27,75,0.46), rgba(56,189,248,0.22))",
    sendBg: "linear-gradient(135deg, #c084fc, #38bdf8)",
    sendFg: "#0b041c",
    particleColor: "#f3e8ff",
    cornerGlow: "rgba(192,132,252,0.5)",
  },
  {
    id: "el_emerald",
    name: "Toxic Venom",
    shortName: "Venom",
    category: "element",
    tagline: "Bio-radar scanner · toxic lime pulse",
    accent: "#39ff14",
    accent2: "#10b981",
    textAccent: "#bbf7d0",
    glow: "0 0 20px rgba(57,255,20,0.34)",
    bubbleMineBg: "linear-gradient(135deg, rgba(20,83,45,0.58), rgba(6,78,59,0.5))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(57,255,20,0.13), rgba(6,18,12,0.94))",
    bubbleMineBorder: "1.5px solid rgba(57,255,20,0.68)",
    bubbleOtherBorder: "1.5px solid rgba(16,185,129,0.42)",
    inputBg: "linear-gradient(135deg, rgba(6,20,10,0.96), rgba(4,14,12,0.96))",
    inputBorder: "1.5px solid rgba(57,255,20,0.55)",
    shadowBg: "linear-gradient(90deg, rgba(57,255,20,0.18), rgba(6,95,70,0.38), rgba(57,255,20,0.18))",
    sendBg: "linear-gradient(135deg, #39ff14, #10b981)",
    sendFg: "#031307",
    particleColor: "#dcfce7",
    cornerGlow: "rgba(57,255,20,0.42)",
  },
  {
    id: "el_phoenix",
    name: "Royal Phoenix",
    shortName: "Phoenix",
    category: "element",
    tagline: "24K solar crest · molten gold sweep",
    accent: "#fbbf24",
    accent2: "#f59e0b",
    textAccent: "#fde68a",
    glow: "0 0 20px rgba(251,191,36,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(146,64,14,0.5), rgba(69,26,3,0.72))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(251,191,36,0.16), rgba(28,16,6,0.92))",
    bubbleMineBorder: "1.5px solid rgba(251,191,36,0.78)",
    bubbleOtherBorder: "1.5px solid rgba(217,119,6,0.48)",
    inputBg: "linear-gradient(135deg, rgba(30,18,4,0.96), rgba(20,12,4,0.96))",
    inputBorder: "1.5px solid rgba(251,191,36,0.62)",
    shadowBg: "linear-gradient(90deg, rgba(253,230,138,0.22), rgba(146,64,14,0.4), rgba(251,191,36,0.22))",
    sendBg: "linear-gradient(135deg, #fde047, #d97706)",
    sendFg: "#1e0f02",
    particleColor: "#fef3c7",
    cornerGlow: "rgba(251,191,36,0.52)",
  },
  {
    id: "el_cyber",
    name: "Glitch Neon",
    shortName: "Cyber",
    category: "element",
    tagline: "CRT scanline sweep · neon RGB sync",
    accent: "#e879f9",
    accent2: "#22d3ee",
    textAccent: "#f5d0fe",
    glow: "0 0 20px rgba(232,121,249,0.4)",
    bubbleMineBg: "linear-gradient(135deg, rgba(134,25,143,0.44), rgba(14,116,144,0.44))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(232,121,249,0.16), rgba(12,14,28,0.92))",
    bubbleMineBorder: "1.5px solid rgba(34,211,238,0.74)",
    bubbleOtherBorder: "1.5px solid rgba(232,121,249,0.5)",
    inputBg: "linear-gradient(135deg, rgba(22,8,28,0.96), rgba(6,22,32,0.96))",
    inputBorder: "1.5px solid rgba(232,121,249,0.62)",
    shadowBg: "linear-gradient(90deg, rgba(232,121,249,0.24), rgba(14,116,144,0.34), rgba(34,211,238,0.24))",
    sendBg: "linear-gradient(135deg, #e879f9, #22d3ee)",
    sendFg: "#0e061a",
    particleColor: "#fae8ff",
    cornerGlow: "rgba(232,121,249,0.52)",
  },
  {
    id: "el_spirit",
    name: "Ghost Lantern",
    shortName: "Spirit",
    category: "element",
    tagline: "Twilight mist veil · drifting spirit orbs",
    accent: "#5eead4",
    accent2: "#a78bfa",
    textAccent: "#ccfbf1",
    glow: "0 0 20px rgba(94,234,212,0.36)",
    bubbleMineBg: "linear-gradient(135deg, rgba(15,118,110,0.46), rgba(76,29,149,0.42))",
    bubbleOtherBg: "linear-gradient(135deg, rgba(94,234,212,0.15), rgba(16,16,32,0.92))",
    bubbleMineBorder: "1.5px solid rgba(94,234,212,0.68)",
    bubbleOtherBorder: "1.5px solid rgba(167,139,250,0.42)",
    inputBg: "linear-gradient(135deg, rgba(8,26,28,0.96), rgba(18,12,34,0.96))",
    inputBorder: "1.5px solid rgba(94,234,212,0.55)",
    shadowBg: "linear-gradient(90deg, rgba(94,234,212,0.22), rgba(91,33,182,0.34), rgba(167,139,250,0.22))",
    sendBg: "linear-gradient(135deg, #5eead4, #8b5cf6)",
    sendFg: "#061616",
    particleColor: "#f0fdfa",
    cornerGlow: "rgba(94,234,212,0.46)",
  },
];

export const NONE_CHAT_THEME: ChatTheme = {
  id: "none",
  name: "Plain Clean",
  shortName: "Plain",
  category: "classic",
  tagline: "Minimal dark bubble · no effects",
  accent: "#34d399",
  accent2: "#06b6d4",
  textAccent: "#6ee7b7",
  glow: "none",
  bubbleMineBg: "linear-gradient(135deg, rgba(16,185,129,0.26), rgba(6,182,212,0.16))",
  bubbleOtherBg: "linear-gradient(135deg, rgba(255,255,255,0.095), rgba(255,255,255,0.045))",
  bubbleMineBorder: "1px solid rgba(52,211,153,0.42)",
  bubbleOtherBorder: "1px solid rgba(255,255,255,0.1)",
  inputBg: "#060d0a",
  inputBorder: "1px solid rgba(52,211,153,0.35)",
  shadowBg: "transparent",
  sendBg: "linear-gradient(135deg,#10b981,#06b6d4)",
  sendFg: "#03110c",
  particleColor: "#6ee7b7",
  cornerGlow: "transparent",
};

export function getChatTheme(id?: string): ChatTheme {
  if (!id || id === "none") return id === "none" ? NONE_CHAT_THEME : CHAT_THEMES[0];
  return CHAT_THEMES.find((t) => t.id === id) || NONE_CHAT_THEME;
}

const storageKey = (meKey: string) =>
  `et_chat_theme_${String(meKey || "anon").trim().toLowerCase()}`;

export function loadLocalChatTheme(meKey: string): ChatThemeId {
  try {
    const saved = localStorage.getItem(storageKey(meKey));
    if (saved === "none" || CHAT_THEMES.some((t) => t.id === saved)) {
      return saved as ChatThemeId;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CHAT_THEME;
}

export async function syncLoadChatTheme(meKey: string): Promise<ChatThemeId | null> {
  const cleanKey = String(meKey || "").trim().toLowerCase();
  if (!cleanKey || !cleanKey.includes("@")) return null;
  try {
    const snap = await getDoc(doc(db, "users", cleanKey));
    const remote = snap.exists() ? String(snap.data()?.chatTheme || "") : "";
    if (remote === "none" || CHAT_THEMES.some((t) => t.id === remote)) {
      try {
        localStorage.setItem(storageKey(meKey), remote);
      } catch {
        // ignore
      }
      return remote as ChatThemeId;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function saveUserChatTheme(meKey: string, themeId: ChatThemeId): Promise<void> {
  try {
    localStorage.setItem(storageKey(meKey), themeId);
  } catch {
    // ignore
  }
  const cleanKey = String(meKey || "").trim().toLowerCase();
  if (cleanKey && cleanKey.includes("@")) {
    await setDoc(doc(db, "users", cleanKey), { chatTheme: themeId }, { merge: true }).catch(() => {});
  }
}

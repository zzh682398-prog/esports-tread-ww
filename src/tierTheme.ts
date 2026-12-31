export type Tier = "S" | "A" | "B" | "C";

export const TIERS: Tier[] = ["S", "A", "B", "C"];

export type TierVisual = {
  label: string;
  subtitle: string;
  fg: string;
  accent: string;
  bg: string;
  cardBg: string;
  bd: string;
  glow: string;
  pillBg: string;
  textOnAccent: string;
};

export const TIER_THEME: Record<Tier, TierVisual> = {
  S: {
    label: "TIER S",
    subtitle: "Champion · Elite",
    fg: "#fef08a",
    accent: "#facc15",
    bg: "linear-gradient(135deg, rgba(250,204,21,0.28) 0%, rgba(161,98,7,0.24) 100%)",
    cardBg: "linear-gradient(160deg, rgba(36,28,8,0.96) 0%, rgba(14,13,9,0.98) 55%, rgba(8,11,9,0.99) 100%)",
    bd: "rgba(250,204,21,0.68)",
    glow: "0 0 18px rgba(250,204,21,0.22)",
    pillBg: "rgba(250,204,21,0.2)",
    textOnAccent: "#1f1402",
  },
  A: {
    label: "TIER A",
    subtitle: "Pro Division",
    fg: "#fecdd3",
    accent: "#fb7185",
    bg: "linear-gradient(135deg, rgba(244,63,94,0.28) 0%, rgba(159,18,57,0.24) 100%)",
    cardBg: "linear-gradient(160deg, rgba(36,12,20,0.96) 0%, rgba(16,10,13,0.98) 55%, rgba(8,11,10,0.99) 100%)",
    bd: "rgba(251,113,133,0.65)",
    glow: "0 0 18px rgba(244,63,94,0.22)",
    pillBg: "rgba(244,63,94,0.2)",
    textOnAccent: "#22050c",
  },
  B: {
    label: "TIER B",
    subtitle: "Competitive",
    fg: "#bae6fd",
    accent: "#38bdf8",
    bg: "linear-gradient(135deg, rgba(56,189,248,0.28) 0%, rgba(3,105,161,0.24) 100%)",
    cardBg: "linear-gradient(160deg, rgba(9,27,38,0.96) 0%, rgba(9,16,22,0.98) 55%, rgba(8,11,11,0.99) 100%)",
    bd: "rgba(56,189,248,0.65)",
    glow: "0 0 18px rgba(56,189,248,0.22)",
    pillBg: "rgba(56,189,248,0.2)",
    textOnAccent: "#031520",
  },
  C: {
    label: "TIER C",
    subtitle: "Open Scrims",
    fg: "#e9d5ff",
    accent: "#c084fc",
    bg: "linear-gradient(135deg, rgba(192,132,252,0.26) 0%, rgba(107,33,168,0.24) 100%)",
    cardBg: "linear-gradient(160deg, rgba(26,14,38,0.96) 0%, rgba(13,10,18,0.98) 55%, rgba(8,11,10,0.99) 100%)",
    bd: "rgba(192,132,252,0.62)",
    glow: "0 0 16px rgba(192,132,252,0.2)",
    pillBg: "rgba(192,132,252,0.18)",
    textOnAccent: "#18062a",
  },
};

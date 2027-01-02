import type { ChatThemeId } from "./chatThemes";

type ChibiSpec = {
  hair: string;
  hairStyle: "ponytail" | "spiky" | "bob" | "bun" | "long" | "hood" | "crown" | "helmet";
  skin?: string;
  outfit: string;
  accent: string;
  eye: string;
  prop?: "katana" | "staff" | "headphones" | "shield" | "umbrella" | "flame" | "bolt" | "wing" | "star" | "scarf" | "bubble" | "antenna";
  companion: "penguin" | "snowman" | "bush" | "ghost" | "slime" | "cloud" | "bunny" | "drone" | "lantern" | "fish" | "fire" | "bird" | "planet" | "bot" | "chibi2" | "music";
  compColor: string;
  compAccent: string;
  anim1: string;
  anim2: string;
};

const CHIBI_SPECS: Record<ChatThemeId, ChibiSpec> = {
  none: {
    hair: "#334155",
    hairStyle: "bob",
    outfit: "#10b981",
    accent: "#6ee7b7",
    eye: "#0f172a",
    companion: "chibi2",
    compColor: "#06b6d4",
    compAccent: "#a7f3d0",
    anim1: "etChibiHop 2.4s ease-in-out infinite",
    anim2: "etChibiSway 2.8s ease-in-out infinite",
  },
  frost_chibi: {
    hair: "#bae6fd",
    hairStyle: "bob",
    outfit: "#f43f5e",
    accent: "#fef08a",
    eye: "#0284c7",
    prop: "scarf",
    companion: "penguin",
    compColor: "#0f172a",
    compAccent: "#fb923c",
    anim1: "etChibiGlide 3.4s ease-in-out infinite",
    anim2: "etChibiWaddle 2.2s ease-in-out infinite",
  },
  el_ice: {
    hair: "#e0f2fe",
    hairStyle: "long",
    outfit: "#2563eb",
    accent: "#bae6fd",
    eye: "#0ea5e9",
    prop: "scarf",
    companion: "snowman",
    compColor: "#f0f9ff",
    compAccent: "#ef4444",
    anim1: "etChibiGlide 3.8s ease-in-out infinite",
    anim2: "etChibiHop 2.5s ease-in-out infinite",
  },
  ff_kelly: {
    hair: "#451a03",
    hairStyle: "ponytail",
    outfit: "#facc15",
    accent: "#0f172a",
    eye: "#1e293b",
    prop: "bolt",
    companion: "chibi2",
    compColor: "#14b8a6",
    compAccent: "#fef08a",
    anim1: "etChibiDash 2.6s ease-in-out infinite",
    anim2: "etChibiHop 2.1s ease-in-out infinite",
  },
  ff_alok: {
    hair: "#1e1b24",
    hairStyle: "spiky",
    skin: "#eab68c",
    outfit: "#f8fafc",
    accent: "#22d3ee",
    eye: "#0f172a",
    prop: "headphones",
    companion: "music",
    compColor: "#22d3ee",
    compAccent: "#34d399",
    anim1: "etChibiDance 1.6s ease-in-out infinite",
    anim2: "etChibiFloat 2.2s ease-in-out infinite",
  },
  ff_chrono: {
    hair: "#3b2314",
    hairStyle: "spiky",
    outfit: "#f1f5f9",
    accent: "#38bdf8",
    eye: "#0284c7",
    prop: "shield",
    companion: "drone",
    compColor: "#e0f2fe",
    compAccent: "#38bdf8",
    anim1: "etChibiSway 2.8s ease-in-out infinite",
    anim2: "etChibiFloat 2s ease-in-out infinite",
  },
  ff_wukong: {
    hair: "#92400e",
    hairStyle: "crown",
    skin: "#d69e6c",
    outfit: "#dc2626",
    accent: "#facc15",
    eye: "#eab308",
    prop: "staff",
    companion: "bush",
    compColor: "#16a34a",
    compAccent: "#fde047",
    anim1: "etChibiHop 2s ease-in-out infinite",
    anim2: "etChibiWaddle 2.6s ease-in-out infinite",
  },
  ff_hayato: {
    hair: "#0f172a",
    hairStyle: "spiky",
    outfit: "#1e293b",
    accent: "#f43f5e",
    eye: "#e11d48",
    prop: "katana",
    companion: "lantern",
    compColor: "#fb923c",
    compAccent: "#fef08a",
    anim1: "etChibiSway 2.2s ease-in-out infinite",
    anim2: "etChibiFloat 2.8s ease-in-out infinite",
  },
  el_fire: {
    hair: "#ef4444",
    hairStyle: "spiky",
    outfit: "#f97316",
    accent: "#fef08a",
    eye: "#7c2d12",
    prop: "flame",
    companion: "fire",
    compColor: "#f97316",
    compAccent: "#fef08a",
    anim1: "etChibiHop 1.8s ease-in-out infinite",
    anim2: "etChibiDance 1.7s ease-in-out infinite",
  },
  el_water: {
    hair: "#38bdf8",
    hairStyle: "long",
    outfit: "#06b6d4",
    accent: "#cffafe",
    eye: "#0369a1",
    prop: "bubble",
    companion: "fish",
    compColor: "#fb7185",
    compAccent: "#fde047",
    anim1: "etChibiFloat 2.6s ease-in-out infinite",
    anim2: "etChibiGlide 3s ease-in-out infinite",
  },
  el_thunder: {
    hair: "#fde047",
    hairStyle: "spiky",
    outfit: "#9333ea",
    accent: "#fef08a",
    eye: "#581c87",
    prop: "bolt",
    companion: "cloud",
    compColor: "#6b21a8",
    compAccent: "#fde047",
    anim1: "etChibiDance 1.4s ease-in-out infinite",
    anim2: "etChibiFloat 2.4s ease-in-out infinite",
  },
  el_sakura: {
    hair: "#f9a8d4",
    hairStyle: "bun",
    outfit: "#fdf2f8",
    accent: "#f472b6",
    eye: "#be185d",
    prop: "umbrella",
    companion: "bunny",
    compColor: "#fdf2f8",
    compAccent: "#fda4af",
    anim1: "etChibiSway 3s ease-in-out infinite",
    anim2: "etChibiHop 1.9s ease-in-out infinite",
  },
  el_galaxy: {
    hair: "#c084fc",
    hairStyle: "helmet",
    outfit: "#f8fafc",
    accent: "#38bdf8",
    eye: "#312e81",
    prop: "star",
    companion: "planet",
    compColor: "#a855f7",
    compAccent: "#bae6fd",
    anim1: "etChibiFloat 3.2s ease-in-out infinite",
    anim2: "etChibiFloat 2.6s ease-in-out infinite reverse",
  },
  el_emerald: {
    hair: "#4ade80",
    hairStyle: "hood",
    outfit: "#15803d",
    accent: "#39ff14",
    eye: "#052e16",
    prop: "antenna",
    companion: "slime",
    compColor: "#39ff14",
    compAccent: "#052e16",
    anim1: "etChibiHop 2.1s ease-in-out infinite",
    anim2: "etChibiHop 1.6s ease-in-out infinite",
  },
  el_phoenix: {
    hair: "#fbbf24",
    hairStyle: "long",
    outfit: "#b45309",
    accent: "#fef08a",
    eye: "#92400e",
    prop: "wing",
    companion: "bird",
    compColor: "#fbbf24",
    compAccent: "#fef08a",
    anim1: "etChibiFloat 2.5s ease-in-out infinite",
    anim2: "etChibiGlide 3.2s ease-in-out infinite",
  },
  el_cyber: {
    hair: "#e879f9",
    hairStyle: "ponytail",
    outfit: "#0f172a",
    accent: "#22d3ee",
    eye: "#22d3ee",
    prop: "antenna",
    companion: "bot",
    compColor: "#22d3ee",
    compAccent: "#e879f9",
    anim1: "etChibiDance 1.6s ease-in-out infinite",
    anim2: "etChibiHop 2s ease-in-out infinite",
  },
  el_spirit: {
    hair: "#5eead4",
    hairStyle: "bob",
    outfit: "#4c1d95",
    accent: "#fde68a",
    eye: "#0f766e",
    prop: "star",
    companion: "ghost",
    compColor: "#f0fdfa",
    compAccent: "#5eead4",
    anim1: "etChibiFloat 2.8s ease-in-out infinite",
    anim2: "etChibiFloat 2.2s ease-in-out infinite reverse",
  },
};

function ChibiDollSVG({ spec, size = 24 }: { spec: ChibiSpec; size?: number }) {
  const skin = spec.skin || "#ffe4c4";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      style={{ overflow: "visible", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.55))" }}
    >
      {/* Back props */}
      {spec.prop === "wing" && (
        <path d="M5 17C1 13 1 9 6 11L9 16ZM23 17C27 13 27 9 22 11L19 16Z" fill={spec.accent} opacity="0.9" />
      )}
      {spec.prop === "katana" && (
        <path d="M19 19L26 6" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {spec.prop === "staff" && (
        <path d="M4 18L24 12" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {spec.prop === "umbrella" && (
        <g>
          <path d="M16 18L21 8" stroke="#fda4af" strokeWidth="1.2" />
          <path d="M13 10C15 4 24 4 26 10Z" fill="#f472b6" />
        </g>
      )}
      {spec.hairStyle === "ponytail" && (
        <path d="M18 9C23 7 25 12 22 16C20 14 19 12 18 11Z" fill={spec.hair} />
      )}
      {spec.hairStyle === "long" && (
        <rect x="6" y="10" width="16" height="12" rx="6" fill={spec.hair} />
      )}

      {/* Cute stubby body */}
      <rect x="9.5" y="18.2" width="9" height="6.8" rx="3.5" fill={spec.outfit} />
      <rect x="10.2" y="18.2" width="7.6" height="2" rx="1" fill={spec.accent} />

      {/* Cute tiny feet peeking below */}
      <circle cx="12" cy="25.6" r="1.7" fill="#0f172a" />
      <circle cx="16" cy="25.6" r="1.7" fill="#0f172a" />

      {/* Big adorable chibi head */}
      <circle cx="14" cy="12" r="7.2" fill={skin} />

      {/* Hair top styles */}
      {spec.hairStyle === "helmet" ? (
        <circle cx="14" cy="11.5" r="7.8" stroke={spec.accent} strokeWidth="1.6" fill="rgba(56,189,248,0.18)" />
      ) : (
        <path
          d={
            spec.hairStyle === "spiky"
              ? "M6.5 12C6.5 6.5 10 4 14 4C18 4 21.5 6.5 21.5 12C20 9.5 18 10 17 8.5C15.5 10.2 13 8.5 11.5 10C10 8.5 8 10.5 6.5 12Z"
              : "M6.6 12.2C6.6 6.8 9.8 4.4 14 4.4C18.2 4.4 21.4 6.8 21.4 12.2C19.6 9.6 17.2 9.4 14 9.6C10.8 9.4 8.4 9.6 6.6 12.2Z"
          }
          fill={spec.hair}
        />
      )}

      {/* Buns / Crown / Hood accents */}
      {spec.hairStyle === "bun" && (
        <>
          <circle cx="8" cy="6.2" r="2.6" fill={spec.hair} />
          <circle cx="20" cy="6.2" r="2.6" fill={spec.hair} />
          <circle cx="19.5" cy="7.5" r="1.4" fill={spec.accent} />
        </>
      )}
      {spec.hairStyle === "crown" && (
        <path d="M8.5 8.5Q14 6.2 19.5 8.5" stroke="#facc15" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      )}
      {spec.prop === "headphones" && (
        <path d="M7 11C7 6 21 6 21 11" stroke={spec.accent} strokeWidth="1.8" fill="none" />
      )}
      {spec.hairStyle === "ponytail" && (
        <circle cx="18.2" cy="8.2" r="1.3" fill={spec.accent} />
      )}

      {/* Sparkling anime eyes + cute rosy blush */}
      <circle cx="11.5" cy="13.2" r="1.5" fill={spec.eye} />
      <circle cx="16.5" cy="13.2" r="1.5" fill={spec.eye} />
      <circle cx="11.1" cy="12.7" r="0.55" fill="#fff" />
      <circle cx="16.1" cy="12.7" r="0.55" fill="#fff" />
      <ellipse cx="9.8" cy="15.1" rx="1.4" ry="0.8" fill="#fb7185" opacity="0.6" />
      <ellipse cx="18.2" cy="15.1" rx="1.4" ry="0.8" fill="#fb7185" opacity="0.6" />
      {/* Tiny happy smile */}
      <path d="M12.8 15.6Q14 16.9 15.2 15.6" stroke="#7c2d12" strokeWidth="0.9" strokeLinecap="round" fill="none" />

      {/* Mini front props */}
      {spec.prop === "shield" && (
        <circle cx="14" cy="13" r="9.8" stroke="#38bdf8" strokeWidth="1.1" strokeDasharray="3 2" opacity="0.7" />
      )}
      {spec.prop === "bolt" && (
        <path d="M22 4L19.5 9H22L20 13" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {spec.prop === "scarf" && (
        <path d="M9.5 19Q5 20.5 3.5 18.8" stroke={spec.accent} strokeWidth="2.1" strokeLinecap="round" />
      )}
      {spec.prop === "antenna" && (
        <g>
          <path d="M14 4.5L14 1.8" stroke={spec.accent} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="14" cy="1.5" r="1.4" fill={spec.accent} />
        </g>
      )}
    </svg>
  );
}

function CompanionDollSVG({ spec, size = 19 }: { spec: ChibiSpec; size?: number }) {
  const c = spec.compColor;
  const a = spec.compAccent;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={{ overflow: "visible", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.52))" }}
    >
      {spec.companion === "penguin" && (
        <>
          <ellipse cx="12" cy="13" rx="6.5" ry="8" fill={c} />
          <ellipse cx="12.5" cy="14" rx="4.2" ry="5.5" fill="#f8fafc" />
          <circle cx="10.2" cy="9.5" r="1.1" fill="#f8fafc" />
          <circle cx="14.2" cy="9.5" r="1.1" fill="#f8fafc" />
          <polygon points="10.5,11.5 14,11.5 12.2,13.5" fill={a} />
        </>
      )}
      {spec.companion === "snowman" && (
        <>
          <circle cx="12" cy="16" r="5.5" fill={c} />
          <circle cx="12" cy="9.2" r="4" fill={c} />
          <rect x="8.2" y="12.2" width="7.6" height="2" rx="1" fill={a} />
          <circle cx="10.7" cy="8.5" r="0.8" fill="#0f172a" />
          <circle cx="13.3" cy="8.5" r="0.8" fill="#0f172a" />
          <polygon points="12,9.4 16.2,10.2 12,10.8" fill="#fb923c" />
        </>
      )}
      {spec.companion === "bush" && (
        <>
          <circle cx="7.5" cy="14" r="4.8" fill={c} />
          <circle cx="12" cy="11.5" r="5.6" fill="#22c55e" />
          <circle cx="16.5" cy="14" r="4.6" fill={c} />
          <circle cx="10.2" cy="13.2" r="1.3" fill={a} />
          <circle cx="13.8" cy="13.2" r="1.3" fill={a} />
        </>
      )}
      {spec.companion === "ghost" && (
        <>
          <path d="M6 12C6 7 18 7 18 12V19L15 17L12 19L9 17L6 19Z" fill={c} />
          <circle cx="10" cy="12" r="1.2" fill="#0f172a" />
          <circle cx="14" cy="12" r="1.2" fill="#0f172a" />
          <ellipse cx="8.5" cy="14" rx="1.1" ry="0.6" fill="#f472b6" opacity="0.65" />
          <ellipse cx="15.5" cy="14" rx="1.1" ry="0.6" fill="#f472b6" opacity="0.65" />
        </>
      )}
      {spec.companion === "slime" && (
        <>
          <path d="M5 18C5 10 19 10 19 18C19 20 5 20 5 18Z" fill={c} />
          <circle cx="9.8" cy="15.2" r="1.2" fill={a} />
          <circle cx="14.2" cy="15.2" r="1.2" fill={a} />
        </>
      )}
      {spec.companion === "bunny" && (
        <>
          <ellipse cx="9.2" cy="6.8" rx="2" ry="4.5" fill={c} />
          <ellipse cx="14.8" cy="6.8" rx="2" ry="4.5" fill={c} />
          <circle cx="12" cy="14.2" r="5.6" fill={c} />
          <circle cx="10.2" cy="13.8" r="1" fill="#0f172a" />
          <circle cx="13.8" cy="13.8" r="1" fill="#0f172a" />
          <circle cx="12" cy="15.3" r="0.9" fill={a} />
        </>
      )}
      {spec.companion === "cloud" && (
        <>
          <circle cx="8" cy="13" r="4" fill={c} />
          <circle cx="12" cy="10.5" r="4.8" fill={c} />
          <circle cx="16" cy="13" r="4" fill={c} />
          <path d="M13 15L10.5 19H12.8L11 22.5" stroke={a} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {spec.companion === "drone" && (
        <>
          <rect x="5" y="10" width="14" height="6.5" rx="3.2" fill={c} />
          <circle cx="12" cy="13.2" r="2.1" fill={a} />
          <path d="M4 8L8 8M16 8L20 8" stroke={a} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {spec.companion === "lantern" && (
        <>
          <rect x="7.5" y="7" width="9" height="11" rx="4" fill={c} />
          <rect x="9.5" y="9" width="5" height="7" rx="2" fill={a} opacity="0.6" />
          <rect x="9" y="5.5" width="6" height="2" rx="1" fill="#7c2d12" />
        </>
      )}
      {spec.companion === "fish" && (
        <>
          <ellipse cx="11" cy="12" rx="6.2" ry="4" fill={c} />
          <polygon points="16.2,12 21,8.5 21,15.5" fill={a} />
          <circle cx="8.2" cy="11.2" r="1" fill="#0f172a" />
        </>
      )}
      {spec.companion === "fire" && (
        <>
          <path d="M12 3C16.5 9 18 12.5 18 15.5C18 19 15.3 21 12 21C8.7 21 6 19 6 15.5C6 12.5 7.5 9 12 3Z" fill={c} />
          <circle cx="12" cy="15.8" r="3.4" fill={a} />
          <circle cx="10.8" cy="15.2" r="0.8" fill="#7c2d12" />
          <circle cx="13.2" cy="15.2" r="0.8" fill="#7c2d12" />
        </>
      )}
      {spec.companion === "bird" && (
        <>
          <path d="M2 12Q7 6 12 12Q17 6 22 12" stroke={c} strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="12" cy="13" r="3.5" fill={a} />
        </>
      )}
      {spec.companion === "planet" && (
        <>
          <circle cx="12" cy="12" r="5.5" fill={c} />
          <ellipse cx="12" cy="12" rx="9.5" ry="2.6" stroke={a} strokeWidth="1.8" transform="rotate(-18 12 12)" />
        </>
      )}
      {spec.companion === "bot" && (
        <>
          <rect x="6" y="8" width="12" height="10" rx="3" fill={c} />
          <rect x="8.2" y="10.8" width="7.6" height="4.2" rx="1.4" fill="#090d16" />
          <circle cx="10.4" cy="12.9" r="1" fill={a} />
          <circle cx="13.6" cy="12.9" r="1" fill={a} />
          <path d="M12 8V5" stroke={a} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {spec.companion === "music" && (
        <>
          <circle cx="9" cy="16" r="3" fill={c} />
          <circle cx="17" cy="14" r="3" fill={a} />
          <path d="M11.6 16V7L19.6 5V14" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {spec.companion === "chibi2" && (
        <ChibiDollSVG
          spec={{ ...spec, outfit: c, accent: a, hair: "#f8fafc", hairStyle: "bob", prop: undefined }}
          size={size}
        />
      )}
    </svg>
  );
}

/**
 * 2 cute animated anime chibi dolls ("putul") dancing right on TOP of every themed chat bubble!
 */
export function BubbleChibiPair({
  themeId,
  mine,
  compact = false,
}: {
  themeId: ChatThemeId;
  mine: boolean;
  compact?: boolean;
}) {
  if (themeId === "none") return null;
  const spec = CHIBI_SPECS[themeId] || CHIBI_SPECS.frost_chibi;
  const s1 = compact ? 18 : 24;
  const s2 = compact ? 15 : 19;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: compact ? -13 : -18,
        left: mine ? undefined : compact ? 6 : 12,
        right: mine ? (compact ? 6 : 12) : undefined,
        display: "inline-flex",
        alignItems: "flex-end",
        gap: compact ? 3 : 5,
        pointerEvents: "none",
        zIndex: 4,
      }}
    >
      <div className="et-anim" style={{ animation: spec.anim1, transformOrigin: "bottom center" }}>
        <ChibiDollSVG spec={spec} size={s1} />
      </div>
      <div className="et-anim" style={{ animation: spec.anim2, transformOrigin: "bottom center" }}>
        <CompanionDollSVG spec={spec} size={s2} />
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Check, Crown, Flame, Sparkles, X } from "lucide-react";
import {
  CHAT_THEMES,
  NONE_CHAT_THEME,
  type ChatTheme,
  type ChatThemeCategory,
  type ChatThemeId,
} from "./chatThemes";

import frostRender from "./assets/images/frost_arcade_render_1798825003307.jpg";
import kellyRender from "./assets/images/ff_kelly_render_1798825001357.jpg";
import alokRender from "./assets/images/ff_alok_render_1798825000569.jpg";
import chronoRender from "./assets/images/ff_chrono_render_1798825001665.jpg";
import wukongRender from "./assets/images/ff_wukong_render_1798825000916.jpg";
import hayatoRender from "./assets/images/ff_hayato_render_1798825000924.jpg";

export const THEME_CHARACTER_ART: Partial<Record<ChatThemeId, string>> = {
  frost_chibi: frostRender,
  ff_kelly: kellyRender,
  ff_alok: alokRender,
  ff_chrono: chronoRender,
  ff_wukong: wukongRender,
  ff_hayato: hayatoRender,
};

const ACTION_SCRIPTS: Record<ChatThemeId, [string, string, string]> = {
  none: ["Clean", "Minimal", "Ready"],
  frost_chibi: ["Cryo Mist", "Shard Lock", "Blizzard"],
  ff_kelly: ["Sprint On", "Speed Surge", "Afterimage"],
  ff_alok: ["Drop Beat", "Bass Pulse", "Aura Wave"],
  ff_chrono: ["Hex Deploy", "Time Dome", "Shield Lock"],
  ff_wukong: ["Camo Veil", "Leaf Gust", "Ambush"],
  ff_hayato: ["Unsheathe", "Blade Arc", "Ember Cut"],
  el_fire: ["Ignite", "Magma Flare", "Ember Rain"],
  el_ice: ["Frost Bite", "Refraction", "Snowfall"],
  el_water: ["Riptide", "Deep Swell", "Wave Crest"],
  el_thunder: ["Charging", "Arc Strike", "Volt Surge"],
  el_sakura: ["Petal Rise", "Wind Swirl", "Full Bloom"],
  el_galaxy: ["Warp Drift", "Comet Pass", "Nova Glow"],
  el_emerald: ["Bio Scan", "Venom Pulse", "Overdrive"],
  el_phoenix: ["Gold Gild", "Solar Wing", "Rebirth"],
  el_cyber: ["Scanline", "RGB Sync", "Overclock"],
  el_spirit: ["Mist Veil", "Lantern", "Twilight"],
};

export function ChatThemeStyles() {
  return (
    <style>{`
      @keyframes etFxSweep {
        0% { transform: translateX(-140%) skewX(-18deg); opacity: 0; }
        20% { opacity: 0.72; }
        80% { opacity: 0.55; }
        100% { transform: translateX(260%) skewX(-18deg); opacity: 0; }
      }
      @keyframes etFxPulse {
        0%, 100% { opacity: 0.45; transform: scale(1); }
        50% { opacity: 1; transform: scale(1.06); }
      }
      @keyframes etFxPortraitDrift {
        0%, 100% { transform: scale(1.06) translateX(0px) translateY(0px); }
        33% { transform: scale(1.13) translateX(-4px) translateY(-1px); }
        66% { transform: scale(1.1) translateX(3px) translateY(1px); }
      }
      @keyframes etFxSpeedLine {
        0% { transform: translateX(-100%); opacity: 0; }
        30% { opacity: 1; }
        100% { transform: translateX(260%); opacity: 0; }
      }
      @keyframes etFxSlash {
        0%, 62%, 100% { transform: translateX(-160%) rotate(-24deg); opacity: 0; }
        74% { opacity: 1; }
        88% { transform: translateX(220%) rotate(-24deg); opacity: 0; }
      }
      @keyframes etFxLightning {
        0%, 74%, 82%, 100% { opacity: 0; }
        76% { opacity: 1; }
        78% { opacity: 0.25; }
        80% { opacity: 0.95; }
      }
      @keyframes etFxComet {
        0% { transform: translate(-40px, -18px) rotate(18deg); opacity: 0; }
        18% { opacity: 1; }
        55% { transform: translate(260px, 28px) rotate(18deg); opacity: 0; }
        100% { transform: translate(260px, 28px) rotate(18deg); opacity: 0; }
      }
      @keyframes etFxEmberRise {
        0% { transform: translateY(16px) translateX(0px) scale(0.7); opacity: 0; }
        25% { opacity: 1; }
        100% { transform: translateY(-22px) translateX(8px) scale(1.1); opacity: 0; }
      }
      @keyframes etFxSnowFall {
        0% { transform: translateY(-18px) translateX(-4px) rotate(0deg); opacity: 0; }
        25% { opacity: 0.95; }
        100% { transform: translateY(22px) translateX(10px) rotate(90deg); opacity: 0; }
      }
      @keyframes etFxPetalSwirl {
        0% { transform: translate(-12px, -16px) rotate(0deg) scale(0.8); opacity: 0; }
        25% { opacity: 0.95; }
        100% { transform: translate(38px, 20px) rotate(140deg) scale(1.05); opacity: 0; }
      }
      @keyframes etFxBubbleRise {
        0% { transform: translateY(16px) scale(0.55); opacity: 0; }
        35% { opacity: 0.85; }
        100% { transform: translateY(-20px) scale(1.15); opacity: 0; }
      }
      @keyframes etFxWave {
        0% { transform: translateX(0%); }
        100% { transform: translateX(-50%); }
      }
      @keyframes etFxEq {
        0%, 100% { transform: scaleY(0.28); }
        50% { transform: scaleY(1); }
      }
      @keyframes etFxRadar {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(320%); }
      }
      @keyframes etFxScanline {
        0% { transform: translateY(-24px); opacity: 0.2; }
        50% { opacity: 0.75; }
        100% { transform: translateY(42px); opacity: 0.15; }
      }
      @keyframes etFxOrbDrift {
        0%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0.55; }
        50% { transform: translate(12px, -8px) scale(1.2); opacity: 1; }
      }
      @keyframes etFxSpinSlow {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes etFxBorderFlow {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes etFxTextStep {
        0%, 100% { opacity: 0.86; transform: translateY(0px); }
        50% { opacity: 1; transform: translateY(-1px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .et-anim { animation: none !important; }
      }
    `}</style>
  );
}

/**
 * High-end visual badge: renders real 3D UE5 character portrait for the 6 legends,
 * or a sharp metallic elemental emblem for the 10 mythic elements (zero cartoon SVGs).
 */
export function ThemeMascot({ id, size = 24 }: { id: ChatThemeId; size?: number }) {
  const art = THEME_CHARACTER_ART[id];
  const theme = CHAT_THEMES.find((t) => t.id === id) || NONE_CHAT_THEME;

  if (art) {
    return (
      <span
        style={{
          display: "inline-block",
          width: size,
          height: size,
          borderRadius: 999,
          overflow: "hidden",
          border: `1.5px solid ${theme.accent}`,
          boxShadow: `0 0 10px ${theme.cornerGlow}, inset 0 0 6px rgba(0,0,0,0.4)`,
          background: "#050708",
          flexShrink: 0,
        }}
      >
        <img
          src={art}
          alt={theme.name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: id === "ff_kelly" ? "65% 22%" : "center 18%",
            display: "block",
          }}
        />
      </span>
    );
  }

  // Luxury faceted metallic emblem for the 10 mythic element frames
  return (
    <span
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        borderRadius: 999,
        background: `radial-gradient(circle at 30% 25%, ${theme.accent}, ${theme.accent2} 65%, #06090c 100%)`,
        border: `1.2px solid ${theme.particleColor}`,
        boxShadow: `0 0 10px ${theme.cornerGlow}`,
        flexShrink: 0,
      }}
    >
      <svg width={Math.max(10, Math.round(size * 0.56))} height={Math.max(10, Math.round(size * 0.56))} viewBox="0 0 24 24" aria-hidden="true">
        {id === "el_fire" && <path d="M12 2c2 5 7 7 7 12a7 7 0 0 1-14 0c0-3.5 2-6 4-8 0 2.5 1.5 3.5 3-4z" fill="#fff7ed" />}
        {id === "el_ice" && <path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z" fill="#f0f9ff" />}
        {id === "el_water" && <path d="M12 3c4 5.5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.5 3-6.5 7-12z" fill="#ecfeff" />}
        {id === "el_thunder" && <polygon points="14,2 5,13 11,13 10,22 19,10 13,10" fill="#fef9c3" />}
        {id === "el_sakura" && <path d="M12 4c2.2 2.2 2.2 5.2 0 7.4C9.8 9.2 9.8 6.2 12 4zm6 8c-2.2 2.2-5.2 2.2-7.4 0 2.2-2.2 5.2-2.2 7.4 0zM6 12c2.2-2.2 5.2-2.2 7.4 0-2.2 2.2-5.2 2.2-7.4 0zm6 8c-2.2-2.2-2.2-5.2 0-7.4 2.2 2.2 2.2 5.2 0 7.4z" fill="#fff1f2" />}
        {id === "el_galaxy" && <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" fill="#faf5ff" />}
        {id === "el_emerald" && <polygon points="12,3 21,9 18,20 6,20 3,9" fill="none" stroke="#f0fdf4" strokeWidth="2.2" />}
        {id === "el_phoenix" && <path d="M2 12c4.5-4.5 7.5-3 10 2 2.5-5 5.5-6.5 10-2-3.5 3.5-6 4.5-10 8-4-3.5-6.5-4.5-10-8z" fill="#fffbeb" />}
        {id === "el_cyber" && <path d="M4 7h16M4 12h10M4 17h16" stroke="#fdf4ff" strokeWidth="2.4" strokeLinecap="round" />}
        {id === "el_spirit" && <path d="M12 3a6 6 0 0 1 6 6v8l-2-1.5L14 17l-2-1.5L10 17l-2-1.5L6 17V9a6 6 0 0 1 6-6z" fill="#f0fdfa" />}
      </svg>
    </span>
  );
}

/**
 * Unique multi-phase element choreography overlay rendered inside the typing bar when idle.
 */
function UniqueActionLayer({ theme, preview }: { theme: ChatTheme; preview: boolean }) {
  switch (theme.id) {
    case "ff_kelly":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: 0,
                top: `${24 + i * 24}%`,
                width: preview ? 38 : 66,
                height: i === 1 ? 2 : 1.2,
                background: `linear-gradient(90deg, transparent, ${theme.accent}, #fff)`,
                boxShadow: `0 0 8px ${theme.accent}`,
                animation: `etFxSpeedLine ${1.1 + i * 0.25}s ease-in ${i * 0.22}s infinite`,
              }}
            />
          ))}
        </>
      );

    case "ff_alok":
      return (
        <div
          style={{
            position: "absolute",
            right: preview ? 8 : 16,
            bottom: 4,
            display: "flex",
            alignItems: "flex-end",
            gap: 2.5,
            height: preview ? 16 : 22,
          }}
        >
          {[0, 1, 2, 3, 4, 5].map((b) => (
            <span
              key={b}
              className="et-anim"
              style={{
                width: preview ? 2.5 : 3,
                height: "100%",
                borderRadius: 2,
                background: b % 2 === 0 ? theme.accent : theme.accent2,
                boxShadow: `0 0 6px ${theme.accent}`,
                transformOrigin: "bottom",
                animation: `etFxEq ${0.55 + b * 0.11}s ease-in-out ${b * 0.08}s infinite`,
              }}
            />
          ))}
        </div>
      );

    case "ff_chrono":
      return (
        <>
          <div
            className="et-anim"
            style={{
              position: "absolute",
              inset: -2,
              backgroundImage: `radial-gradient(${theme.accent}44 1px, transparent 1px)`,
              backgroundSize: "10px 10px",
              opacity: 0.55,
              animation: "etFxPulse 2.4s ease-in-out infinite",
            }}
          />
          <div
            className="et-anim"
            style={{
              position: "absolute",
              inset: 0,
              width: "30%",
              background: `linear-gradient(90deg, transparent, ${theme.accent}66, transparent)`,
              animation: "etFxRadar 2.8s linear infinite",
            }}
          />
        </>
      );

    case "ff_hayato":
      return (
        <>
          <div
            className="et-anim"
            style={{
              position: "absolute",
              top: "-60%",
              left: 0,
              width: preview ? 12 : 20,
              height: "240%",
              background: "linear-gradient(90deg, transparent, #fde68a, #f43f5e, transparent)",
              boxShadow: "0 0 18px #f43f5e",
              animation: "etFxSlash 2.8s ease-out infinite",
            }}
          />
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: `${22 + i * 19}%`,
                bottom: 2,
                width: 3,
                height: 3,
                borderRadius: 999,
                background: i % 2 === 0 ? "#fde68a" : "#fb923c",
                boxShadow: "0 0 6px #f97316",
                animation: `etFxEmberRise ${1.8 + (i % 2) * 0.6}s ease-out ${i * 0.32}s infinite`,
              }}
            />
          ))}
        </>
      );

    case "el_thunder":
      return (
        <>
          <svg
            className="et-anim"
            viewBox="0 0 220 40"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              animation: "etFxLightning 2.6s linear infinite",
            }}
          >
            <polyline
              points="0,24 38,10 54,24 98,6 116,28 164,8 186,26 220,16"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2.2"
              style={{ filter: "drop-shadow(0 0 6px #facc15)" }}
            />
          </svg>
        </>
      );

    case "el_water":
      return (
        <>
          <svg
            className="et-anim"
            viewBox="0 0 400 24"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: "200%",
              height: preview ? 10 : 14,
              opacity: 0.52,
              animation: "etFxWave 3.2s linear infinite",
            }}
          >
            <path d="M0 12 Q50 2 100 12 T200 12 T300 12 T400 12 L400 24 L0 24 Z" fill={theme.accent} />
          </svg>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: `${18 + i * 20}%`,
                bottom: 3,
                width: preview ? 4 : 5,
                height: preview ? 4 : 5,
                borderRadius: 999,
                border: "1px solid #cffafe",
                background: "rgba(207,250,254,0.22)",
                animation: `etFxBubbleRise ${2.1 + i * 0.35}s ease-out ${i * 0.3}s infinite`,
              }}
            />
          ))}
        </>
      );

    case "el_galaxy":
      return (
        <>
          <span
            className="et-anim"
            style={{
              position: "absolute",
              top: 4,
              left: 0,
              width: 34,
              height: 2,
              borderRadius: 999,
              background: "linear-gradient(90deg, transparent, #e9d5ff, #38bdf8)",
              boxShadow: "0 0 8px #c084fc",
              animation: "etFxComet 3.4s ease-out infinite",
            }}
          />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: `${12 + i * 15}%`,
                top: `${18 + ((i * 29) % 60)}%`,
                width: i % 2 === 0 ? 2.5 : 1.8,
                height: i % 2 === 0 ? 2.5 : 1.8,
                borderRadius: 999,
                background: "#f3e8ff",
                boxShadow: "0 0 6px #c084fc",
                animation: `etFxPulse ${1.5 + (i % 3) * 0.45}s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </>
      );

    case "el_emerald":
      return (
        <div
          className="et-anim"
          style={{
            position: "absolute",
            inset: 0,
            width: "28%",
            background: "linear-gradient(90deg, transparent, rgba(57,255,20,0.45), transparent)",
            borderRight: "1.5px solid #39ff14",
            animation: "etFxRadar 2.4s linear infinite",
          }}
        />
      );

    case "el_cyber":
      return (
        <>
          <div
            className="et-anim"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              height: 2.5,
              background: "linear-gradient(90deg, #e879f9, #22d3ee, #e879f9)",
              boxShadow: "0 0 10px #22d3ee",
              animation: "etFxScanline 2.1s linear infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 3px)",
            }}
          />
        </>
      );

    case "el_spirit":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: `${18 + i * 30}%`,
                top: `${24 + (i % 2) * 26}%`,
                width: preview ? 9 : 14,
                height: preview ? 9 : 14,
                borderRadius: 999,
                background: `radial-gradient(circle, ${i === 1 ? "#fde68a" : theme.accent} 0%, transparent 72%)`,
                animation: `etFxOrbDrift ${2.6 + i * 0.5}s ease-in-out ${i * 0.4}s infinite`,
              }}
            />
          ))}
        </>
      );

    default: {
      const isFall = theme.id === "el_ice" || theme.id === "frost_chibi" || theme.id === "el_sakura" || theme.id === "ff_wukong";
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="et-anim"
              style={{
                position: "absolute",
                left: `${12 + i * 18}%`,
                top: isFall ? "8%" : "70%",
                width: theme.id === "el_sakura" || theme.id === "ff_wukong" ? 6 : 3.5,
                height: theme.id === "el_sakura" || theme.id === "ff_wukong" ? 4 : 3.5,
                borderRadius: theme.id === "el_sakura" || theme.id === "ff_wukong" ? "60% 20% 60% 20%" : 999,
                background: theme.id === "el_sakura" ? "#f9a8d4" : theme.particleColor,
                boxShadow: `0 0 7px ${theme.accent}`,
                animation: `${
                  theme.id === "el_sakura" || theme.id === "ff_wukong"
                    ? "etFxPetalSwirl"
                    : isFall
                      ? "etFxSnowFall"
                      : "etFxEmberRise"
                } ${2.1 + (i % 3) * 0.55}s ease-in-out ${i * 0.34}s infinite`,
              }}
            />
          ))}
        </>
      );
    }
  }
}

/**
 * Mythic cinematic idle stage over the typing box when unfocused / idle.
 * Blends the real photorealistic UE5 character portrait seamlessly and cycles unique live actions.
 */
export function ChatIdleStage({
  theme,
  active,
  preview = false,
}: {
  theme: ChatTheme;
  active: boolean;
  preview?: boolean;
}) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active || theme.id === "none" || preview) return;
    const t = window.setInterval(() => setStep((s) => (s + 1) % 3), 2400);
    return () => window.clearInterval(t);
  }, [active, theme.id, preview]);

  if (theme.id === "none") return null;

  const art = THEME_CHARACTER_ART[theme.id];
  const phases = ACTION_SCRIPTS[theme.id] || ACTION_SCRIPTS.frost_chibi;
  const phaseLabel = phases[step % 3];

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 999,
        overflow: "hidden",
        pointerEvents: "none",
        opacity: active ? 1 : 0,
        transform: active ? "scale(1)" : "scale(0.985)",
        transition: "opacity 280ms ease, transform 280ms ease",
        background: `linear-gradient(100deg, rgba(4,6,8,0.94), rgba(10,14,18,0.72), rgba(4,6,8,0.92))`,
        zIndex: 2,
      }}
    >
      {/* Full-bleed dark-masked realistic 3D character artwork */}
      {art && (
        <div
          style={{
            position: "absolute",
            right: preview ? -4 : -2,
            top: "-28%",
            width: preview ? "62%" : "52%",
            height: "156%",
            maskImage: "linear-gradient(90deg, transparent 0%, black 42%, black 88%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(90deg, transparent 0%, black 42%, black 88%, transparent 100%)",
            opacity: 0.92,
          }}
        >
          <img
            src={art}
            alt=""
            className="et-anim"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: theme.id === "ff_kelly" ? "65% 25%" : "center 20%",
              mixBlendMode: "screen",
              animation: "etFxPortraitDrift 6.5s ease-in-out infinite",
            }}
          />
        </div>
      )}

      {/* Tinted atmospheric wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: theme.shadowBg,
          opacity: art ? 0.56 : 0.92,
        }}
      />

      {/* Sweeping metallic luxury highlight */}
      <div
        className="et-anim"
        style={{
          position: "absolute",
          inset: 0,
          width: "34%",
          background: `linear-gradient(90deg, transparent, ${theme.cornerGlow}, transparent)`,
          opacity: 0.48,
          animation: "etFxSweep 3.4s ease-in-out infinite",
        }}
      />

      {/* Theme-specific unique live animation engine */}
      <UniqueActionLayer theme={theme} preview={preview} />

      {/* Left Identity & Rotating Live Action Text */}
      <div
        style={{
          position: "relative",
          zIndex: 3,
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: preview ? 6 : 9,
          padding: preview ? "0 8px" : "0 12px",
        }}
      >
        <ThemeMascot id={theme.id} size={preview ? 18 : 26} />
        {preview ? (
          <span
            style={{
              fontSize: 9,
              fontWeight: 900,
              color: theme.textAccent,
              letterSpacing: "0.02em",
              textShadow: "0 1px 6px rgba(0,0,0,0.95)",
              whiteSpace: "nowrap",
            }}
          >
            {phaseLabel}
          </span>
        ) : (
          <div style={{ display: "grid", lineHeight: 1.15 }}>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 900,
                color: "#f8fafc",
                letterSpacing: "0.02em",
                textShadow: "0 1px 8px rgba(0,0,0,0.95)",
              }}
            >
              {theme.name}
            </span>
            <span
              key={phaseLabel}
              className="et-anim"
              style={{
                fontSize: 9,
                fontWeight: 800,
                color: theme.accent,
                textShadow: `0 0 8px ${theme.cornerGlow}`,
                animation: "etFxTextStep 2.4s ease-in-out",
              }}
            >
              {phaseLabel} · Tap to type
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Luxury mythic frame accents & realistic character medallion on sent message bubbles.
 */
export function ChatBubbleDecor({
  theme,
  mine,
}: {
  theme: ChatTheme;
  mine: boolean;
}) {
  if (theme.id === "none") return null;
  const art = THEME_CHARACTER_ART[theme.id];

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "inherit",
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        {/* Subtle faded character watermark inside message frame */}
        {art && (
          <img
            src={art}
            alt=""
            style={{
              position: "absolute",
              right: mine ? -8 : undefined,
              left: mine ? undefined : -8,
              top: "-18%",
              width: "48%",
              height: "140%",
              objectFit: "cover",
              objectPosition: "center 18%",
              opacity: 0.2,
              mixBlendMode: "screen",
              maskImage: mine
                ? "linear-gradient(270deg, black 10%, transparent 92%)"
                : "linear-gradient(90deg, black 10%, transparent 92%)",
              WebkitMaskImage: mine
                ? "linear-gradient(270deg, black 10%, transparent 92%)"
                : "linear-gradient(90deg, black 10%, transparent 92%)",
            }}
          />
        )}

        {/* Top metallic sheen rail */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${theme.accent}, ${theme.particleColor}, ${theme.accent2}, transparent)`,
            opacity: 0.88,
          }}
        />

        {/* Animated diagonal mythic glint */}
        <div
          className="et-anim"
          style={{
            position: "absolute",
            inset: 0,
            width: "36%",
            background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.14), transparent)`,
            animation: "etFxSweep 5.5s ease-in-out infinite",
          }}
        />

        {/* Corner glow */}
        <div
          style={{
            position: "absolute",
            right: mine ? -10 : undefined,
            left: mine ? undefined : -10,
            bottom: -10,
            width: 46,
            height: 46,
            borderRadius: 999,
            background: `radial-gradient(circle, ${theme.cornerGlow} 0%, transparent 72%)`,
            opacity: 0.62,
          }}
        />
      </div>

      {/* Floating luxury medallion */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: -11,
          right: mine ? 9 : undefined,
          left: mine ? undefined : 9,
          pointerEvents: "none",
          zIndex: 3,
          filter: `drop-shadow(0 2px 6px rgba(0,0,0,0.85))`,
        }}
      >
        <ThemeMascot id={theme.id} size={art ? 24 : 20} />
      </div>
    </>
  );
}

type PickerProps = {
  open: boolean;
  selectedId: ChatThemeId;
  onSelect: (id: ChatThemeId) => void;
  onClose: () => void;
};

export function ChatThemePickerModal({ open, selectedId, onSelect, onClose }: PickerProps) {
  const [cat, setCat] = useState<"all" | ChatThemeCategory>("all");
  if (!open) return null;

  const list =
    cat === "all" ? CHAT_THEMES : CHAT_THEMES.filter((t) => t.category === cat);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1920,
        background: "rgba(2,5,6,0.86)",
        backdropFilter: "blur(10px)",
        display: "grid",
        placeItems: "center",
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(450px, 100%)",
          maxHeight: "88vh",
          display: "grid",
          gridTemplateRows: "auto auto 1fr auto",
          gap: 11,
          padding: 15,
          borderRadius: 20,
          background: "linear-gradient(165deg, #0b1113, #050708)",
          border: "1px solid rgba(251,191,36,0.34)",
          boxShadow: "0 28px 68px rgba(0,0,0,0.9)",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: "linear-gradient(135deg, rgba(251,191,36,0.24), rgba(56,189,248,0.16))",
                border: "1px solid rgba(251,191,36,0.5)",
                color: "#fde047",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Crown size={17} />
            </div>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: "#f8fafc" }}>
                Mythic Chat Frames
              </div>
              <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                Realistic 3D legends · unique animated effects
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close frame picker"
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.16)",
              background: "rgba(255,255,255,0.06)",
              color: "#cbd5e1",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Category Filter */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 4,
            padding: 4,
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {(
            [
              ["all", "All (16)"],
              ["classic", "Classic"],
              ["ff", "Legends (5)"],
              ["element", "Elements"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCat(k)}
              style={{
                padding: "7px 4px",
                borderRadius: 9,
                border: "none",
                background: cat === k ? "linear-gradient(135deg,#fde047,#f59e0b)" : "transparent",
                color: cat === k ? "#140b02" : "#cbd5e1",
                fontSize: 10.5,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Live Showcase Grid */}
        <div
          style={{
            overflowY: "auto",
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 10,
            paddingRight: 2,
          }}
        >
          {list.map((t) => {
            const active = selectedId === t.id;
            const art = THEME_CHARACTER_ART[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelect(t.id)}
                style={{
                  position: "relative",
                  textAlign: "left",
                  display: "grid",
                  gap: 8,
                  padding: 0,
                  overflow: "hidden",
                  borderRadius: 15,
                  background: "linear-gradient(165deg, #0d1316, #060809)",
                  border: active ? `1.5px solid ${t.accent}` : "1px solid rgba(255,255,255,0.1)",
                  boxShadow: active ? t.glow : "0 10px 24px rgba(0,0,0,0.45)",
                  cursor: "pointer",
                  minWidth: 0,
                }}
              >
                {/* Cinematic Portrait / Element Banner */}
                <div
                  style={{
                    position: "relative",
                    height: 82,
                    width: "100%",
                    overflow: "hidden",
                    background: `radial-gradient(circle at 65% 35%, ${t.cornerGlow}, #050708 75%)`,
                  }}
                >
                  {art ? (
                    <img
                      src={art}
                      alt={t.name}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition: t.id === "ff_kelly" ? "58% 20%" : "center 18%",
                        display: "block",
                      }}
                    />
                  ) : (
                    <UniqueActionLayer theme={t} preview={false} />
                  )}
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(5,7,8,0.88) 100%)",
                    }}
                  />
                  {!art && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      <ThemeMascot id={t.id} size={36} />
                    </div>
                  )}
                  {active && (
                    <span
                      style={{
                        position: "absolute",
                        top: 7,
                        right: 7,
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        background: t.accent,
                        color: "#050708",
                        display: "grid",
                        placeItems: "center",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.7)",
                      }}
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                  <div style={{ position: "absolute", left: 9, right: 9, bottom: 6 }}>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 900,
                        color: "#f8fafc",
                        textShadow: "0 1px 6px rgba(0,0,0,0.95)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {t.name}
                    </div>
                    <div style={{ fontSize: 9, color: t.textAccent, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                      {t.category === "ff" ? (
                        <>
                          <Flame size={9} /> 3D Legend
                        </>
                      ) : t.category === "classic" ? (
                        <>
                          <Sparkles size={9} /> 3D Original
                        </>
                      ) : (
                        <>
                          <Sparkles size={9} /> Mythic FX
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mini Bubble + Idle Typing Bar Preview */}
                <div style={{ display: "grid", gap: 6, padding: "0 8px 9px" }}>
                  <div
                    style={{
                      position: "relative",
                      padding: "6px 8px",
                      borderRadius: "11px 11px 4px 11px",
                      background: t.bubbleMineBg,
                      border: t.bubbleMineBorder,
                      fontSize: 9,
                      fontWeight: 800,
                      color: "#f8fafc",
                      overflow: "hidden",
                    }}
                  >
                    <span>Booyah tonight!</span>
                  </div>
                  <div
                    style={{
                      position: "relative",
                      height: 26,
                      borderRadius: 999,
                      background: t.inputBg,
                      border: t.inputBorder,
                      overflow: "hidden",
                    }}
                  >
                    <ChatIdleStage theme={t} active preview />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => onSelect(NONE_CHAT_THEME.id)}
            style={{
              padding: "8px 12px",
              borderRadius: 10,
              border:
                selectedId === "none"
                  ? "1.5px solid #34d399"
                  : "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.05)",
              color: selectedId === "none" ? "#6ee7b7" : "#cbd5e1",
              fontSize: 11,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {selectedId === "none" ? "Plain Active ✓" : "Use Plain"}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 20px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg,#fde047,#f59e0b)",
              color: "#140b02",
              fontSize: 11.5,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            Apply Frame
          </button>
        </div>
      </div>
    </div>
  );
}

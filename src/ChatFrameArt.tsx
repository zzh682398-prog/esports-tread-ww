import { useEffect, useState } from "react";
import { Check, Crown, X } from "lucide-react";
import {
  CHAT_THEMES,
  NONE_CHAT_THEME,
  type ChatTheme,
  type ChatThemeCategory,
  type ChatThemeId,
} from "./chatThemes";
import { ChatDioramaCanvas } from "./ChatDioramaCanvas";
import { BubbleChibiPair } from "./ChatBubbleChibis";

import frostRender from "./assets/images/frost_arcade_render_1798825003307.jpg";
import kellyRender from "./assets/images/ff_kelly_authentic_1798872157337.jpg";
import alokRender from "./assets/images/ff_alok_authentic_1798872155814.jpg";
import chronoRender from "./assets/images/ff_chrono_authentic_1798872156797.jpg";
import wukongRender from "./assets/images/ff_wukong_authentic_1798872157755.jpg";
import hayatoRender from "./assets/images/ff_hayato_authentic_1798872158800.jpg";

export const THEME_CHARACTER_ART: Partial<Record<ChatThemeId, string>> = {
  frost_chibi: frostRender,
  ff_kelly: kellyRender,
  ff_alok: alokRender,
  ff_chrono: chronoRender,
  ff_wukong: wukongRender,
  ff_hayato: hayatoRender,
};

const BG_GRADIENTS: Record<ChatThemeId, string> = {
  none: "transparent",
  frost_chibi:
    "radial-gradient(ellipse at 85% 15%, rgba(125,211,252,0.28), transparent 55%), radial-gradient(ellipse at 15% 85%, rgba(14,165,233,0.24), transparent 55%), linear-gradient(165deg, #071926 0%, #0b2236 52%, #07131f 100%)",
  ff_kelly:
    "radial-gradient(ellipse at 80% 18%, rgba(250,204,21,0.28), transparent 54%), radial-gradient(ellipse at 18% 82%, rgba(20,184,166,0.24), transparent 55%), linear-gradient(165deg, #1b1504 0%, #102424 52%, #0b1210 100%)",
  ff_alok:
    "radial-gradient(ellipse at 80% 15%, rgba(34,211,238,0.3), transparent 54%), radial-gradient(ellipse at 15% 85%, rgba(16,185,129,0.26), transparent 54%), linear-gradient(165deg, #041d26 0%, #052620 55%, #041316 100%)",
  ff_chrono:
    "radial-gradient(ellipse at 78% 18%, rgba(99,102,241,0.34), transparent 55%), radial-gradient(ellipse at 18% 82%, rgba(56,189,248,0.24), transparent 55%), linear-gradient(165deg, #0c1233 0%, #0c1e36 55%, #070b1e 100%)",
  ff_wukong:
    "radial-gradient(ellipse at 80% 18%, rgba(74,222,128,0.26), transparent 54%), radial-gradient(ellipse at 18% 84%, rgba(132,204,22,0.2), transparent 55%), linear-gradient(165deg, #071f11 0%, #14260c 55%, #06120b 100%)",
  ff_hayato:
    "radial-gradient(ellipse at 80% 18%, rgba(244,63,94,0.32), transparent 54%), radial-gradient(ellipse at 16% 84%, rgba(249,115,22,0.22), transparent 55%), linear-gradient(165deg, #24070e 0%, #241009 55%, #120508 100%)",
  el_fire:
    "radial-gradient(ellipse at 50% 100%, rgba(249,115,22,0.42), transparent 58%), radial-gradient(ellipse at 80% 10%, rgba(239,68,68,0.28), transparent 52%), linear-gradient(175deg, #240a04 0%, #331006 50%, #170604 100%)",
  el_ice:
    "radial-gradient(ellipse at 25% 12%, rgba(186,230,253,0.34), transparent 52%), radial-gradient(ellipse at 82% 86%, rgba(59,130,246,0.28), transparent 56%), linear-gradient(175deg, #0c2238 0%, #0d2b47 52%, #071726 100%)",
  el_water:
    "radial-gradient(ellipse at 50% 95%, rgba(6,182,212,0.42), transparent 58%), radial-gradient(ellipse at 20% 15%, rgba(56,189,248,0.28), transparent 52%), linear-gradient(175deg, #042230 0%, #062f47 52%, #031724 100%)",
  el_thunder:
    "radial-gradient(ellipse at 50% 18%, rgba(253,224,71,0.26), transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(168,85,247,0.36), transparent 58%), linear-gradient(175deg, #1b0d30 0%, #241440 52%, #110820 100%)",
  el_sakura:
    "radial-gradient(ellipse at 80% 16%, rgba(244,114,182,0.36), transparent 55%), radial-gradient(ellipse at 18% 82%, rgba(253,164,175,0.26), transparent 55%), linear-gradient(175deg, #2d0d20 0%, #381226 52%, #1a0814 100%)",
  el_galaxy:
    "radial-gradient(ellipse at 72% 20%, rgba(192,132,252,0.36), transparent 52%), radial-gradient(ellipse at 24% 78%, rgba(56,189,248,0.26), transparent 54%), linear-gradient(175deg, #12082b 0%, #160c38 52%, #09061a 100%)",
  el_emerald:
    "radial-gradient(ellipse at 50% 20%, rgba(57,255,20,0.24), transparent 54%), radial-gradient(ellipse at 20% 85%, rgba(16,185,129,0.28), transparent 56%), linear-gradient(175deg, #061e10 0%, #06291a 52%, #04130b 100%)",
  el_phoenix:
    "radial-gradient(ellipse at 50% 90%, rgba(251,191,36,0.38), transparent 56%), radial-gradient(ellipse at 80% 14%, rgba(217,119,6,0.28), transparent 54%), linear-gradient(175deg, #261503 0%, #331c05 52%, #170b02 100%)",
  el_cyber:
    "radial-gradient(ellipse at 18% 18%, rgba(232,121,249,0.32), transparent 52%), radial-gradient(ellipse at 84% 82%, rgba(34,211,238,0.3), transparent 54%), linear-gradient(175deg, #1a0826 0%, #0a1f2e 52%, #10081c 100%)",
  el_spirit:
    "radial-gradient(ellipse at 24% 22%, rgba(94,234,212,0.3), transparent 54%), radial-gradient(ellipse at 78% 78%, rgba(139,92,246,0.32), transparent 55%), linear-gradient(175deg, #072226 0%, #1a1236 52%, #06131c 100%)",
};

const ACTION_PHASES: Record<ChatThemeId, [string, string, string, string]> = {
  none: ["Clean", "Quiet", "Simple", "Ready"],
  frost_chibi: ["Skate", "Snowtoss", "Slide", "Chill"],
  ff_kelly: ["Sprint", "Leap", "Turbo", "Dash"],
  ff_alok: ["Beat", "Spin", "Jump", "Pulse"],
  ff_chrono: ["Shield", "Hover", "Scan", "Lock"],
  ff_wukong: ["Peek", "Roll", "Leaf", "Hide"],
  ff_hayato: ["Draw", "Slash", "Flash", "Guard"],
  el_fire: ["Spark", "Hop", "Flare", "Roar"],
  el_ice: ["Slide", "Twirl", "Freeze", "Snow"],
  el_water: ["Swim", "Splash", "Bubble", "Dive"],
  el_thunder: ["Zip", "Shock", "Blink", "Surge"],
  el_sakura: ["Drift", "Twirl", "Bloom", "Float"],
  el_galaxy: ["Orbit", "Jump", "Comet", "Warp"],
  el_emerald: ["Bounce", "Scan", "Fizz", "Glow"],
  el_phoenix: ["Flap", "Glide", "Soar", "Shine"],
  el_cyber: ["Run", "Glitch", "Jump", "Sync"],
  el_spirit: ["Peek", "Float", "Glow", "Wave"],
};

export function ChatThemeStyles() {
  return (
    <style>{`
      @keyframes etFlowParade {
        0% { transform: translateX(-48px) translateY(0px); opacity: 0; }
        8% { opacity: 1; }
        25% { transform: translateX(70px) translateY(-7px); }
        45% { transform: translateX(155px) translateY(1px) scale(1.06); }
        65% { transform: translateX(235px) translateY(-8px) rotate(-6deg); }
        85% { transform: translateX(305px) translateY(0px); opacity: 1; }
        100% { transform: translateX(355px) translateY(-3px); opacity: 0; }
      }
      @keyframes etFlowParadePreview {
        0% { transform: translateX(-28px) translateY(0px); opacity: 0; }
        12% { opacity: 1; }
        35% { transform: translateX(32px) translateY(-4px); }
        65% { transform: translateX(92px) translateY(1px); }
        88% { opacity: 1; }
        100% { transform: translateX(152px) translateY(-3px); opacity: 0; }
      }
      @keyframes etFlowBounce {
        0% { transform: translateX(-48px) translateY(0px) scaleY(1); opacity: 0; }
        10% { opacity: 1; }
        22% { transform: translateX(52px) translateY(-10px) scaleY(1.08); }
        34% { transform: translateX(96px) translateY(2px) scaleY(0.92); }
        52% { transform: translateX(168px) translateY(-9px) scaleY(1.06); }
        68% { transform: translateX(232px) translateY(2px) scaleY(0.94); }
        86% { transform: translateX(298px) translateY(-6px); opacity: 1; }
        100% { transform: translateX(355px) translateY(0px); opacity: 0; }
      }
      @keyframes etFlowSpinDash {
        0% { transform: translateX(-48px) rotate(0deg); opacity: 0; }
        10% { opacity: 1; }
        40% { transform: translateX(125px) translateY(-6px) rotate(180deg); }
        68% { transform: translateX(225px) translateY(2px) rotate(360deg); }
        88% { opacity: 1; }
        100% { transform: translateX(355px) translateY(-2px) rotate(420deg); opacity: 0; }
      }
      @keyframes etFlowGlide {
        0% { transform: translateX(-48px) translateY(-4px); opacity: 0; }
        12% { opacity: 1; }
        32% { transform: translateX(95px) translateY(4px); }
        58% { transform: translateX(195px) translateY(-6px); }
        85% { transform: translateX(295px) translateY(2px); opacity: 1; }
        100% { transform: translateX(355px) translateY(-4px); opacity: 0; }
      }
      @keyframes etFxSweep {
        0% { transform: translateX(-140%) skewX(-18deg); opacity: 0; }
        25% { opacity: 0.65; }
        75% { opacity: 0.5; }
        100% { transform: translateX(260%) skewX(-18deg); opacity: 0; }
      }
      @keyframes etFxBgDrift {
        0%, 100% { transform: scale(1.04) translate(0px, 0px); }
        50% { transform: scale(1.1) translate(-10px, -6px); }
      }
      @keyframes etFxRise {
        0% { transform: translateY(20px) scale(0.7); opacity: 0; }
        25% { opacity: 0.9; }
        100% { transform: translateY(-180px) translateX(16px) scale(1.15); opacity: 0; }
      }
      @keyframes etFxRiseSmall {
        0% { transform: translateY(10px) scale(0.6); opacity: 0; }
        30% { opacity: 0.95; }
        100% { transform: translateY(-68px) translateX(10px) scale(1.05); opacity: 0; }
      }
      @keyframes etFxFall {
        0% { transform: translateY(-20px) translateX(-8px) rotate(0deg); opacity: 0; }
        20% { opacity: 0.95; }
        100% { transform: translateY(260px) translateX(22px) rotate(160deg); opacity: 0; }
      }
      @keyframes etFxFallSmall {
        0% { transform: translateY(-14px) translateX(-6px) rotate(0deg); opacity: 0; }
        20% { opacity: 0.95; }
        100% { transform: translateY(84px) translateX(14px) rotate(120deg); opacity: 0; }
      }
      @keyframes etFxWave {
        0% { transform: translateX(0%); }
        100% { transform: translateX(-50%); }
      }
      @keyframes etFxLightning {
        0%, 70%, 80%, 100% { opacity: 0; }
        72% { opacity: 0.95; }
        74% { opacity: 0.25; }
        76% { opacity: 1; }
      }
      @keyframes etFxComet {
        0% { transform: translate(-40px, -20px) rotate(22deg); opacity: 0; }
        18% { opacity: 1; }
        52% { transform: translate(320px, 140px) rotate(22deg); opacity: 0; }
        100% { transform: translate(320px, 140px) rotate(22deg); opacity: 0; }
      }
      @keyframes etFxRadar {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(340%); }
      }
      @keyframes etFxScanline {
        0% { transform: translateY(-16px); opacity: 0.15; }
        50% { opacity: 0.7; }
        100% { transform: translateY(340px); opacity: 0.15; }
      }
      @keyframes etFxOrb {
        0%, 100% { transform: translate(0, 0) scale(0.92); opacity: 0.45; }
        50% { transform: translate(18px, -16px) scale(1.18); opacity: 0.92; }
      }
      @keyframes etFxTwinkle {
        0%, 100% { opacity: 0.25; transform: scale(0.8); }
        50% { opacity: 1; transform: scale(1.25); }
      }
      @keyframes etFxEq {
        0%, 100% { transform: scaleY(0.28); }
        50% { transform: scaleY(1); }
      }
      @keyframes etFxSlash {
        0%, 66%, 100% { transform: translateX(-160%) rotate(-24deg); opacity: 0; }
        76% { opacity: 0.95; }
        90% { transform: translateX(260%) rotate(-24deg); opacity: 0; }
      }
      @keyframes etChibiHop {
        0%, 100% { transform: translateY(0) scaleY(1); }
        45% { transform: translateY(-5px) scaleY(1.06); }
        80% { transform: translateY(0.5px) scaleY(0.95); }
      }
      @keyframes etChibiSway {
        0%, 100% { transform: rotate(-7deg) translateY(0); }
        50% { transform: rotate(7deg) translateY(-2px); }
      }
      @keyframes etChibiGlide {
        0%, 100% { transform: translateX(-5px) rotate(-4deg); }
        50% { transform: translateX(6px) rotate(4deg); }
      }
      @keyframes etChibiWaddle {
        0%, 100% { transform: rotate(-10deg) translateY(0); }
        50% { transform: rotate(10deg) translateY(-2px); }
      }
      @keyframes etChibiDash {
        0%, 100% { transform: translateX(-4px) skewX(-6deg); }
        50% { transform: translateX(7px) translateY(-3px) skewX(-10deg); }
      }
      @keyframes etChibiDance {
        0%, 100% { transform: translateY(0) rotate(-6deg); }
        25% { transform: translateY(-4px) rotate(4deg); }
        50% { transform: translateY(0) rotate(6deg); }
        75% { transform: translateY(-4px) rotate(-4deg); }
      }
      @keyframes etChibiFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-5px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .et-anim { animation: none !important; }
      }
    `}</style>
  );
}

/**
 * Compact crisp theme emblem (real 3D headshot for 6 legends, sleek faceted emblem for 10 elements).
 */
export function ThemeMascot({ id, size = 20 }: { id: ChatThemeId; size?: number }) {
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
          boxShadow: `0 0 8px ${theme.cornerGlow}`,
          background: "#050708",
          flexShrink: 0,
        }}
      >
        <img
          src={art}
          alt=""
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: id === "ff_kelly" ? "65% 20%" : "center 18%",
            display: "block",
          }}
        />
      </span>
    );
  }

  return (
    <span
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        borderRadius: 999,
        background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
        border: `1px solid ${theme.particleColor}`,
        boxShadow: `0 0 8px ${theme.cornerGlow}`,
        flexShrink: 0,
      }}
    >
      <svg width={Math.max(9, Math.round(size * 0.56))} height={Math.max(9, Math.round(size * 0.56))} viewBox="0 0 24 24" aria-hidden="true">
        {id === "el_fire" && <path d="M12 2c2 5 7 7 7 12a7 7 0 0 1-14 0c0-3.5 2-6 4-8 0 2.5 1.5 3.5 3-4z" fill="#fff7ed" />}
        {id === "el_ice" && <path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z" fill="#f0f9ff" />}
        {id === "el_water" && <path d="M12 3c4 5.5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.5 3-6.5 7-12z" fill="#ecfeff" />}
        {id === "el_thunder" && <polygon points="14,2 5,13 11,13 10,22 19,10 13,10" fill="#1e1b4b" />}
        {id === "el_sakura" && <path d="M12 4c2.2 2.2 2.2 5.2 0 7.4C9.8 9.2 9.8 6.2 12 4zm6 8c-2.2 2.2-5.2 2.2-7.4 0 2.2-2.2 5.2-2.2 7.4 0zM6 12c2.2-2.2 5.2-2.2 7.4 0-2.2 2.2-5.2 2.2-7.4 0zm6 8c-2.2-2.2-2.2-5.2 0-7.4 2.2 2.2 2.2 5.2 0 7.4z" fill="#fff1f2" />}
        {id === "el_galaxy" && <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" fill="#faf5ff" />}
        {id === "el_emerald" && <polygon points="12,3 21,9 18,20 6,20 3,9" fill="none" stroke="#052e16" strokeWidth="2.4" />}
        {id === "el_phoenix" && <path d="M2 12c4.5-4.5 7.5-3 10 2 2.5-5 5.5-6.5 10-2-3.5 3.5-6 4.5-10 8-4-3.5-6.5-4.5-10-8z" fill="#451a03" />}
        {id === "el_cyber" && <path d="M4 7h16M4 12h10M4 17h16" stroke="#0c0a18" strokeWidth="2.5" strokeLinecap="round" />}
        {id === "el_spirit" && <path d="M12 3a6 6 0 0 1 6 6v8l-2-1.5L14 17l-2-1.5L10 17l-2-1.5L6 17V9a6 6 0 0 1 6-6z" fill="#042f2e" />}
      </svg>
    </span>
  );
}

/**
 * Full-bleed live animated elemental/legend scene used both as the FULL CHAT WALLPAPER
 * (behind crisp readable message bubbles) and inside the Picker preview cards!
 */
function AnimatedSceneFX({
  theme,
  compact = false,
}: {
  theme: ChatTheme;
  compact?: boolean;
}) {
  const art = THEME_CHARACTER_ART[theme.id];
  const riseAnim = compact ? "etFxRiseSmall" : "etFxRise";
  const fallAnim = compact ? "etFxFallSmall" : "etFxFall";
  const count = compact ? 6 : 12;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
        background: BG_GRADIENTS[theme.id] || BG_GRADIENTS.frost_chibi,
      }}
    >
      {/* Subtle full-bleed drifting legend portrait aura */}
      {art && (
        <img
          src={art}
          alt=""
          className="et-anim"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: theme.id === "ff_kelly" ? "58% 20%" : "center 18%",
            opacity: compact ? 0.92 : 0.24,
            mixBlendMode: compact ? "normal" : "screen",
            animation: compact ? undefined : "etFxBgDrift 12s ease-in-out infinite",
          }}
        />
      )}

      {/* Element-specific atmospheric animation */}
      {theme.id === "el_water" && (
        <>
          <svg
            className="et-anim"
            viewBox="0 0 400 40"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: "200%",
              height: compact ? 22 : 52,
              opacity: 0.4,
              animation: "etFxWave 5s linear infinite",
            }}
          >
            <path d="M0 18 Q50 4 100 18 T200 18 T300 18 T400 18 L400 40 L0 40 Z" fill="#06b6d4" />
          </svg>
          <svg
            className="et-anim"
            viewBox="0 0 400 40"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: "200%",
              height: compact ? 15 : 36,
              opacity: 0.32,
              animation: "etFxWave 3.6s linear reverse infinite",
            }}
          >
            <path d="M0 22 Q50 6 100 22 T200 22 T300 22 T400 22 L400 40 L0 40 Z" fill="#67e8f9" />
          </svg>
        </>
      )}

      {theme.id === "el_thunder" && (
        <svg
          className="et-anim"
          viewBox="0 0 240 160"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            animation: "etFxLightning 3.2s linear infinite",
          }}
        >
          <polyline
            points="40,0 72,38 56,54 96,96 82,112 118,160"
            fill="none"
            stroke="#fef08a"
            strokeWidth={compact ? 2.5 : 2}
            style={{ filter: "drop-shadow(0 0 8px #facc15)" }}
          />
          <polyline
            points="180,0 156,42 174,56 146,108"
            fill="none"
            stroke="#c084fc"
            strokeWidth="1.6"
            style={{ filter: "drop-shadow(0 0 8px #a855f7)" }}
          />
        </svg>
      )}

      {(theme.id === "el_galaxy" || theme.id === "ff_chrono") && (
        <span
          className="et-anim"
          style={{
            position: "absolute",
            top: compact ? 10 : 32,
            left: 0,
            width: compact ? 42 : 76,
            height: 2,
            borderRadius: 999,
            background: `linear-gradient(90deg, transparent, ${theme.particleColor}, ${theme.accent})`,
            boxShadow: `0 0 10px ${theme.accent}`,
            animation: "etFxComet 4.2s ease-out infinite",
          }}
        />
      )}

      {theme.id === "el_emerald" && (
        <div
          className="et-anim"
          style={{
            position: "absolute",
            inset: 0,
            width: "26%",
            background: "linear-gradient(90deg, transparent, rgba(57,255,20,0.34), transparent)",
            borderRight: "1.5px solid rgba(57,255,20,0.75)",
            animation: "etFxRadar 3.4s linear infinite",
          }}
        />
      )}

      {theme.id === "el_cyber" && (
        <>
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "linear-gradient(rgba(232,121,249,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.08) 1px, transparent 1px)",
              backgroundSize: compact ? "16px 16px" : "28px 28px",
            }}
          />
          <div
            className="et-anim"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              height: 3,
              background: "linear-gradient(90deg, #e879f9, #22d3ee, #e879f9)",
              boxShadow: "0 0 12px #22d3ee",
              animation: "etFxScanline 3s linear infinite",
            }}
          />
        </>
      )}

      {theme.id === "ff_hayato" && (
        <div
          className="et-anim"
          style={{
            position: "absolute",
            top: "-40%",
            left: 0,
            width: compact ? 14 : 26,
            height: "200%",
            background: "linear-gradient(90deg, transparent, rgba(253,230,138,0.85), rgba(244,63,94,0.8), transparent)",
            boxShadow: "0 0 22px #f43f5e",
            animation: "etFxSlash 3.8s ease-out infinite",
          }}
        />
      )}

      {theme.id === "ff_alok" && (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            bottom: 0,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 4,
            height: compact ? 24 : 54,
            opacity: compact ? 0.55 : 0.28,
          }}
        >
          {Array.from({ length: compact ? 10 : 16 }, (_, b) => (
            <span
              key={b}
              className="et-anim"
              style={{
                flex: 1,
                height: "100%",
                borderRadius: "4px 4px 0 0",
                background: b % 2 === 0 ? theme.accent : theme.accent2,
                transformOrigin: "bottom",
                animation: `etFxEq ${0.65 + (b % 5) * 0.14}s ease-in-out ${b * 0.08}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {theme.id === "el_spirit" &&
        [0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="et-anim"
            style={{
              position: "absolute",
              left: `${12 + i * 22}%`,
              top: `${16 + (i % 2) * 34}%`,
              width: compact ? 20 : 48,
              height: compact ? 20 : 48,
              borderRadius: 999,
              background: `radial-gradient(circle, ${i % 2 === 0 ? "rgba(94,234,212,0.55)" : "rgba(253,230,138,0.48)"} 0%, transparent 72%)`,
              animation: `etFxOrb ${3.4 + i * 0.6}s ease-in-out ${i * 0.5}s infinite`,
            }}
          />
        ))}

      {/* Universal drifting particles tailored per theme */}
      {Array.from({ length: count }, (_, i) => {
        const isFall =
          theme.id === "el_ice" ||
          theme.id === "frost_chibi" ||
          theme.id === "el_sakura" ||
          theme.id === "ff_wukong";
        const isStar = theme.id === "el_galaxy";
        const isBubble = theme.id === "el_water";
        const isPetal = theme.id === "el_sakura" || theme.id === "ff_wukong";
        const sz = isPetal ? (compact ? 6 : 9) : isBubble ? (compact ? 5 : 8) : compact ? 3.5 : 5;
        return (
          <span
            key={i}
            className="et-anim"
            style={{
              position: "absolute",
              left: `${(i * 19 + 7) % 94}%`,
              top: isStar ? `${(i * 23 + 9) % 86}%` : isFall ? "0%" : "82%",
              width: sz,
              height: isPetal ? sz * 0.6 : sz,
              borderRadius: isPetal ? "70% 20% 70% 20%" : 999,
              background: isBubble
                ? "rgba(207,250,254,0.22)"
                : isPetal && theme.id === "el_sakura"
                  ? "#f9a8d4"
                  : isPetal
                    ? "#4ade80"
                    : theme.particleColor,
              border: isBubble ? "1px solid rgba(207,250,254,0.75)" : undefined,
              boxShadow: isBubble ? undefined : `0 0 ${compact ? 6 : 10}px ${theme.accent}`,
              animation: isStar
                ? `etFxTwinkle ${1.8 + (i % 4) * 0.5}s ease-in-out ${i * 0.25}s infinite`
                : `${isFall ? fallAnim : riseAnim} ${2.8 + (i % 4) * 0.65}s ease-in-out ${i * 0.35}s infinite`,
            }}
          />
        );
      })}

      {/* Readability scrim for full chat wallpaper */}
      {!compact && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(4, 7, 10, 0.34)",
          }}
        />
      )}
    </div>
  );
}

export function ChatWallpaperLayer({ theme }: { theme: ChatTheme }) {
  if (theme.id === "none") return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 16,
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 0,
        border: `1px solid ${theme.accent}44`,
      }}
    >
      <AnimatedSceneFX theme={theme} compact={false} />
      <ChatDioramaCanvas themeId={theme.id} active wallpaper />
    </div>
  );
}

/**
 * Tiny animated runner sprite (3–4 distinct sprites flowing one after another across the typing bar!).
 * Uses crisp real 3D mini-character portraits for the 6 legends, or cute sleek elemental micro-sprites.
 */
function MiniFlowSprite({
  theme,
  slot,
  preview,
}: {
  theme: ChatTheme;
  slot: number;
  preview: boolean;
}) {
  const art = THEME_CHARACTER_ART[theme.id];
  const sz = preview ? 16 : 23;
  const actions = ACTION_PHASES[theme.id] || ACTION_PHASES.frost_chibi;
  const anims = ["etFlowParade", "etFlowBounce", "etFlowSpinDash", "etFlowGlide"];
  const animName = preview ? "etFlowParadePreview" : anims[slot % 4];
  const dur = preview ? 3.8 : 4.8 + (slot % 2) * 0.6;
  const delay = slot * (preview ? 0.95 : 1.18);

  return (
    <div
      className="et-anim"
      style={{
        position: "absolute",
        left: 0,
        top: "50%",
        marginTop: preview ? -9 : -14,
        display: "flex",
        alignItems: "center",
        gap: 3,
        animation: `${animName} ${dur}s ease-in-out ${delay}s infinite`,
        willChange: "transform, opacity",
        pointerEvents: "none",
      }}
    >
      {/* Trailing glow tail */}
      <span
        style={{
          width: preview ? 10 : 18,
          height: preview ? 2.5 : 3.5,
          borderRadius: 999,
          background: `linear-gradient(90deg, transparent, ${slot % 2 === 0 ? theme.accent : theme.accent2})`,
          boxShadow: `0 0 8px ${theme.accent}`,
        }}
      />
      {art ? (
        <span
          style={{
            width: sz,
            height: sz,
            borderRadius: 999,
            overflow: "hidden",
            border: `1.5px solid ${slot % 2 === 0 ? theme.accent : theme.accent2}`,
            boxShadow: `0 0 10px ${theme.cornerGlow}`,
            background: "#050708",
            flexShrink: 0,
          }}
        >
          <img
            src={art}
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: theme.id === "ff_kelly" ? "65% 20%" : "center 18%",
              display: "block",
            }}
          />
        </span>
      ) : (
        <span
          style={{
            width: sz,
            height: sz,
            borderRadius: slot % 2 === 0 ? 999 : 7,
            background: `radial-gradient(circle at 30% 30%, ${theme.particleColor}, ${slot % 2 === 0 ? theme.accent : theme.accent2})`,
            boxShadow: `0 0 10px ${theme.accent}`,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <ThemeMascot id={theme.id} size={Math.max(12, sz - 4)} />
        </span>
      )}
      {!preview && (
        <span
          style={{
            fontSize: 7.5,
            fontWeight: 900,
            color: theme.textAccent,
            background: "rgba(4,7,10,0.72)",
            padding: "1px 4px",
            borderRadius: 999,
            border: `1px solid ${theme.accent}44`,
            whiteSpace: "nowrap",
            lineHeight: 1.2,
          }}
        >
          {actions[slot % 4]}
        </span>
      )}
    </div>
  );
}

/**
 * Animated typing box idle takeover featuring curved organic frost/element edges creeping
 * inward from all 4 sides until filled, followed by a living miniature Canvas world
 * (skater leaving blade tracks, ice fisher catching fish, mini car with headlights, diver & snow/FX)!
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
  if (theme.id === "none") return null;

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
        transition: "opacity 220ms ease",
        zIndex: 2,
      }}
    >
      {active && (
        <ChatDioramaCanvas
          themeId={theme.id}
          active={active}
          instant={preview}
          compact={preview}
        />
      )}

      {!preview && (
        <div
          style={{
            position: "absolute",
            left: 11,
            top: 4,
            fontSize: 8.2,
            fontWeight: 900,
            color: theme.textAccent,
            letterSpacing: "0.03em",
            textShadow: "0 1px 6px rgba(0,0,0,0.95)",
            opacity: 0.78,
          }}
        >
          Tap to type
        </div>
      )}
    </div>
  );
}

/**
 * Clean luxury frame rim & subtle shimmer inside sent message bubbles — NEVER overlaps text/timestamps!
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
      {/* 2 cute animated anime chibi dolls ("putul") dancing along the TOP EDGE of the bubble */}
      <BubbleChibiPair themeId={theme.id} mine={mine} />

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
        {/* Curved elemental rim frost / energy hugging left & right bubble edges */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(ellipse at 0% 50%, ${theme.cornerGlow} 0%, transparent 48%), radial-gradient(ellipse at 100% 50%, ${theme.cornerGlow} 0%, transparent 48%)`,
            opacity: 0.34,
          }}
        />

        {/* Very soft corner character aura behind text */}
        {art && (
          <img
            src={art}
            alt=""
            style={{
              position: "absolute",
              right: mine ? -6 : undefined,
              left: mine ? undefined : -6,
              top: "-10%",
              width: "44%",
              height: "125%",
              objectFit: "cover",
              objectPosition: "center 18%",
              opacity: 0.16,
              mixBlendMode: "screen",
              maskImage: mine
                ? "linear-gradient(270deg, black 0%, transparent 90%)"
                : "linear-gradient(90deg, black 0%, transparent 90%)",
              WebkitMaskImage: mine
                ? "linear-gradient(270deg, black 0%, transparent 90%)"
                : "linear-gradient(90deg, black 0%, transparent 90%)",
            }}
          />
        )}

        {/* Metallic top accent rail */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${theme.accent}, ${theme.particleColor}, ${theme.accent2}, transparent)`,
            opacity: 0.9,
          }}
        />

        {/* Subtle glint sweep */}
        <div
          className="et-anim"
          style={{
            position: "absolute",
            inset: 0,
            width: "36%",
            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.11), transparent)",
            animation: "etFxSweep 5.8s ease-in-out infinite",
          }}
        />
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
        background: "rgba(2,5,8,0.88)",
        backdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(450px, 100%)",
          maxHeight: "88vh",
          display: "flex",
          flexDirection: "column",
          gap: 11,
          padding: 14,
          borderRadius: 20,
          background: "linear-gradient(165deg, #0d1518, #06090c)",
          border: "1px solid rgba(251,191,36,0.38)",
          boxShadow: "0 28px 70px rgba(0,0,0,0.92)",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexShrink: 0 }}>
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
                Animated Chat Themes
              </div>
              <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                16 unique mini worlds · 1–10 dynamic cast · authentic legends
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
            flexShrink: 0,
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

        {/* Properly sized scrollable Showcase Grid (NO clipping!) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gridAutoRows: "max-content",
            alignContent: "start",
            gap: 10,
            paddingRight: 2,
          }}
        >
          {list.map((t) => {
            const active = selectedId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelect(t.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  textAlign: "left",
                  padding: 0,
                  overflow: "hidden",
                  borderRadius: 15,
                  background: "#0a1014",
                  border: active ? `2px solid ${t.accent}` : "1px solid rgba(255,255,255,0.12)",
                  boxShadow: active ? t.glow : "0 8px 20px rgba(0,0,0,0.45)",
                  cursor: "pointer",
                  minWidth: 0,
                }}
              >
                {/* Tall Live Scene Preview */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: 92,
                    flexShrink: 0,
                    overflow: "hidden",
                  }}
                >
                  <AnimatedSceneFX theme={t} compact />
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(180deg, rgba(0,0,0,0.04) 35%, rgba(6,9,12,0.88) 100%)",
                    }}
                  />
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
                  <div style={{ position: "absolute", left: 8, right: 8, bottom: 6 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 900,
                        color: "#f8fafc",
                        textShadow: "0 1px 6px rgba(0,0,0,0.95)",
                        lineHeight: 1.2,
                      }}
                    >
                      {t.name}
                    </div>
                    <div style={{ fontSize: 9.2, color: t.textAccent, fontWeight: 700, lineHeight: 1.25 }}>
                      {t.category === "ff" ? "3D Legend" : t.category === "classic" ? "3D Classic" : "Live Element"}
                    </div>
                  </div>
                </div>

                {/* Live Mini Bubble + 4-Sprite Typing Flow Preview */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 8px 9px", width: "100%" }}>
                  <div
                    style={{
                      position: "relative",
                      marginTop: 9,
                      padding: "6px 8px 5px",
                      borderRadius: "10px 10px 3px 10px",
                      background: t.bubbleMineBg,
                      border: t.bubbleMineBorder,
                      fontSize: 9.5,
                      fontWeight: 800,
                      color: "#f8fafc",
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      overflow: "visible",
                    }}
                  >
                    <BubbleChibiPair themeId={t.id} mine compact />
                    <ThemeMascot id={t.id} size={14} />
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      GG squad!
                    </span>
                  </div>

                  <div
                    style={{
                      position: "relative",
                      height: 34,
                      width: "100%",
                      borderRadius: 12,
                      background: t.inputBg,
                      border: t.inputBorder,
                      overflow: "hidden",
                      flexShrink: 0,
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
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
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
            Apply Theme
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Download,
  FileArchive,
  FileImage,
  FileText,
  Pause,
  Play,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export function useAutoPauseAudio() {
  useEffect(() => {
    const onPlay = (e: Event) => {
      const cur = e.target as HTMLAudioElement | null;
      if (cur?.tagName !== "AUDIO") return;
      document.querySelectorAll("audio").forEach((a) => {
        if (a !== cur && !a.paused) a.pause();
      });
    };
    document.addEventListener("play", onPlay, true);
    return () => document.removeEventListener("play", onPlay, true);
  }, []);
}

const fmtSec = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}:${String(rem).padStart(2, "0")}`;
};

function makeBars(seed: string, count = 24): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= i * 131 + 17;
    h = Math.imul(h, 16777619);
    const val = Math.abs(h % 100);
    bars.push(28 + (val % 68));
  }
  return bars;
}

export function VoiceMessageBubble({
  src,
  durationSec,
  mine = false,
  compact = false,
  idKey,
}: {
  src: string;
  durationSec?: number;
  mine?: boolean;
  compact?: boolean;
  idKey?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [curTime, setCurTime] = useState(0);
  const [dur, setDur] = useState(durationSec || 0);
  const [rate, setRate] = useState<1 | 1.5 | 2>(1);

  const bars = useMemo(() => makeBars(idKey || src.slice(-36), compact ? 20 : 26), [idKey, src, compact]);
  const progress = dur > 0 ? Math.min(1, curTime / dur) : 0;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setCurTime(0);
    };
    const onTime = () => setCurTime(el.currentTime || 0);
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDur(el.duration);
    };
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    return () => {
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
    };
  }, [src]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.playbackRate = rate;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const seekTo = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el || !dur) return;
    const next = (idx / Math.max(1, bars.length - 1)) * dur;
    el.currentTime = next;
    setCurTime(next);
  };

  const cycleRate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: 1 | 1.5 | 2 = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const accent = mine ? "#6ee7b7" : "#38bdf8";
  const accentBg = mine ? "rgba(16,185,129,0.28)" : "rgba(14,165,233,0.24)";

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 9,
        padding: compact ? "6px 8px" : "8px 10px",
        borderRadius: 16,
        background: mine ? "rgba(5, 36, 25, 0.55)" : "rgba(12, 24, 34, 0.65)",
        border: `1px solid ${mine ? "rgba(52,211,153,0.34)" : "rgba(56,189,248,0.28)"}`,
        minWidth: compact ? 185 : 212,
        maxWidth: 270,
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" style={{ display: "none" }} />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        style={{
          width: compact ? 32 : 36,
          height: compact ? 32 : 36,
          borderRadius: 999,
          border: `1px solid ${accent}`,
          background: accentBg,
          color: accent,
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" style={{ marginLeft: 1.5 }} />}
      </button>

      <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2.5, height: compact ? 22 : 26 }}>
          {bars.map((h, idx) => {
            const active = idx / bars.length <= progress;
            return (
              <span
                key={idx}
                onClick={(e) => seekTo(e, idx)}
                style={{
                  flex: 1,
                  height: `${h}%`,
                  minWidth: 2.5,
                  borderRadius: 999,
                  background: active ? accent : "rgba(255,255,255,0.2)",
                  cursor: "pointer",
                  transition: "background 0.12s ease",
                }}
              />
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 9.5, color: "#cbd5e1", fontVariantNumeric: "tabular-nums" }}>
          <span>{playing || curTime > 0 ? `${fmtSec(curTime)} / ${fmtSec(dur)}` : fmtSec(dur)}</span>
          <button
            type="button"
            onClick={cycleRate}
            style={{
              padding: "1px 5px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.16)",
              background: "rgba(255,255,255,0.08)",
              color: accent,
              fontSize: 8.5,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            {rate}x
          </button>
        </div>
      </div>
    </div>
  );
}

export function FileMessageCard({
  url,
  name,
  sizeKb,
  isPreview = false,
  onRemove,
}: {
  url: string;
  name: string;
  sizeKb?: number;
  isPreview?: boolean;
  onRemove?: () => void;
}) {
  const ext = (name.split(".").pop() || "FILE").toUpperCase().slice(0, 4);
  const isArchive = ["ZIP", "RAR", "7Z", "TAR"].includes(ext);
  const isImg = ["PNG", "JPG", "JPEG", "WEBP", "GIF"].includes(ext);
  const badgeColor =
    ext === "PDF"
      ? { bg: "rgba(239,68,68,0.2)", fg: "#fca5a5", br: "rgba(248,113,113,0.45)" }
      : isArchive
        ? { bg: "rgba(245,158,11,0.2)", fg: "#fcd34d", br: "rgba(251,191,36,0.45)" }
        : isImg
          ? { bg: "rgba(16,185,129,0.2)", fg: "#6ee7b7", br: "rgba(52,211,153,0.45)" }
          : { bg: "rgba(56,189,248,0.18)", fg: "#7dd3fc", br: "rgba(56,189,248,0.4)" };

  const sizeLabel = sizeKb
    ? sizeKb >= 1024
      ? `${(sizeKb / 1024).toFixed(1)} MB`
      : `${sizeKb} KB`
    : "Attachment";

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 9,
        padding: "8px 10px",
        borderRadius: 14,
        background: "rgba(255,255,255,0.06)",
        border: `1px solid ${badgeColor.br}`,
        minWidth: 185,
        maxWidth: 270,
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          background: badgeColor.bg,
          border: `1px solid ${badgeColor.br}`,
          color: badgeColor.fg,
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        {isArchive ? <FileArchive size={17} /> : isImg ? <FileImage size={17} /> : <FileText size={17} />}
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 800,
            color: "#f8fafc",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {name || "Attachment"}
        </div>
        <div style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 700 }}>
          {ext} · {sizeLabel}
        </div>
      </div>

      {isPreview && onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          style={{
            width: 26,
            height: 26,
            borderRadius: 999,
            border: "1px solid rgba(248,113,113,0.4)",
            background: "rgba(239,68,68,0.18)",
            color: "#fca5a5",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <X size={13} />
        </button>
      ) : (
        <a
          href={url}
          download={name || "file"}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            width: 30,
            height: 30,
            borderRadius: 999,
            border: `1px solid ${badgeColor.br}`,
            background: badgeColor.bg,
            color: badgeColor.fg,
            display: "grid",
            placeItems: "center",
            textDecoration: "none",
            flexShrink: 0,
          }}
        >
          <Download size={14} />
        </a>
      )}
    </div>
  );
}

export function ImageLightbox({ url, onClose }: { url: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  if (!url) return null;
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1990,
        background: "rgba(2,6,4,0.94)",
        backdropFilter: "blur(8px)",
        display: "grid",
        gridTemplateRows: "auto 1fr auto",
        padding: 14,
        gap: 10,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button type="button" onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))} style={btnStyle}>
            <ZoomOut size={15} />
          </button>
          <span style={{ color: "#e2e8f0", fontSize: 12, fontWeight: 700 }}>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))} style={btnStyle}>
            <ZoomIn size={15} />
          </button>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <a href={url} download="esports-tread-photo.jpg" style={{ ...btnStyle, textDecoration: "none", color: "#6ee7b7" }}>
            <Download size={15} /> Save
          </a>
          <button type="button" onClick={onClose} style={btnStyle}>
            <X size={15} />
          </button>
        </div>
      </div>
      <div onClick={(e) => e.stopPropagation()} style={{ overflow: "auto", display: "grid", placeItems: "center" }}>
        <img
          src={url}
          alt=""
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: "center",
            maxWidth: "100%",
            maxHeight: "78vh",
            borderRadius: 14,
            transition: "transform 140ms ease",
          }}
        />
      </div>
      <small style={{ textAlign: "center", color: "#94a3b8" }}>Tap outside to close</small>
    </div>
  );
}

export function ChatUtilityBar({
  search,
  setSearch,
  muted,
  onToggleMute,
}: {
  search: string;
  setSearch: (v: string) => void;
  muted: boolean;
  onToggleMute: () => void;
}) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <Search
          size={13}
          style={{
            position: "absolute",
            left: 10,
            top: "50%",
            transform: "translateY(-50%)",
            color: "#64748b",
            pointerEvents: "none",
          }}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search messages, ID, pass..."
          style={{
            width: "100%",
            padding: "6px 26px 6px 28px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(7,13,10,0.88)",
            color: "#f8fafc",
            fontSize: 11,
          }}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 0,
              display: "grid",
              placeItems: "center",
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onToggleMute}
        title={muted ? "Alerts muted" : "Alerts on"}
        style={{
          padding: "6px 9px",
          borderRadius: 999,
          border: `1px solid ${muted ? "rgba(248,113,113,0.45)" : "rgba(52,211,153,0.34)"}`,
          background: muted ? "rgba(239,68,68,0.16)" : "rgba(16,185,129,0.1)",
          color: muted ? "#fca5a5" : "#6ee7b7",
          fontSize: 10,
          fontWeight: 800,
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        {muted ? <BellOff size={12} /> : <Bell size={12} />}
      </button>
    </div>
  );
}

const btnStyle = {
  padding: "6px 10px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(18,28,22,0.95)",
  color: "#f8fafc",
  fontSize: 11,
  fontWeight: 800,
  cursor: "pointer" as const,
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
};
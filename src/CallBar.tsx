import { useEffect, useRef, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  ShieldCheck,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { db } from "./firebase";
import {
  joinCallRoom,
  leaveCallDoc,
  syncCallParticipant,
  watchGroupCall,
  type CallMode,
  type CallSession,
  type GroupCallDoc,
  type RemotePeerMedia,
} from "./staffCall";

function formatDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function StreamVideo({
  stream,
  muted = false,
  mirror = false,
  contain = false,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirror?: boolean;
  contain?: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.srcObject = stream;
    if (stream) ref.current.play().catch(() => {});
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      style={{
        width: "100%",
        height: "100%",
        objectFit: contain ? "contain" : "cover",
        transform: mirror ? "scaleX(-1)" : undefined,
        background: "#040806",
      }}
    />
  );
}

function AvatarCircle({
  name,
  avatar,
  size = 64,
  speaking = false,
  muted = false,
}: {
  name: string;
  avatar?: string;
  size?: number;
  speaking?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        padding: 2.5,
        background: speaking
          ? "conic-gradient(#39ff14, #38bdf8, #fde047, #39ff14)"
          : muted
            ? "rgba(248,113,113,0.45)"
            : "linear-gradient(135deg, rgba(16,185,129,0.5), rgba(14,165,233,0.4))",
        boxShadow: speaking
          ? "0 0 0 4px rgba(57,255,20,0.22), 0 0 28px rgba(57,255,20,0.75)"
          : muted
            ? "none"
            : "0 0 18px rgba(16,185,129,0.28)",
        transition: "box-shadow 0.16s ease, transform 0.16s ease",
        transform: speaking ? "scale(1.06)" : "scale(1)",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 999,
          overflow: "hidden",
          background: "linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)",
          color: "#03110c",
          fontSize: Math.round(size * 0.38),
          fontWeight: 900,
          display: "grid",
          placeItems: "center",
        }}
      >
        {avatar ? (
          <img
            src={avatar}
            alt={name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          (name || "U")[0]?.toUpperCase()
        )}
      </div>
    </div>
  );
}

export default function CallBar({
  scope,
  peerId,
  name,
  role,
  avatar = "",
  title,
  compact = false,
}: {
  scope: string;
  peerId: string;
  name: string;
  role: string;
  avatar?: string;
  title?: string;
  compact?: boolean;
}) {
  const [callDoc, setCallDoc] = useState<GroupCallDoc>({});
  const [inCall, setInCall] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [noiseCancel, setNoiseCancel] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerMedia[]>([]);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});
  const [peerVolumes, setPeerVolumes] = useState<Record<string, number>>({});
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [fullScreenKey, setFullScreenKey] = useState<string | null>(null);
  const [fitContain, setFitContain] = useState<boolean>(true);
  const [isNativeFs, setIsNativeFs] = useState<boolean>(false);
  const [avatarDir, setAvatarDir] = useState<Record<string, string>>({});
  const [elapsed, setElapsed] = useState(0);
  const [callErr, setCallErr] = useState("");
  const [joining, setJoining] = useState(false);

  const sessionRef = useRef<CallSession | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const docRef = useRef<GroupCallDoc>({});
  docRef.current = callDoc;

  const participants = Object.entries(callDoc.participants || {}).map(([id, p]) => ({
    id,
    ...p,
    resolvedAvatar: p.avatar || avatarDir[id.toLowerCase()] || avatarDir[(p.name || "").toLowerCase()] || (id === peerId ? avatar : ""),
  }));

  const displayTitle =
    title ||
    (scope.startsWith("team-")
      ? "SQUAD CALL"
      : scope.startsWith("staff")
        ? "STAFF CALL"
        : scope.startsWith("support-")
          ? "SUPPORT CALL"
          : scope.startsWith("dm-")
            ? "DIRECT CALL"
            : scope.startsWith("grp-")
              ? "GROUP CALL"
              : "ROOM CALL");

  // Load user avatars map once so every participant shows their profile photo
  useEffect(() => {
    getDocs(collection(db, "users"))
      .then((snap) => {
        const map: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as Record<string, any>;
          const pic = String(data.pic || data.avatar || data.photoURL || "");
          if (!pic) return;
          map[d.id.toLowerCase()] = pic;
          if (data.name) map[String(data.name).toLowerCase()] = pic;
          if (data.email) map[String(data.email).toLowerCase()] = pic;
        });
        setAvatarDir(map);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsub = watchGroupCall(setCallDoc, scope);
    return () => {
      unsub();
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      sessionRef.current?.stop();
      sessionRef.current = null;
      audioStreamRef.current = null;
      void leaveCallDoc(peerId, docRef.current, scope);
    };
  }, [scope, peerId]);

  // Active speaker detection using Web Audio AnalyserNode for local & remote audio streams
  useEffect(() => {
    if (!inCall) {
      setSpeakingMap({});
      return;
    }
    let ctx: AudioContext | null = null;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) ctx = new Ctx();
    } catch {
      return;
    }
    if (!ctx) return;

    type Meter = { id: string; analyser: AnalyserNode; buf: Uint8Array<ArrayBuffer> };
    const meters: Meter[] = [];

    const addMeter = (id: string, stream: MediaStream | null) => {
      if (!stream || !stream.getAudioTracks().some((t) => t.readyState === "live")) return;
      try {
        const src = ctx!.createMediaStreamSource(stream);
        const analyser = ctx!.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.5;
        src.connect(analyser);
        meters.push({ id, analyser, buf: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) });
      } catch {
        // skip unsupported stream
      }
    };

    addMeter(peerId, audioStreamRef.current);
    remotePeers.forEach((p) => addMeter(p.id, p.stream));

    const timer = window.setInterval(() => {
      const next: Record<string, boolean> = {};
      for (const m of meters) {
        if (m.id === peerId && muted) {
          next[m.id] = false;
          continue;
        }
        m.analyser.getByteFrequencyData(m.buf);
        let sum = 0;
        for (let i = 0; i < m.buf.length; i++) sum += m.buf[i];
        const avg = m.buf.length ? sum / m.buf.length : 0;
        next[m.id] = avg > 16;
      }
      setSpeakingMap(next);
    }, 140);

    return () => {
      window.clearInterval(timer);
      ctx?.close().catch(() => {});
    };
  }, [inCall, muted, peerId, remotePeers]);

  useEffect(() => {
    if (!inCall) {
      setElapsed(0);
      return;
    }
    const base = callDoc.startedAt && callDoc.startedAt > 0 ? callDoc.startedAt : Date.now();
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - base) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [inCall, callDoc.startedAt]);

  useEffect(() => {
    if (!callErr) return;
    const t = window.setTimeout(() => setCallErr(""), 3500);
    return () => window.clearTimeout(t);
  }, [callErr]);

  const stopScreenTracks = async (syncBack = true) => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);

    const camTrack = camStreamRef.current?.getVideoTracks().find((t) => t.readyState === "live") || null;
    if (sessionRef.current) {
      await sessionRef.current.replaceOrAddVideoTrack(camTrack, camStreamRef.current || new MediaStream());
    }
    setLocalVideoStream(camTrack && camStreamRef.current ? camStreamRef.current : null);
    if (syncBack) {
      await syncCallParticipant(peerId, docRef.current, { screenSharing: false, cameraOn: Boolean(camTrack) }, scope);
    }
  };

  const toggleNativeFullscreen = async (el?: HTMLElement | null) => {
    const target = el || stageRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
        setIsNativeFs(false);
      } else if (target && target.requestFullscreen) {
        await target.requestFullscreen();
        setIsNativeFs(true);
      } else {
        setIsNativeFs((prev) => !prev);
      }
    } catch {
      setIsNativeFs((prev) => !prev);
    }
  };

  useEffect(() => {
    const onFs = () => setIsNativeFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const startCall = async (mode: CallMode, shareImmediately = false) => {
    if (joining || inCall) return;
    setJoining(true);
    setCallErr("");
    let preScreen: MediaStream | null = null;
    try {
      // Capture screen share IMMEDIATELY inside user gesture before any Firestore/audio awaits
      if (shareImmediately) {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          setCallErr("Screen sharing is not supported on this browser/device.");
          return;
        }
        try {
          preScreen = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 24, max: 30 } },
            audio: false,
          });
        } catch {
          setCallErr("Screen share was cancelled or denied.");
          return;
        }
      }

      sessionRef.current?.stop();
      const myPic = avatar || avatarDir[peerId.toLowerCase()] || avatarDir[(name || "").toLowerCase()] || "";
      const joined = await joinCallRoom(
        peerId,
        name,
        role,
        callDoc,
        scope,
        mode,
        setRemotePeers,
        myPic,
        preScreen
      );
      if (!joined) {
        preScreen?.getTracks().forEach((t) => t.stop());
        setCallErr("Microphone permission required to start call.");
        return;
      }
      sessionRef.current = joined.session;
      audioStreamRef.current = joined.stream;
      if (preScreen) {
        const sTrack = preScreen.getVideoTracks()[0];
        screenStreamRef.current = preScreen;
        camStreamRef.current = null;
        if (sTrack) {
          sTrack.onended = () => {
            void stopScreenTracks(true);
          };
        }
        setScreenSharing(Boolean(sTrack));
        setCameraOn(false);
        setLocalVideoStream(sTrack ? preScreen : null);
      } else {
        camStreamRef.current = joined.videoStream;
        const hasCam = Boolean(joined.videoStream?.getVideoTracks().length);
        setCameraOn(hasCam);
        setScreenSharing(false);
        setLocalVideoStream(hasCam ? joined.videoStream : null);
      }
      setMuted(false);
      setNoiseCancel(true);
      setInCall(true);
      setMinimized(false);
    } catch {
      preScreen?.getTracks().forEach((t) => t.stop());
      setCallErr("Could not connect call. Please try again.");
    } finally {
      setJoining(false);
    }
  };

  const toggleScreenShareInternal = async (forceOn?: boolean) => {
    if (!sessionRef.current) return;
    if (screenSharing && !forceOn) {
      await stopScreenTracks(true);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCallErr("Screen sharing is not supported on this browser/device.");
      return;
    }
    try {
      const disp = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 24, max: 30 } },
        audio: false,
      });
      const track = disp.getVideoTracks()[0];
      if (!track) return;
      screenStreamRef.current = disp;
      track.onended = () => {
        void stopScreenTracks(true);
      };
      await sessionRef.current.replaceOrAddVideoTrack(track, disp);
      setScreenSharing(true);
      setLocalVideoStream(disp);
      await syncCallParticipant(peerId, docRef.current, { screenSharing: true }, scope);
    } catch {
      setCallErr("Screen share was cancelled or denied.");
    }
  };

  const toggleCamera = async () => {
    if (!sessionRef.current) return;
    setCallErr("");
    if (cameraOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCameraOn(false);
      if (!screenSharing) {
        await sessionRef.current.replaceOrAddVideoTrack(null, new MediaStream());
        setLocalVideoStream(null);
      }
      await syncCallParticipant(peerId, docRef.current, { cameraOn: false }, scope);
      return;
    }
    try {
      const vid = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } },
      });
      const track = vid.getVideoTracks()[0];
      if (!track) return;
      camStreamRef.current = vid;
      setCameraOn(true);
      if (!screenSharing) {
        await sessionRef.current.replaceOrAddVideoTrack(track, vid);
        setLocalVideoStream(vid);
      }
      await syncCallParticipant(peerId, docRef.current, { cameraOn: true }, scope);
    } catch {
      setCallErr("Camera permission denied or unavailable.");
    }
  };

  const toggleMute = async () => {
    const next = !muted;
    audioStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
    await syncCallParticipant(peerId, docRef.current, { muted: next }, scope);
  };

  const toggleNoiseCancellation = async () => {
    const next = !noiseCancel;
    const ok = await sessionRef.current?.setNoiseCancellation(next);
    setNoiseCancel(next);
    if (!ok) {
      setCallErr(`Noise cancellation ${next ? "ON" : "OFF"} (browser default used).`);
    }
  };

  const handlePeerVolumeChange = (id: string, valPct: number) => {
    const clampedPct = Math.max(0, Math.min(200, valPct));
    setPeerVolumes((prev) => ({ ...prev, [id]: clampedPct }));
    sessionRef.current?.setPeerVolume(id, clampedPct / 100);
  };

  const leaveCall = async () => {
    await stopScreenTracks(false);
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    sessionRef.current?.stop();
    sessionRef.current = null;
    audioStreamRef.current = null;
    setLocalVideoStream(null);
    setRemotePeers([]);
    setSpeakingMap({});
    setSelectedPeerId(null);
    setFullScreenKey(null);
    setInCall(false);
    setMinimized(false);
    setMuted(false);
    setCameraOn(false);
    setScreenSharing(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    await leaveCallDoc(peerId, docRef.current, scope);
  };

  const activeRemoteVideos = remotePeers.filter((p) => p.hasVideo && p.videoStream);
  const hasAnyVideo = Boolean(localVideoStream) || activeRemoteVideos.length > 0;
  const anyScreen = screenSharing || participants.some((p) => p.screenSharing);
  const selectedPeer = selectedPeerId ? participants.find((p) => p.id === selectedPeerId) : null;
  const selectedVol = selectedPeerId ? (peerVolumes[selectedPeerId] ?? 100) : 100;
  const fsRemote = fullScreenKey && fullScreenKey !== "__local__"
    ? activeRemoteVideos.find((p) => p.id === fullScreenKey) || null
    : null;
  const fsLocal = fullScreenKey === "__local__" && localVideoStream ? localVideoStream : null;

  const iconBtn = (bg: string, border: string, color: string, size = 36) => ({
    width: size,
    height: size,
    borderRadius: 999,
    border: `1px solid ${border}`,
    background: bg,
    color,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    flexShrink: 0,
    transition: "transform 0.14s ease, opacity 0.14s ease",
  });

  const displayParticipants = participants.length
    ? participants
    : [
        {
          id: peerId,
          name,
          role,
          muted,
          cameraOn,
          screenSharing,
          at: Date.now(),
          resolvedAvatar: avatar || avatarDir[peerId.toLowerCase()] || "",
        },
      ];

  return (
    <>
      {/* Sleek Messenger-Style Call Header Bar */}
      <div
        style={{
          display: "grid",
          gap: 6,
          padding: compact ? "7px 10px" : "9px 12px",
          borderRadius: 16,
          background:
            "linear-gradient(135deg, rgba(8, 30, 22, 0.96) 0%, rgba(7, 20, 32, 0.96) 100%)",
          border: `1px solid ${participants.length ? "rgba(52, 211, 153, 0.45)" : "rgba(56, 189, 248, 0.24)"}`,
          boxShadow: participants.length ? "0 0 18px rgba(16,185,129,0.16)" : "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              {participants.length > 0 ? (
                participants.slice(0, 4).map((p, idx) => {
                  const speaking = Boolean(speakingMap[p.id]);
                  return (
                    <div key={p.id} style={{ marginLeft: idx === 0 ? 0 : -8, zIndex: speaking ? 5 : 1 }}>
                      <AvatarCircle
                        name={p.name}
                        avatar={p.resolvedAvatar}
                        size={28}
                        speaking={speaking}
                        muted={p.muted}
                      />
                    </div>
                  );
                })
              ) : (
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    background: "rgba(16,185,129,0.14)",
                    border: "1px solid rgba(52,211,153,0.34)",
                    color: "#6ee7b7",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Phone size={14} />
                </div>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: "#f8fafc", fontSize: compact ? 11 : 12, fontWeight: 900, letterSpacing: "0.04em" }}>
                {displayTitle}
              </div>
              {(inCall || participants.length > 0) && (
                <div style={{ color: "#6ee7b7", fontSize: 9.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {inCall
                    ? `Connected · ${formatDur(elapsed)}${noiseCancel ? " · NC ON" : ""}`
                    : `${participants.length} live${anyScreen ? " · Screen sharing" : ""}`}
                </div>
              )}
            </div>
          </div>

          {!inCall ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                disabled={joining}
                onClick={() => startCall("audio", false)}
                title="Voice Call"
                style={iconBtn(
                  "linear-gradient(135deg, rgba(16,185,129,0.28), rgba(5,150,105,0.24))",
                  "rgba(52,211,153,0.55)",
                  "#6ee7b7",
                  compact ? 32 : 35
                )}
              >
                <Phone size={compact ? 14 : 15} />
              </button>
              <button
                type="button"
                disabled={joining}
                onClick={() => startCall("video", false)}
                title="Video Call"
                style={iconBtn(
                  "linear-gradient(135deg, rgba(14,165,233,0.28), rgba(99,102,241,0.22))",
                  "rgba(56,189,248,0.55)",
                  "#7dd3fc",
                  compact ? 32 : 35
                )}
              >
                <Video size={compact ? 14 : 15} />
              </button>
              <button
                type="button"
                disabled={joining}
                onClick={() => startCall("audio", true)}
                title="Share Screen"
                style={iconBtn(
                  "linear-gradient(135deg, rgba(245,158,11,0.22), rgba(234,179,8,0.16))",
                  "rgba(251,191,36,0.48)",
                  "#fde047",
                  compact ? 32 : 35
                )}
              >
                <MonitorUp size={compact ? 14 : 15} />
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? "Unmute" : "Mute"}
                style={iconBtn(
                  muted ? "rgba(239,68,68,0.25)" : "rgba(255,255,255,0.08)",
                  muted ? "rgba(248,113,113,0.55)" : "rgba(255,255,255,0.18)",
                  muted ? "#fca5a5" : "#f8fafc",
                  32
                )}
              >
                {muted ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
              <button
                type="button"
                onClick={() => setMinimized(false)}
                title="Open Call Stage"
                style={iconBtn("rgba(16,185,129,0.2)", "rgba(52,211,153,0.5)", "#6ee7b7", 32)}
              >
                <Maximize2 size={14} />
              </button>
              <button
                type="button"
                onClick={leaveCall}
                title="End Call"
                style={iconBtn("#dc2626", "rgba(248,113,113,0.7)", "#fff", 32)}
              >
                <PhoneOff size={14} />
              </button>
            </div>
          )}
        </div>

        {callErr && (
          <div style={{ fontSize: 10, color: "#fca5a5", padding: "4px 8px", borderRadius: 8, background: "rgba(239,68,68,0.16)" }}>
            {callErr}
          </div>
        )}
      </div>

      {/* Full-Screen Messenger-Grade Active Call Stage */}
      {inCall && !minimized && (
        <div
          ref={stageRef}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1950,
            display: "grid",
            gridTemplateRows: "auto 1fr auto",
            background:
              "radial-gradient(circle at top, rgba(16,185,129,0.24), transparent 40%), radial-gradient(circle at bottom, rgba(14,165,233,0.18), transparent 44%), #050a08",
            color: "#f8fafc",
            padding: "16px 14px 24px",
          }}
        >
          {/* Stage Top Bar */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: "0.04em", color: "#f8fafc" }}>
                {displayTitle}
              </div>
              <div style={{ fontSize: 11, color: "#6ee7b7", fontWeight: 700, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span style={{ width: 7, height: 7, borderRadius: 999, background: "#34d399" }} />
                {formatDur(elapsed)} · {displayParticipants.length} in call
                <span style={{ color: noiseCancel ? "#39ff14" : "#94a3b8" }}>
                  · NC {noiseCancel ? "ON" : "OFF"}
                </span>
                {screenSharing && <span style={{ color: "#fde047" }}>· Sharing screen</span>}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() => toggleNativeFullscreen()}
                title={isNativeFs ? "Exit Fullscreen" : "Fullscreen"}
                style={{
                  padding: "7px 10px",
                  borderRadius: 999,
                  border: "1px solid rgba(56,189,248,0.45)",
                  background: "rgba(14,165,233,0.14)",
                  color: "#7dd3fc",
                  fontSize: 11,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  cursor: "pointer",
                }}
              >
                {isNativeFs ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                <span>{isNativeFs ? "Exit" : "Full"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "rgba(255,255,255,0.08)",
                  color: "#f8fafc",
                  fontSize: 11,
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Minimize2 size={14} /> Chat
              </button>
            </div>
          </div>

          {/* Center Video / Audio Grid */}
          <div
            style={{
              minHeight: 0,
              display: "grid",
              alignContent: "center",
              justifyItems: "center",
              gap: 14,
              padding: "16px 0",
              overflowY: "auto",
            }}
          >
            {hasAnyVideo && (
              <div
                style={{
                  width: "min(860px, 100%)",
                  display: "grid",
                  gridTemplateColumns:
                    activeRemoteVideos.length + (localVideoStream ? 1 : 0) > 1
                      ? "repeat(auto-fit, minmax(220px, 1fr))"
                      : "1fr",
                  gap: 12,
                }}
              >
                {activeRemoteVideos.map((peer) => {
                  const info = participants.find((p) => p.id === peer.id);
                  const speaking = Boolean(speakingMap[peer.id]);
                  return (
                    <div
                      key={peer.id}
                      onClick={() => setSelectedPeerId(peer.id)}
                      style={{
                        position: "relative",
                        aspectRatio: info?.screenSharing ? "16 / 9" : "4 / 3",
                        borderRadius: 20,
                        overflow: "hidden",
                        cursor: "pointer",
                        border: speaking ? "2.5px solid #39ff14" : "1.5px solid rgba(56,189,248,0.45)",
                        boxShadow: speaking ? "0 0 26px rgba(57,255,20,0.5)" : "none",
                        background: "#040806",
                      }}
                    >
                      <StreamVideo stream={peer.videoStream} muted contain={Boolean(info?.screenSharing)} />
                      <button
                        type="button"
                        title="Full Screen Video"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFitContain(Boolean(info?.screenSharing));
                          setFullScreenKey(peer.id);
                        }}
                        style={{
                          position: "absolute",
                          top: 8,
                          right: 8,
                          width: 32,
                          height: 32,
                          borderRadius: 999,
                          border: "1px solid rgba(255,255,255,0.32)",
                          background: "rgba(0,0,0,0.62)",
                          color: "#fff",
                          display: "grid",
                          placeItems: "center",
                          cursor: "pointer",
                        }}
                      >
                        <Maximize2 size={14} />
                      </button>
                      <div
                        style={{
                          position: "absolute",
                          left: 10,
                          bottom: 10,
                          padding: "4px 10px",
                          borderRadius: 999,
                          background: "rgba(0,0,0,0.72)",
                          color: speaking ? "#39ff14" : "#f8fafc",
                          fontSize: 11,
                          fontWeight: 800,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        {info?.name || "Member"} {info?.screenSharing ? "· Screen" : ""} · 🔊 {peerVolumes[peer.id] ?? 100}%
                      </div>
                    </div>
                  );
                })}
                {localVideoStream && (
                  <div
                    style={{
                      position: "relative",
                      aspectRatio: screenSharing ? "16 / 9" : "4 / 3",
                      borderRadius: 20,
                      overflow: "hidden",
                      border: speakingMap[peerId]
                        ? "2.5px solid #39ff14"
                        : `1.5px solid ${screenSharing ? "rgba(251,191,36,0.55)" : "rgba(52,211,153,0.55)"}`,
                      boxShadow: speakingMap[peerId] ? "0 0 24px rgba(57,255,20,0.45)" : "none",
                      background: "#040806",
                    }}
                  >
                    <StreamVideo stream={localVideoStream} muted mirror={!screenSharing} contain={screenSharing} />
                    <button
                      type="button"
                      title="Full Screen Video"
                      onClick={() => {
                        setFitContain(screenSharing);
                        setFullScreenKey("__local__");
                      }}
                      style={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        width: 32,
                        height: 32,
                        borderRadius: 999,
                        border: "1px solid rgba(255,255,255,0.32)",
                        background: "rgba(0,0,0,0.62)",
                        color: "#fff",
                        display: "grid",
                        placeItems: "center",
                        cursor: "pointer",
                      }}
                    >
                      <Maximize2 size={14} />
                    </button>
                    <div
                      style={{
                        position: "absolute",
                        left: 10,
                        bottom: 10,
                        padding: "4px 10px",
                        borderRadius: 999,
                        background: "rgba(0,0,0,0.72)",
                        color: screenSharing ? "#fde047" : "#6ee7b7",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      You {screenSharing ? "· Sharing Screen" : "· Camera"}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Always show participant avatar cards with live speaker lighting + tap for volume */}
            <div
              style={{
                width: "min(860px, 100%)",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 14,
              }}
            >
              {displayParticipants.map((p) => {
                const isMe = p.id === peerId;
                const speaking = Boolean(speakingMap[p.id]);
                const vol = peerVolumes[p.id] ?? 100;
                const isSelected = selectedPeerId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => !isMe && setSelectedPeerId(isSelected ? null : p.id)}
                    style={{
                      width: hasAnyVideo ? 104 : 132,
                      padding: hasAnyVideo ? "10px 8px" : "16px 10px",
                      borderRadius: 22,
                      background: speaking
                        ? "linear-gradient(160deg, rgba(57,255,20,0.18), rgba(14,165,233,0.12))"
                        : "rgba(255,255,255,0.05)",
                      border: speaking
                        ? "2px solid #39ff14"
                        : isSelected
                          ? "1.5px solid #38bdf8"
                          : `1px solid ${p.muted ? "rgba(248,113,113,0.35)" : "rgba(52,211,153,0.32)"}`,
                      boxShadow: speaking
                        ? "0 0 28px rgba(57,255,20,0.45), inset 0 0 14px rgba(57,255,20,0.16)"
                        : "none",
                      display: "grid",
                      justifyItems: "center",
                      gap: 7,
                      cursor: isMe ? "default" : "pointer",
                      transition: "all 0.16s ease",
                      color: "#f8fafc",
                    }}
                  >
                    <AvatarCircle
                      name={p.name}
                      avatar={p.resolvedAvatar}
                      size={hasAnyVideo ? 46 : 70}
                      speaking={speaking}
                      muted={p.muted}
                    />
                    <div style={{ fontSize: hasAnyVideo ? 10.5 : 12, fontWeight: 800, textAlign: "center", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {isMe ? "You" : p.name}
                    </div>
                    <div style={{ fontSize: 9, color: speaking ? "#39ff14" : p.muted ? "#fca5a5" : "#6ee7b7", fontWeight: 900, textTransform: "uppercase" }}>
                      {speaking ? "Speaking..." : p.muted ? "Muted" : isMe ? (p.role || "You") : `🔊 ${vol}%`}
                    </div>
                  </button>
                );
              })}
            </div>

            {!hasAnyVideo && displayParticipants.length > 1 && (
              <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                Tip: কারও প্রোফাইলে ক্লিক করে তার সাউন্ড কমাতে বা বাড়াতে পারবেন।
              </div>
            )}

            {/* Selected Participant Per-User Volume Slider Card */}
            {selectedPeer && selectedPeer.id !== peerId && (
              <div
                style={{
                  width: "min(360px, 95%)",
                  padding: "12px 14px",
                  borderRadius: 18,
                  background: "rgba(9, 18, 15, 0.96)",
                  border: "1px solid rgba(56,189,248,0.48)",
                  boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
                  display: "grid",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <AvatarCircle name={selectedPeer.name} avatar={selectedPeer.resolvedAvatar} size={32} speaking={Boolean(speakingMap[selectedPeer.id])} />
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 900 }}>{selectedPeer.name}</div>
                      <div style={{ fontSize: 10, color: "#7dd3fc", fontWeight: 700 }}>
                        User Volume: {selectedVol}%
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    style={{ width: 26, height: 26, borderRadius: 999, border: "none", background: "rgba(255,255,255,0.1)", color: "#e2e8f0", cursor: "pointer", display: "grid", placeItems: "center" }}
                  >
                    <X size={13} />
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => handlePeerVolumeChange(selectedPeer.id, selectedVol === 0 ? 100 : 0)}
                    style={iconBtn("rgba(255,255,255,0.08)", "rgba(255,255,255,0.18)", selectedVol === 0 ? "#fca5a5" : "#6ee7b7", 30)}
                  >
                    {selectedVol === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={5}
                    value={selectedVol}
                    onChange={(e) => handlePeerVolumeChange(selectedPeer.id, Number(e.target.value))}
                    style={{ flex: 1, accentColor: "#39ff14", cursor: "pointer" }}
                  />
                  <button
                    type="button"
                    onClick={() => handlePeerVolumeChange(selectedPeer.id, 100)}
                    style={{ padding: "4px 8px", borderRadius: 8, border: "1px solid rgba(57,255,20,0.35)", background: "rgba(57,255,20,0.1)", color: "#86efac", fontSize: 10, fontWeight: 800, cursor: "pointer" }}
                  >
                    100%
                  </button>
                </div>
              </div>
            )}

            {callErr && (
              <div style={{ padding: "8px 14px", borderRadius: 12, background: "rgba(239,68,68,0.22)", border: "1px solid rgba(248,113,113,0.45)", color: "#fecaca", fontSize: 11.5, fontWeight: 700 }}>
                {callErr}
              </div>
            )}
          </div>

          {/* Messenger Bottom Circular Control Dock */}
          <div
            style={{
              justifySelf: "center",
              display: "flex",
              alignItems: "center",
              gap: 11,
              padding: "11px 16px",
              borderRadius: 999,
              background: "rgba(10, 18, 15, 0.92)",
              border: "1px solid rgba(255,255,255,0.14)",
              boxShadow: "0 18px 40px rgba(0,0,0,0.65)",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? "Unmute" : "Mute"}
              style={iconBtn(
                muted ? "rgba(239,68,68,0.28)" : "rgba(255,255,255,0.12)",
                muted ? "rgba(248,113,113,0.6)" : "rgba(255,255,255,0.22)",
                muted ? "#fecaca" : "#f8fafc",
                48
              )}
            >
              {muted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>

            <button
              type="button"
              onClick={toggleNoiseCancellation}
              title={noiseCancel ? "Noise Cancellation ON (Click to turn OFF)" : "Noise Cancellation OFF (Click to turn ON)"}
              style={{
                height: 48,
                padding: "0 12px",
                borderRadius: 999,
                border: `1px solid ${noiseCancel ? "rgba(57,255,20,0.65)" : "rgba(255,255,255,0.2)"}`,
                background: noiseCancel ? "rgba(57,255,20,0.18)" : "rgba(255,255,255,0.08)",
                color: noiseCancel ? "#39ff14" : "#94a3b8",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                fontSize: 10,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              <ShieldCheck size={16} />
              <span>{noiseCancel ? "NC ON" : "NC OFF"}</span>
            </button>

            <button
              type="button"
              onClick={toggleCamera}
              title={cameraOn ? "Turn off camera" : "Turn on camera"}
              style={iconBtn(
                cameraOn ? "rgba(14,165,233,0.34)" : "rgba(255,255,255,0.12)",
                cameraOn ? "rgba(56,189,248,0.68)" : "rgba(255,255,255,0.22)",
                cameraOn ? "#e0f2fe" : "#f8fafc",
                48
              )}
            >
              {cameraOn ? <Video size={20} /> : <VideoOff size={20} />}
            </button>

            <button
              type="button"
              onClick={() => toggleScreenShareInternal()}
              title={screenSharing ? "Stop sharing screen" : "Share screen"}
              style={iconBtn(
                screenSharing ? "rgba(245,158,11,0.34)" : "rgba(255,255,255,0.12)",
                screenSharing ? "rgba(251,191,36,0.72)" : "rgba(255,255,255,0.22)",
                screenSharing ? "#fef08a" : "#f8fafc",
                48
              )}
            >
              {screenSharing ? <MonitorOff size={20} /> : <MonitorUp size={20} />}
            </button>

            <button
              type="button"
              onClick={leaveCall}
              title="End call"
              style={iconBtn("#dc2626", "rgba(248,113,113,0.8)", "#fff", 52)}
            >
              <PhoneOff size={22} />
            </button>
          </div>
        </div>
      )}

      {/* Dedicated Edge-to-Edge Full-Screen Video / Screen Share Viewer */}
      {inCall && (fsRemote?.videoStream || fsLocal) && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2150,
            background: "#000",
            display: "grid",
            gridTemplateRows: "1fr auto",
          }}
        >
          <div style={{ position: "relative", width: "100%", height: "100%", minHeight: 0 }}>
            <StreamVideo
              stream={fsLocal || fsRemote?.videoStream || null}
              muted
              mirror={Boolean(fsLocal && !screenSharing)}
              contain={fitContain}
            />
            <div
              style={{
                position: "absolute",
                top: 14,
                left: 14,
                right: 14,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "rgba(0,0,0,0.68)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "#f8fafc",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                {fsLocal
                  ? `You ${screenSharing ? "· Screen Share" : "· Camera"}`
                  : `${participants.find((p) => p.id === fsRemote?.id)?.name || "Member"} ${
                      participants.find((p) => p.id === fsRemote?.id)?.screenSharing ? "· Screen Share" : "· Camera"
                    }`}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setFitContain((v) => !v)}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 999,
                    border: "1px solid rgba(56,189,248,0.5)",
                    background: "rgba(0,0,0,0.7)",
                    color: "#7dd3fc",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {fitContain ? "Zoom" : "Fit"}
                </button>
                <button
                  type="button"
                  onClick={() => setFullScreenKey(null)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.3)",
                    background: "rgba(0,0,0,0.75)",
                    color: "#fff",
                    fontSize: 11,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    cursor: "pointer",
                  }}
                >
                  <Minimize2 size={13} /> Exit Full
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 12,
              padding: "12px 16px 20px",
              background: "rgba(5,10,8,0.92)",
              borderTop: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <button
              type="button"
              onClick={toggleMute}
              style={iconBtn(
                muted ? "rgba(239,68,68,0.3)" : "rgba(255,255,255,0.12)",
                muted ? "rgba(248,113,113,0.6)" : "rgba(255,255,255,0.22)",
                muted ? "#fecaca" : "#fff",
                44
              )}
            >
              {muted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button
              type="button"
              onClick={toggleCamera}
              style={iconBtn(
                cameraOn ? "rgba(14,165,233,0.34)" : "rgba(255,255,255,0.12)",
                cameraOn ? "rgba(56,189,248,0.68)" : "rgba(255,255,255,0.22)",
                cameraOn ? "#e0f2fe" : "#fff",
                44
              )}
            >
              {cameraOn ? <Video size={18} /> : <VideoOff size={18} />}
            </button>
            <button
              type="button"
              onClick={() => toggleScreenShareInternal()}
              style={iconBtn(
                screenSharing ? "rgba(245,158,11,0.34)" : "rgba(255,255,255,0.12)",
                screenSharing ? "rgba(251,191,36,0.72)" : "rgba(255,255,255,0.22)",
                screenSharing ? "#fef08a" : "#fff",
                44
              )}
            >
              {screenSharing ? <MonitorOff size={18} /> : <MonitorUp size={18} />}
            </button>
            <button
              type="button"
              onClick={leaveCall}
              style={iconBtn("#dc2626", "rgba(248,113,113,0.8)", "#fff", 46)}
            >
              <PhoneOff size={19} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

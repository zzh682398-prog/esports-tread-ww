import { addDoc, collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";

export type CallMode = "audio" | "video";
export type CallPart = {
  name: string;
  role: string;
  avatar?: string;
  muted?: boolean;
  cameraOn?: boolean;
  screenSharing?: boolean;
  at: number;
};
export type GroupCallDoc = {
  active?: boolean;
  mode?: CallMode;
  hostName?: string;
  startedAt?: number;
  participants?: Record<string, CallPart>;
};

export type RemotePeerMedia = {
  id: string;
  stream: MediaStream;
  hasVideo: boolean;
};

export type CallSession = {
  connectExisting: (parts: Record<string, CallPart>) => Promise<void>;
  replaceOrAddVideoTrack: (track: MediaStreamTrack | null, ownerStream: MediaStream) => Promise<void>;
  setLocalVideoTrack: (track: MediaStreamTrack | null) => void;
  getAudioStream: () => MediaStream;
  setPeerVolume: (peerId: string, volume: number) => void;
  setNoiseCancellation: (enabled: boolean) => Promise<boolean>;
  stop: () => void;
};

const ICE: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const callRef = (scope = "staffRoom") => doc(db, "callRooms", scope);
const sigCol = (scope = "staffRoom") => collection(db, "callRooms", scope, "signals");

export const watchGroupCall = (cb: (d: GroupCallDoc) => void, scope = "staffRoom") =>
  onSnapshot(
    callRef(scope),
    (s) => cb(s.exists() ? (s.data() as GroupCallDoc) : {}),
    () => cb({})
  );

export const syncCallParticipant = async (
  peerId: string,
  cur: GroupCallDoc,
  patch: Partial<CallPart>,
  scope = "staffRoom"
) => {
  if (!cur.participants?.[peerId]) return;
  await setDoc(
    callRef(scope),
    {
      participants: {
        ...cur.participants,
        [peerId]: { ...cur.participants[peerId], ...patch },
      },
    },
    { merge: true }
  ).catch(() => {});
};

export const syncCallMute = async (
  peerId: string,
  cur: GroupCallDoc,
  muted: boolean,
  scope = "staffRoom"
) => syncCallParticipant(peerId, cur, { muted }, scope);

export const leaveCallDoc = async (peerId: string, cur: GroupCallDoc, scope = "staffRoom") => {
  const next = { ...(cur.participants || {}) };
  delete next[peerId];
  const hasAny = Object.keys(next).length > 0;
  await setDoc(
    callRef(scope),
    {
      active: hasAny,
      startedAt: hasAny ? cur.startedAt || Date.now() : 0,
      participants: next,
      at: Date.now(),
    },
    { merge: true }
  ).catch(() => {});
};

export function createCallSession(
  myId: string,
  audioStream: MediaStream,
  scope = "staffRoom",
  initialVideoTrack: MediaStreamTrack | null = null,
  onRemoteMedia?: (peers: RemotePeerMedia[]) => void
): CallSession {
  const peers = new Map<string, RTCPeerConnection>();
  const audios = new Map<string, HTMLAudioElement>();
  const peerVolumes = new Map<string, number>();
  const gainNodes = new Map<string, GainNode>();
  const remoteStreams = new Map<string, MediaStream>();
  let audioCtx: AudioContext | null = null;
  let currentVideoTrack: MediaStreamTrack | null = initialVideoTrack;

  const ensureAudioCtx = () => {
    if (audioCtx) return audioCtx;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    } catch {
      audioCtx = null;
    }
    return audioCtx;
  };

  const applyPeerVolume = (peerId: string, vol: number) => {
    const clamped = Math.max(0, Math.min(2, vol));
    peerVolumes.set(peerId, clamped);
    const gn = gainNodes.get(peerId);
    const el = audios.get(peerId);
    if (gn) {
      gn.gain.value = clamped;
      if (el) el.muted = true;
    } else if (el) {
      el.muted = clamped === 0;
      el.volume = Math.min(1, clamped);
    }
  };

  const attachAudioOutput = (otherId: string, stream: MediaStream) => {
    let el = audios.get(otherId);
    if (!el) {
      el = document.createElement("audio");
      el.autoplay = true;
      (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audios.set(otherId, el);
    }
    el.srcObject = stream;

    const initialVol = peerVolumes.get(otherId) ?? 1;
    // Try Web Audio GainNode for smooth 0-200% boost; fall back to HTMLAudioElement.volume
    if (!gainNodes.has(otherId)) {
      try {
        const ctx = ensureAudioCtx();
        if (ctx && stream.getAudioTracks().length > 0) {
          if (ctx.state === "suspended") ctx.resume().catch(() => {});
          const src = ctx.createMediaStreamSource(stream);
          const gain = ctx.createGain();
          gain.gain.value = initialVol;
          src.connect(gain);
          gain.connect(ctx.destination);
          gainNodes.set(otherId, gain);
          el.muted = true;
        } else {
          el.volume = Math.min(1, initialVol);
        }
      } catch {
        el.volume = Math.min(1, initialVol);
      }
    } else {
      applyPeerVolume(otherId, initialVol);
    }

    el.play().catch(() => {});
  };

  const emitRemote = () => {
    if (!onRemoteMedia) return;
    const list: RemotePeerMedia[] = [];
    remoteStreams.forEach((stream, id) => {
      const hasVideo = stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled);
      list.push({ id, stream, hasVideo });
    });
    onRemoteMedia(list);
  };

  const renegotiate = async (otherId: string, pc: RTCPeerConnection) => {
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await addDoc(sigCol(scope), {
        from: myId,
        to: otherId,
        sdp: pc.localDescription?.toJSON(),
        at: Date.now(),
      });
    } catch {
      // ignore closed pc races
    }
  };

  const makePc = (otherId: string) => {
    const existing = peers.get(otherId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE);
    audioStream.getAudioTracks().forEach((tr) => pc.addTrack(tr, audioStream));
    if (currentVideoTrack) {
      pc.addTrack(currentVideoTrack, new MediaStream([currentVideoTrack]));
    }

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      remoteStreams.set(otherId, stream);
      ev.track.onended = () => emitRemote();
      ev.track.onmute = () => emitRemote();
      ev.track.onunmute = () => emitRemote();

      if (ev.track.kind === "audio") {
        attachAudioOutput(otherId, stream);
      }
      emitRemote();
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        addDoc(sigCol(scope), {
          from: myId,
          to: otherId,
          candidate: ev.candidate.toJSON(),
          at: Date.now(),
        }).catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        remoteStreams.delete(otherId);
        gainNodes.delete(otherId);
        emitRemote();
      }
    };

    peers.set(otherId, pc);
    return pc;
  };

  const connectExisting = async (parts: Record<string, CallPart>) => {
    for (const id of Object.keys(parts)) {
      if (id === myId) continue;
      const pc = makePc(id);
      await renegotiate(id, pc);
    }
  };

  const replaceOrAddVideoTrack = async (track: MediaStreamTrack | null, ownerStream: MediaStream) => {
    currentVideoTrack = track;
    for (const [otherId, pc] of peers.entries()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) {
        await sender.replaceTrack(track).catch(() => {});
      } else if (track) {
        try {
          pc.addTrack(track, ownerStream);
          await renegotiate(otherId, pc);
        } catch {
          // ignore track errors on closing peer
        }
      }
    }
  };

  const setNoiseCancellation = async (enabled: boolean): Promise<boolean> => {
    const track = audioStream.getAudioTracks()[0];
    if (!track || typeof track.applyConstraints !== "function") return false;
    try {
      await track.applyConstraints({
        noiseSuppression: enabled,
        echoCancellation: enabled,
        autoGainControl: true,
      });
      return true;
    } catch {
      return false;
    }
  };

  const unsub = onSnapshot(
    sigCol(scope),
    async (snap) => {
      for (const ch of snap.docChanges()) {
        if (ch.type !== "added") continue;
        const signal = ch.doc.data() as {
          to?: string;
          from?: string;
          sdp?: RTCSessionDescriptionInit;
          candidate?: RTCIceCandidateInit;
        };
        if (signal.to !== myId || !signal.from || signal.from === myId) continue;
        const pc = makePc(signal.from);
        try {
          if (signal.sdp) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            if (signal.sdp.type === "offer") {
              await pc.setLocalDescription(await pc.createAnswer());
              await addDoc(sigCol(scope), {
                from: myId,
                to: signal.from,
                sdp: pc.localDescription?.toJSON(),
                at: Date.now(),
              });
            }
          } else if (signal.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
          }
        } catch {
          // ignore transient signaling race
        }
        await deleteDoc(ch.doc.ref).catch(() => {});
      }
    },
    () => {}
  );

  return {
    connectExisting,
    replaceOrAddVideoTrack,
    setLocalVideoTrack: (track) => {
      currentVideoTrack = track;
    },
    getAudioStream: () => audioStream,
    setPeerVolume: applyPeerVolume,
    setNoiseCancellation,
    stop: () => {
      unsub();
      peers.forEach((p) => p.close());
      peers.clear();
      audios.forEach((a) => {
        a.pause();
        a.srcObject = null;
        a.remove();
      });
      audios.clear();
      gainNodes.clear();
      peerVolumes.clear();
      remoteStreams.clear();
      audioCtx?.close().catch(() => {});
      audioCtx = null;
      audioStream.getTracks().forEach((t) => t.stop());
      currentVideoTrack?.stop();
    },
  };
}

export const joinCallRoom = async (
  peerId: string,
  name: string,
  role: string,
  cur: GroupCallDoc,
  scope = "staffRoom",
  mode: CallMode = "audio",
  onRemoteMedia?: (peers: RemotePeerMedia[]) => void,
  avatar = ""
) => {
  const audioStream = await navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    .catch(() => null);
  if (!audioStream) return null;

  let videoStream: MediaStream | null = null;
  if (mode === "video") {
    videoStream = await navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } } })
      .catch(() => null);
  }

  const videoTrack = videoStream?.getVideoTracks()[0] || null;
  const now = Date.now();
  const nextParts: Record<string, CallPart> = {
    ...(cur.participants || {}),
    [peerId]: {
      name,
      role,
      avatar: avatar || "",
      muted: false,
      cameraOn: Boolean(videoTrack),
      screenSharing: false,
      at: now,
    },
  };

  await setDoc(
    callRef(scope),
    {
      active: true,
      mode: cur.active ? cur.mode || mode : mode,
      hostName: cur.hostName || name,
      startedAt: cur.active && cur.startedAt ? cur.startedAt : now,
      participants: nextParts,
      at: now,
    },
    { merge: true }
  );

  const session = createCallSession(peerId, audioStream, scope, videoTrack, onRemoteMedia);
  await session.connectExisting(cur.participants || {});
  return { stream: audioStream, videoStream, session };
};

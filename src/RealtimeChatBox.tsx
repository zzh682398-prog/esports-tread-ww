import { useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  type DocumentSnapshot,
} from "firebase/firestore";
import {
  Check,
  CheckCheck,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Pin,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { db } from "./firebase";
import { useAuthGate } from "./AuthGate";
import { ROLE_RING, type ChatMsg } from "./chatOverlayTypes";
import {
  ChatUtilityBar,
  FileMessageCard,
  ImageLightbox,
  useAutoPauseAudio,
  VoiceMessageBubble,
} from "./chatMediaTools";
import { uploadChatBlob } from "./chatStorageUpload";
import {
  getChatTheme,
  loadLocalChatTheme,
  saveUserChatTheme,
  syncLoadChatTheme,
  type ChatThemeId,
} from "./chatThemes";
import {
  ChatBubbleDecor,
  ChatIdleStage,
  ChatThemePickerModal,
  ChatThemeStyles,
  ChatWallpaperLayer,
  ThemeMascot,
} from "./ChatFrameArt";

export type MentionEntry = { name: string; role: string; logo?: string };

type Props = {
  basePath: string;
  meKey: string;
  meName: string;
  avatar: string;
  role: string;
  canSend: boolean;
  isStaff: boolean;
  fullPage?: boolean;
  isOwnerViewer?: boolean;
  readOnlyNote?: string;
  quickReplies?: string[];
  mentionDirectory?: MentionEntry[];
  onAfterSend?: () => void;
  onAfterDelete?: (msg: ChatMsg) => void;
  onUnread?: (n: number) => void;
};

const EMOJIS = ["👍", "🔥", "❤️", "✅"];
const DEFAULT_QUICK = ["ID?", "Pass?", "Ready", "Join Room"];
const fmtDT = (at?: number) => {
  if (!at) return "";
  const d = new Date(at);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const timeStr = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (sameDay) return timeStr;
  const dateStr = d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
  return `${dateStr}, ${timeStr}`;
};
const safeKeyOf = (k?: string) => String(k || "anon").trim().toLowerCase().replace(/[^a-zA-Z0-9_-]/g, "_");
const previewLabel = (opts: { text?: string; mediaKind?: string; fileName?: string }) => {
  const t = String(opts.text || "").trim();
  if (t) return t.slice(0, 120);
  if (opts.mediaKind === "audio") return "Voice message";
  if (opts.mediaKind === "image") return "Photo";
  if (opts.mediaKind === "file") return opts.fileName || "Attachment";
  return "";
};
const fmtRecTime = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const toUrl = (b: Blob) =>
  new Promise<string>((r) => {
    const f = new FileReader();
    f.onload = () => r(String(f.result || ""));
    f.readAsDataURL(b);
  });

async function compressTo150Kb(file: File): Promise<{ blob: Blob; url: string; kb: number }> {
  const bmp = await createImageBitmap(file);
  let best: { blob: Blob; url: string; kb: number } | null = null;
  for (const maxSide of [1024, 800, 640, 512]) {
    const sc = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * sc));
    c.height = Math.max(1, Math.round(bmp.height * sc));
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.76, 0.62, 0.5, 0.38]) {
      const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (!b) continue;
      const kb = Math.max(1, Math.round(b.size / 1024));
      const url = await toUrl(b);
      if (!best || kb < best.kb) best = { blob: b, url, kb };
      if (kb <= 155) {
        bmp.close?.();
        return { blob: b, url, kb };
      }
    }
  }
  bmp.close?.();
  return best || { blob: file, url: await toUrl(file), kb: Math.max(1, Math.round(file.size / 1024)) };
}

export default function RealtimeChatBox({
  basePath,
  meKey,
  meName,
  avatar,
  role,
  canSend,
  isStaff,
  fullPage = false,
  isOwnerViewer = false,
  readOnlyNote,
  quickReplies,
  mentionDirectory,
  onAfterSend,
  onAfterDelete,
  onUnread,
}: Props) {
  useAutoPauseAudio();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(`bd_mute_${basePath}`) === "1";
    } catch {
      return false;
    }
  });
  const [draftImg, setDraftImg] = useState<{ blob: Blob; url: string; kb: number } | null>(null);
  const [draftAudio, setDraftAudio] = useState<{ blob: Blob; url: string; sec: number; kb: number } | null>(null);
  const [draftFile, setDraftFile] = useState<{ blob: Blob; url: string; name: string; kb: number } | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recLevels, setRecLevels] = useState<number[]>(Array.from({ length: 18 }, () => 25));
  const [reply, setReply] = useState<ChatMsg | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [popupMsg, setPopupMsg] = useState<ChatMsg | null>(null);
  const [seenModalMsg, setSeenModalMsg] = useState<ChatMsg | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState("");
  const [typing, setTyping] = useState<string[]>([]);
  const [queue, setQueue] = useState<ChatMsg[]>([]);
  const [errText, setErrText] = useState("");
  const { requireAuth } = useAuthGate();
  const [themeId, setThemeId] = useState<ChatThemeId>(() => loadLocalChatTheme(meKey));
  const [plusOpen, setPlusOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [idleAway, setIdleAway] = useState(true);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const tTimer = useRef<number | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recChunks = useRef<Blob[]>([]);
  const recStart = useRef(0);
  const recModeRef = useRef<"preview" | "send" | "cancel">("preview");
  const recTimerRef = useRef<number | null>(null);
  const recRafRef = useRef<number | null>(null);
  const recAudioCtxRef = useRef<AudioContext | null>(null);

  const canSeeDeleted = isOwnerViewer || role.toLowerCase() === "owner";
  const quickList = quickReplies || DEFAULT_QUICK;

  const safeReadKey = useMemo(() => safeKeyOf(meKey), [meKey]);
  const { msgCol, metaDoc, typingCol, threadDoc, isInboxThread } = useMemo(() => {
    const segs = basePath.split("/").filter(Boolean);
    const root = segs[0] || "chats";
    const rest = segs.slice(1);
    const isInbox = (root === "directChats" || root === "groupChats") && rest.length === 1;
    return {
      msgCol: collection(db, root, ...rest, "messages"),
      metaDoc: doc(db, root, ...rest, "meta", meKey || "anon"),
      typingCol: collection(db, root, ...rest, "typing"),
      threadDoc: isInbox ? doc(db, root, rest[0]) : null,
      isInboxThread: isInbox,
    };
  }, [basePath, meKey]);
  const lastSyncedAtRef = useRef(0);

  const cleanupRecVisuals = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recRafRef.current) {
      window.cancelAnimationFrame(recRafRef.current);
      recRafRef.current = null;
    }
    recAudioCtxRef.current?.close().catch(() => {});
    recAudioCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecVisuals();
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    try {
      setMuted(localStorage.getItem(`bd_mute_${basePath}`) === "1");
    } catch {
      // ignore storage errors
    }
  }, [basePath]);

  useEffect(() => {
    setThemeId(loadLocalChatTheme(meKey));
    let cancelled = false;
    syncLoadChatTheme(meKey).then((remote) => {
      if (!cancelled && remote) setThemeId(remote);
    });
    return () => {
      cancelled = true;
    };
  }, [meKey]);

  const activeTheme = useMemo(() => getChatTheme(themeId), [themeId]);

  const scheduleIdleStage = (ms = 3200) => {
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      setIdleAway(true);
    }, ms);
  };

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, []);

  const handleSelectTheme = (nextId: ChatThemeId) => {
    setThemeId(nextId);
    void saveUserChatTheme(meKey, nextId);
  };

  const showIdleOverlay =
    activeTheme.id !== "none" && !text.trim() && (!inputFocused || idleAway);

  const toggleMute = () =>
    setMuted((m) => {
      const n = !m;
      try {
        localStorage.setItem(`bd_mute_${basePath}`, n ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      if (n) onUnread?.(0);
      return n;
    });

  useEffect(() => {
    const readStamp = Date.now();
    onUnread?.(0);
    const markThreadRead = (stamp: number) => {
      setDoc(metaDoc, { lastReadAt: stamp, name: meName }, { merge: true }).catch(() => {});
      if (isInboxThread && threadDoc) {
        setDoc(threadDoc, { lastReadBy: { [safeReadKey]: stamp } }, { merge: true }).catch(() => {});
      }
    };
    markThreadRead(readStamp);
    const u1 = onSnapshot(
      query(msgCol, orderBy("at", "desc"), limit(40)),
      (s) => {
        const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMsg, "id">) })).reverse();
        setMsgs(rows);
        setCursor(s.docs[s.docs.length - 1] || null);
        const unreadCount = rows.filter((r) => (r.at || 0) > readStamp && r.senderKey !== meKey).length;
        onUnread?.(muted ? 0 : unreadCount);
        const latestVisible = [...rows].reverse().find((r) => !r.deleted && r.senderKey !== "system");
        if (isInboxThread && threadDoc && latestVisible && (latestVisible.at || 0) > lastSyncedAtRef.current) {
          lastSyncedAtRef.current = latestVisible.at || 0;
          setDoc(
            threadDoc,
            {
              lastMsg: previewLabel({
                text: latestVisible.text,
                mediaKind: latestVisible.mediaKind || (latestVisible.audioUrl ? "audio" : latestVisible.imgUrl ? "image" : latestVisible.fileUrl ? "file" : "none"),
                fileName: latestVisible.fileName,
              }),
              lastMsgKind: latestVisible.mediaKind || (latestVisible.audioUrl ? "audio" : latestVisible.imgUrl ? "image" : latestVisible.fileUrl ? "file" : "text"),
              lastMsgAt: latestVisible.at || Date.now(),
              lastMsgSenderKey: latestVisible.senderKey || "",
              lastMsgSenderName: latestVisible.sender || "",
              lastReadBy: { [safeReadKey]: Math.max(Date.now(), latestVisible.at || 0) },
            },
            { merge: true }
          ).catch(() => {});
        } else if (isInboxThread && threadDoc && rows.length > 0) {
          setDoc(threadDoc, { lastReadBy: { [safeReadKey]: Date.now() } }, { merge: true }).catch(() => {});
        }
        rows.forEach((r) => {
          if (r.senderKey !== meKey && !r.deleted && r.senderKey !== "system" && !(r.seenBy || []).includes(meKey)) {
            updateDoc(doc(msgCol, r.id), {
              status: "seen",
              seenBy: arrayUnion(meKey),
              [`seenDetails.${meKey}`]: { key: meKey, name: meName, at: Date.now() },
            }).catch(() => {});
          }
        });
        requestAnimationFrame(() => {
          if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
        });
      },
      () => setErrText("Chat connection interrupted.")
    );
    const u2 = onSnapshot(
      typingCol,
      (s) =>
        setTyping(
          s.docs
            .filter((d) => d.id !== meKey && Date.now() - (d.data().at || 0) < 3500)
            .map((d) => d.data().name || d.id)
        ),
      () => {}
    );
    return () => {
      u1();
      u2();
    };
  }, [basePath, meKey, muted, msgCol, metaDoc, typingCol, meName, threadDoc, isInboxThread, safeReadKey]);

  const loadOlder = async () => {
    if (!cursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const snap = await getDocs(query(msgCol, orderBy("at", "desc"), startAfter(cursor), limit(25)));
      if (!snap.empty) {
        setMsgs((p) => [...snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMsg, "id">) })).reverse(), ...p]);
        setCursor(snap.docs[snap.docs.length - 1]);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  const pulseTyping = () => {
    if (!canSend) return;
    setDoc(doc(typingCol, meKey || "anon"), { name: meName, at: Date.now() }, { merge: true }).catch(() => {});
    if (tTimer.current) window.clearTimeout(tTimer.current);
    tTimer.current = window.setTimeout(
      () => setDoc(doc(typingCol, meKey || "anon"), { name: meName, at: 0 }, { merge: true }).catch(() => {}),
      2600
    );
  };

  const sendPayload = async (opts: {
    cleanText: string;
    img?: { blob: Blob; url: string; kb: number } | null;
    audio?: { blob: Blob; url: string; sec: number; kb: number } | null;
    file?: { blob: Blob; url: string; name: string; kb: number } | null;
    retryMsg?: ChatMsg;
  }) => {
    if (!requireAuth("Sign in or create an account to send messages.")) return;
    if (!canSend) return;
    setErrText("");
    const isRetry = Boolean(opts.retryMsg);
    const clean = opts.cleanText.trim();
    let imgUrl = isRetry ? opts.retryMsg?.imgUrl || "" : opts.img?.url || "";
    let audioUrl = isRetry ? opts.retryMsg?.audioUrl || "" : opts.audio?.url || "";
    let fileUrl = isRetry ? opts.retryMsg?.fileUrl || "" : opts.file?.url || "";
    if (!clean && !imgUrl && !audioUrl && !fileUrl) return;

    const now = Date.now();
    if (!isRetry && opts.img) {
      imgUrl = (await uploadChatBlob(`chat/${basePath}/${now}_${meKey}.jpg`, opts.img.blob, opts.img.url)).url;
    }
    if (!isRetry && opts.audio) {
      audioUrl = (await uploadChatBlob(`chat/${basePath}/${now}_${meKey}.webm`, opts.audio.blob, opts.audio.url)).url;
    }
    if (!isRetry && opts.file) {
      fileUrl = (
        await uploadChatBlob(
          `chat/${basePath}/${now}_${meKey}_${encodeURIComponent(opts.file.name)}`,
          opts.file.blob,
          opts.file.url
        )
      ).url;
    }

    const payload: Record<string, unknown> = {
      sender: meName || "Player",
      senderKey: meKey || "anon",
      avatar: avatar || "",
      role: role || "user",
      text: clean,
      mediaKind: audioUrl ? "audio" : imgUrl ? "image" : fileUrl ? "file" : "none",
      imgUrl,
      thumbUrl: imgUrl,
      audioUrl,
      fileUrl,
      fileName: isRetry ? opts.retryMsg?.fileName || "Attachment" : opts.file?.name || "",
      audioSec: isRetry ? opts.retryMsg?.audioSec || 0 : opts.audio?.sec || 0,
      sizeKb: isRetry ? opts.retryMsg?.sizeKb || 0 : opts.img?.kb || opts.audio?.kb || opts.file?.kb || 0,
      status: "sent",
      at: now,
      serverAt: serverTimestamp(),
      reactions: {},
      seenBy: [meKey || "anon"],
      seenDetails: { [meKey || "anon"]: { key: meKey || "anon", name: meName || "Player", at: now } },
      chatTheme: themeId,
    };
    if (reply && !isRetry) {
      payload.replyTo = {
        id: reply.id,
        sender: reply.sender,
        text:
          reply.text ||
          (reply.mediaKind === "audio"
            ? "Voice message"
            : reply.mediaKind === "file"
              ? reply.fileName || "File"
              : "Photo"),
      };
    }

    try {
      if (editId && !isRetry) {
        await updateDoc(doc(msgCol, editId), { text: clean, edited: true });
        setEditId(null);
      } else {
        await addDoc(msgCol, payload);
      }
      if (isRetry && opts.retryMsg) setQueue((q) => q.filter((x) => x.id !== opts.retryMsg!.id));
      if (!opts.audio || opts.audio === draftAudio) setDraftAudio(null);
      if (!opts.img || opts.img === draftImg) setDraftImg(null);
      if (!opts.file || opts.file === draftFile) setDraftFile(null);
      setText("");
      setReply(null);
      setPopupMsg(null);
      const sentStamp = Date.now();
      setDoc(metaDoc, { lastReadAt: sentStamp }, { merge: true }).catch(() => {});
      if (isInboxThread && threadDoc && !(editId && !isRetry)) {
        const mKind = String(payload.mediaKind || "none");
        lastSyncedAtRef.current = now;
        setDoc(
          threadDoc,
          {
            lastMsg: previewLabel({
              text: clean,
              mediaKind: mKind,
              fileName: String(payload.fileName || ""),
            }),
            lastMsgKind: mKind === "none" ? "text" : mKind,
            lastMsgAt: now,
            lastMsgSenderKey: meKey || "anon",
            lastMsgSenderName: meName || "Player",
            lastReadBy: { [safeReadKey]: Math.max(sentStamp, now) },
          },
          { merge: true }
        ).catch(() => {});
      }
      onAfterSend?.();
    } catch (e: unknown) {
      const err = e as { code?: string };
      setErrText(err?.code || "Send failed");
      const local: ChatMsg = {
        id: isRetry && opts.retryMsg ? opts.retryMsg.id : `q_${now}`,
        sender: meName,
        senderKey: meKey,
        avatar,
        role,
        text: clean,
        imgUrl,
        audioUrl,
        fileUrl,
        fileName: opts.file?.name || "",
        audioSec: opts.audio?.sec || 0,
        status: "sending",
        at: now,
        pending: true,
        failed: true,
      };
      setQueue((q) => [...q.filter((x) => x.id !== local.id), local]);
    }
  };

  const send = (raw?: string | ChatMsg) => {
    if (typeof raw === "object" && raw !== null) {
      return sendPayload({ cleanText: raw.text || "", retryMsg: raw });
    }
    return sendPayload({
      cleanText: typeof raw === "string" ? raw : text,
      img: draftImg,
      audio: draftAudio,
      file: draftFile,
    });
  };

  const startRecording = async () => {
    if (!canSend || recording) return;
    setErrText("");
    setDraftAudio(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      recStreamRef.current = stream;
      const mr = new MediaRecorder(stream);
      recChunks.current = [];
      recStart.current = Date.now();
      recModeRef.current = "preview";

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunks.current.push(ev.data);
      };
      mr.onstop = async () => {
        cleanupRecVisuals();
        stream.getTracks().forEach((tr) => tr.stop());
        recStreamRef.current = null;
        setRecording(false);
        const mode = recModeRef.current;
        setRecSeconds(0);
        if (mode === "cancel") return;

        const b = new Blob(recChunks.current, { type: mr.mimeType || "audio/webm" });
        const kb = Math.max(1, Math.round(b.size / 1024));
        const sec = Math.max(1, Math.round((Date.now() - recStart.current) / 1000));
        if (kb > 650) {
          setErrText("Voice too long (keep under ~25s)");
          return;
        }
        const url = await toUrl(b);
        const audioObj = { blob: b, url, sec, kb };
        if (mode === "send") {
          void sendPayload({ cleanText: "", audio: audioObj });
        } else {
          setDraftAudio(audioObj);
        }
      };

      // Live audio waveform bars via Web Audio API
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          const srcNode = ctx.createMediaStreamSource(stream);
          srcNode.connect(analyser);
          recAudioCtxRef.current = ctx;
          const freq = new Uint8Array(analyser.frequencyBinCount);
          const loop = () => {
            analyser.getByteFrequencyData(freq);
            const next = Array.from({ length: 18 }, (_, idx) => {
              const v = freq[idx % freq.length] || 0;
              return Math.max(18, Math.min(100, Math.round((v / 255) * 100)));
            });
            setRecLevels(next);
            recRafRef.current = window.requestAnimationFrame(loop);
          };
          recRafRef.current = window.requestAnimationFrame(loop);
        }
      } catch {
        // Fallback static bars if AnalyserNode fails
      }

      recRef.current = mr;
      mr.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds(Math.floor((Date.now() - recStart.current) / 1000));
      }, 400);
    } catch {
      setErrText("Mic permission denied");
    }
  };

  const stopRecording = (mode: "preview" | "send" | "cancel") => {
    recModeRef.current = mode;
    if (recRef.current && recRef.current.state !== "inactive") {
      recRef.current.stop();
    } else {
      cleanupRecVisuals();
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
      setRecording(false);
    }
  };

  const softDelete = async (m: ChatMsg) => {
    try {
      await updateDoc(doc(msgCol, m.id), {
        deleted: true,
        deletedAt: Date.now(),
        deletedBy: meKey || "anon",
        deletedByName: meName || "User",
      });
      onAfterDelete?.(m);
    } catch {
      setErrText("Could not delete message.");
    } finally {
      setPopupMsg(null);
    }
  };

  const toggleReact = async (m: ChatMsg, e: string) => {
    const cur = m.reactions?.[e] || [];
    await updateDoc(doc(msgCol, m.id), {
      reactions: { ...(m.reactions || {}), [e]: cur.includes(meKey) ? cur.filter((x) => x !== meKey) : [...cur, meKey] },
    }).catch(() => {});
    setPopupMsg(null);
  };

  const mMatch = mentionDirectory?.length ? text.match(/(?:^|\s)@([a-zA-Z0-9_.\s-]*)$/) : null;
  const mentions =
    mMatch && mentionDirectory
      ? mentionDirectory.filter((s) => s.name.toLowerCase().includes(mMatch[1].trim().toLowerCase())).slice(0, 5)
      : [];

  const qLow = search.trim().toLowerCase();
  const visible = [...msgs, ...queue].filter((m) => {
    if (!qLow) return true;
    const matchText = (m.text || "").toLowerCase().includes(qLow) || m.sender.toLowerCase().includes(qLow);
    return m.deleted && !canSeeDeleted ? false : matchText;
  });
  const pinned = msgs.find((m) => m.pinned && !m.deleted);
  const seenList = Object.values(seenModalMsg?.seenDetails || {});
  const popBtn = (bg: string, fg: string) => ({
    padding: "5px 10px",
    borderRadius: 9,
    border: "none",
    background: bg,
    color: fg,
    fontWeight: 700,
    cursor: "pointer",
  });

  return (
    <div
      style={{
        position: "relative",
        display: "grid",
        gap: fullPage ? 8 : 7,
        minHeight: fullPage ? 0 : undefined,
        height: fullPage ? "100%" : undefined,
        gridTemplateRows: fullPage ? "auto auto auto auto 1fr auto auto" : undefined,
        alignContent: "start",
      }}
    >
      <style>{`
        @keyframes etRecPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
      `}</style>
      <ChatThemeStyles />
      <ChatUtilityBar search={search} setSearch={setSearch} muted={muted} onToggleMute={toggleMute} />
      {pinned && (
        <div
          style={{
            fontSize: 10.5,
            padding: "6px 10px",
            borderRadius: 11,
            background: "rgba(250,204,21,0.12)",
            border: "1px solid rgba(250,204,21,0.34)",
            color: "#fde047",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Pin size={12} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pinned.sender}: {pinned.text}</span>
        </div>
      )}
      {errText && (
        <div style={{ fontSize: 10.5, color: "#fca5a5", padding: "5px 9px", borderRadius: 9, background: "rgba(239,68,68,0.16)", border: "1px solid rgba(239,68,68,0.3)" }}>
          {errText}
        </div>
      )}
      {cursor ? (
        <button
          type="button"
          onClick={loadOlder}
          disabled={loadingOlder}
          style={{ fontSize: 10, padding: 5, borderRadius: 9, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontWeight: 700, cursor: "pointer" }}
        >
          {loadingOlder ? "Loading..." : "Load older messages"}
        </button>
      ) : (
        fullPage && <div />
      )}

      {/* Full-Screen Animated Chat Stage + Crisp Messages Feed */}
      <div
        style={{
          position: "relative",
          borderRadius: 16,
          overflow: "hidden",
          maxHeight: fullPage ? "100%" : 290,
          minHeight: fullPage ? 120 : 140,
          height: fullPage ? "100%" : undefined,
        }}
      >
        <ChatWallpaperLayer theme={activeTheme} />
        <div
          ref={listRef}
          style={{
            position: "relative",
            zIndex: 1,
            height: fullPage ? "100%" : undefined,
            maxHeight: fullPage ? "100%" : 290,
            overflowY: "auto",
            display: "grid",
            alignContent: "start",
            gap: 11,
            padding: "10px 8px 8px",
          }}
        >
        {visible.map((m) => {
          if (m.role === "system" || m.senderKey === "system") {
            return (
              <div
                key={m.id}
                style={{
                  justifySelf: "center",
                  maxWidth: "94%",
                  padding: "6px 12px",
                  borderRadius: 12,
                  background: "rgba(56,189,248,0.1)",
                  border: "1px solid rgba(56,189,248,0.26)",
                  color: "#bae6fd",
                  fontSize: 10.5,
                  lineHeight: 1.45,
                  textAlign: "center",
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.text}
              </div>
            );
          }

          const mine = m.senderKey === meKey;
          const ring = ROLE_RING[(m.role || "user").toLowerCase()] || ROLE_RING.user;
          const viewers = Object.values(m.seenDetails || {}).filter((v) => v.key !== m.senderKey);
          const hasSeen = viewers.length > 0;
          const hasDelivered = (m.seenBy?.length || 0) > 1;
          const isVoiceOnly = Boolean(m.audioUrl) && !m.text && !m.imgUrl && !m.fileUrl;
          const isImgOnly = Boolean(m.imgUrl) && !m.text && !m.audioUrl && !m.fileUrl;
          const hasCustomFrame = Boolean(!m.deleted && m.chatTheme && m.chatTheme !== "none");
          const msgTheme = hasCustomFrame ? getChatTheme(m.chatTheme) : null;

          return (
            <div key={m.id} style={{ display: "flex", gap: 7, flexDirection: mine ? "row-reverse" : "row", alignItems: "flex-end" }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  overflow: "hidden",
                  border: `1.5px solid ${msgTheme ? msgTheme.accent : ring}`,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 10,
                  fontWeight: 900,
                  color: msgTheme ? msgTheme.textAccent : "#6ee7b7",
                  background: "#0b1612",
                  flexShrink: 0,
                  boxShadow: msgTheme ? `0 0 10px ${msgTheme.cornerGlow}` : undefined,
                }}
              >
                {m.avatar?.startsWith("http") ? (
                  <img src={m.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  (m.sender || "U")[0]?.toUpperCase()
                )}
              </div>

              <div
                onClick={() => !m.deleted && canSend && setPopupMsg(m)}
                style={{
                  position: "relative",
                  marginTop: msgTheme && !isImgOnly ? 16 : 0,
                  maxWidth: "83%",
                  padding: isImgOnly && !m.deleted ? "5px" : isVoiceOnly && !m.deleted ? "7px 8px" : "8px 11px",
                  borderRadius: mine ? "18px 18px 5px 18px" : "18px 18px 18px 5px",
                  background:
                    m.deleted && canSeeDeleted
                      ? "linear-gradient(135deg,rgba(127,29,29,0.28),rgba(69,10,10,0.22))"
                      : msgTheme
                        ? mine
                          ? msgTheme.bubbleMineBg
                          : msgTheme.bubbleOtherBg
                        : mine
                          ? "linear-gradient(135deg, rgba(16,185,129,0.26), rgba(6,182,212,0.16))"
                          : "linear-gradient(135deg, rgba(255,255,255,0.095), rgba(255,255,255,0.045))",
                  border:
                    m.deleted && canSeeDeleted
                      ? "1px dashed rgba(248,113,113,0.52)"
                      : msgTheme
                        ? mine
                          ? msgTheme.bubbleMineBorder
                          : msgTheme.bubbleOtherBorder
                        : `1px solid ${mine ? "rgba(52,211,153,0.42)" : "rgba(255,255,255,0.12)"}`,
                  backdropFilter: "blur(9px)",
                  WebkitBackdropFilter: "blur(9px)",
                  boxShadow: msgTheme ? `${msgTheme.glow}, 0 6px 20px rgba(0,0,0,0.34)` : "0 6px 20px rgba(0,0,0,0.28)",
                  cursor: !m.deleted && canSend ? "pointer" : "default",
                  display: "grid",
                  gap: 5,
                }}
              >
                {msgTheme && !isImgOnly && <ChatBubbleDecor theme={msgTheme} mine={mine} />}
                {m.replyTo && (!m.deleted || canSeeDeleted) && (
                  <div style={{ position: "relative", zIndex: 1, fontSize: 9.5, borderLeft: "2.5px solid #34d399", paddingLeft: 6, color: "#a7f3d0", opacity: 0.92 }}>
                    <b>{m.replyTo.sender}:</b> {m.replyTo.text}
                  </div>
                )}

                {(!isImgOnly || m.deleted) && (
                  <div style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 9.5 }}>
                    <b style={{ display: "inline-flex", alignItems: "center", gap: 5, color: msgTheme ? msgTheme.textAccent : mine ? "#6ee7b7" : m.role === "owner" ? "#fde047" : "#f8fafc" }}>
                      {msgTheme && <ThemeMascot id={msgTheme.id} size={15} />}
                      <span>
                        {m.sender} {m.role && m.role !== "user" ? `[${m.role.toUpperCase()}]` : ""}
                      </span>
                    </b>
                    <span style={{ color: "#cbd5e1", fontSize: 8.8, opacity: 0.86, whiteSpace: "nowrap" }}>
                      {fmtDT(m.at)}
                      {m.edited ? " · edited" : ""}
                    </span>
                  </div>
                )}

                {m.deleted ? (
                  <div style={{ display: "grid", gap: 5, wordBreak: "break-word" }}>
                    <span
                      style={{
                        width: "fit-content",
                        padding: "2px 7px",
                        borderRadius: 999,
                        background: "rgba(248,113,113,0.2)",
                        color: "#fca5a5",
                        fontSize: 8.5,
                        fontWeight: 900,
                        textTransform: "uppercase",
                      }}
                    >
                      {canSeeDeleted
                        ? `Owner Audit · Deleted${m.deletedByName ? ` by ${m.deletedByName}` : ""}${m.deletedAt ? ` (${fmtDT(m.deletedAt)})` : ""}`
                        : "Deleted"}
                    </span>
                    {canSeeDeleted ? (
                      <>
                        {m.imgUrl && (
                          <img
                            src={m.imgUrl}
                            alt=""
                            onClick={(e) => {
                              e.stopPropagation();
                              setLightboxUrl(m.imgUrl!);
                            }}
                            style={{ maxWidth: 210, borderRadius: 12, display: "block", cursor: "zoom-in" }}
                          />
                        )}
                        {m.audioUrl && (
                          <VoiceMessageBubble src={m.audioUrl} durationSec={m.audioSec} mine={mine} idKey={`del_${m.id}`} compact />
                        )}
                        {m.fileUrl && (
                          <FileMessageCard url={m.fileUrl} name={m.fileName || "Deleted file"} sizeKb={m.sizeKb} />
                        )}
                        {m.text && <div style={{ fontSize: 12, color: "#fef2f2", whiteSpace: "pre-wrap" }}>{m.text}</div>}
                      </>
                    ) : (
                      <div style={{ fontSize: 11.5, color: "#94a3b8", fontStyle: "italic" }}>Message deleted</div>
                    )}
                  </div>
                ) : (
                  <>
                    {m.imgUrl && (
                      <div style={{ position: "relative" }}>
                        <img
                          src={m.imgUrl}
                          alt=""
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxUrl(m.imgUrl!);
                          }}
                          style={{
                            maxWidth: 225,
                            width: "100%",
                            borderRadius: 14,
                            display: "block",
                            cursor: "zoom-in",
                            border: "1px solid rgba(255,255,255,0.12)",
                          }}
                        />
                        {isImgOnly && (
                          <span
                            style={{
                              position: "absolute",
                              right: 6,
                              bottom: 6,
                              padding: "2px 6px",
                              borderRadius: 999,
                              background: "rgba(0,0,0,0.62)",
                              color: "#f8fafc",
                              fontSize: 8.5,
                              fontWeight: 700,
                            }}
                          >
                            {fmtDT(m.at)}
                          </span>
                        )}
                      </div>
                    )}
                    {m.audioUrl && (
                      <VoiceMessageBubble
                        src={m.audioUrl}
                        durationSec={m.audioSec}
                        mine={mine}
                        idKey={m.id}
                      />
                    )}
                    {m.fileUrl && (
                      <FileMessageCard
                        url={m.fileUrl}
                        name={m.fileName || "Attachment"}
                        sizeKb={m.sizeKb}
                      />
                    )}
                    {m.text && (
                      <div style={{ position: "relative", zIndex: 1, fontSize: 12.2, lineHeight: 1.48, color: "#f8fafc", wordBreak: "break-word", whiteSpace: "pre-wrap" }}>
                        {m.text}
                      </div>
                    )}
                  </>
                )}

                <div style={{ position: "relative", zIndex: 1, display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center", justifyContent: mine ? "flex-end" : "flex-start" }}>
                  {EMOJIS.map(
                    (e) =>
                      (m.reactions?.[e]?.length || 0) > 0 && (
                        <span
                          key={e}
                          style={{
                            fontSize: 9.5,
                            borderRadius: 999,
                            padding: "1px 6px",
                            background: "rgba(255,255,255,0.12)",
                            color: "#fff",
                          }}
                        >
                          {e} {m.reactions![e].length}
                        </span>
                      )
                  )}
                  {m.failed && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        send(m);
                      }}
                      style={{ fontSize: 9.5, color: "#fca5a5", background: "none", border: "none", fontWeight: 800, cursor: "pointer" }}
                    >
                      Retry
                    </button>
                  )}
                  {mine && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSeenModalMsg(m);
                      }}
                      style={{
                        fontSize: 9,
                        color: hasSeen ? "#38bdf8" : m.failed ? "#fca5a5" : "#6ee7b7",
                        background: "none",
                        border: "none",
                        fontWeight: 800,
                        padding: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        cursor: "pointer",
                      }}
                    >
                      {hasSeen || hasDelivered ? <CheckCheck size={12} /> : <Check size={12} />}
                      {m.failed ? "Failed" : m.pending ? "Sending" : hasSeen ? `Seen (${viewers.length})` : hasDelivered ? "Delivered" : "Sent"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      </div>

      <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl("")} />

      {seenModalMsg && (
        <div style={{ position: "fixed", left: "50%", bottom: 156, transform: "translateX(-50%)", zIndex: 1730, width: "min(300px,90vw)", padding: 11, borderRadius: 14, background: "rgba(9,16,12,0.98)", border: "1px solid rgba(56,189,248,0.45)", display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <b style={{ color: "#7dd3fc" }}>Seen by</b>
            <button type="button" onClick={() => setSeenModalMsg(null)} style={{ background: "none", border: "none", color: "#fca5a5", cursor: "pointer" }}>
              <X size={14} />
            </button>
          </div>
          {seenList.length ? (
            seenList.map((v) => (
              <div key={v.key} style={{ fontSize: 10.5, color: "#e2e8f0", display: "flex", justifyContent: "space-between" }}>
                <span>{v.name}</span>
                <span style={{ color: "#94a3b8" }}>{fmtDT(v.at)}</span>
              </div>
            ))
          ) : (
            <div style={{ fontSize: 10, color: "#94a3b8" }}>No one has seen yet</div>
          )}
        </div>
      )}

      {popupMsg && canSend && (
        <div style={{ position: "fixed", left: "50%", bottom: 156, transform: "translateX(-50%)", zIndex: 1720, display: "grid", gap: 6, padding: "9px 12px", borderRadius: 16, background: "rgba(9,16,12,0.98)", border: "1px solid rgba(52,211,153,0.5)", boxShadow: "0 16px 36px rgba(0,0,0,0.85)" }}>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => toggleReact(popupMsg, e)} style={{ fontSize: 17, background: "none", border: "none", cursor: "pointer" }}>
                {e}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, justifyContent: "center", fontSize: 11 }}>
            <button type="button" onClick={() => { setReply(popupMsg); setPopupMsg(null); }} style={popBtn("rgba(16,185,129,0.2)", "#6ee7b7")}>Reply</button>
            {popupMsg.senderKey === meKey && !popupMsg.audioUrl && (
              <button type="button" onClick={() => { setEditId(popupMsg.id); setText(popupMsg.text || ""); setPopupMsg(null); }} style={popBtn("rgba(56,189,248,0.18)", "#7dd3fc")}>Edit</button>
            )}
            {isStaff && (
              <button type="button" onClick={() => { updateDoc(doc(msgCol, popupMsg.id), { pinned: !popupMsg.pinned }).catch(() => {}); setPopupMsg(null); }} style={popBtn("rgba(250,204,21,0.18)", "#fde047")}>{popupMsg.pinned ? "Unpin" : "Pin"}</button>
            )}
            {(popupMsg.senderKey === meKey || isStaff) && (
              <button type="button" onClick={() => softDelete(popupMsg)} style={popBtn("rgba(248,113,113,0.18)", "#fca5a5")}>Delete</button>
            )}
            <button type="button" onClick={() => setPopupMsg(null)} style={popBtn("rgba(255,255,255,0.08)", "#cbd5e1")}>✕</button>
          </div>
        </div>
      )}

      {/* Pre-send Media Previews & Typing */}
      <div style={{ display: "grid", gap: 6 }}>
        {typing.length > 0 && (
          <div style={{ fontSize: 10, color: "#6ee7b7", fontWeight: 700 }}>{typing.join(", ")} typing...</div>
        )}
        {reply && (
          <div style={{ fontSize: 10.5, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 10px", borderRadius: 10, background: "rgba(16,185,129,0.12)", borderLeft: "3px solid #34d399", color: "#dcfce7" }}>
            <span>Replying to <b>{reply.sender}</b></span>
            <button type="button" onClick={() => setReply(null)} style={{ background: "none", border: "none", color: "#fca5a5", cursor: "pointer" }}><X size={13} /></button>
          </div>
        )}
        {draftImg && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 6, borderRadius: 12, background: "rgba(16,185,129,0.1)", border: "1px solid rgba(52,211,153,0.34)" }}>
            <img src={draftImg.url} alt="" style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#6ee7b7" }}>Photo ready</div>
              <div style={{ fontSize: 9.5, color: "#94a3b8" }}>Compressed · ~{draftImg.kb} KB</div>
            </div>
            <button type="button" onClick={() => setDraftImg(null)} style={{ width: 28, height: 28, borderRadius: 999, border: "1px solid rgba(248,113,113,0.4)", background: "rgba(239,68,68,0.16)", color: "#fca5a5", display: "grid", placeItems: "center", cursor: "pointer" }}>
              <X size={14} />
            </button>
          </div>
        )}
        {draftAudio && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <VoiceMessageBubble src={draftAudio.url} durationSec={draftAudio.sec} mine compact idKey="draft_voice" />
            </div>
            <button type="button" onClick={() => setDraftAudio(null)} style={{ width: 32, height: 32, borderRadius: 999, border: "1px solid rgba(248,113,113,0.45)", background: "rgba(239,68,68,0.18)", color: "#fca5a5", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
              <Trash2 size={14} />
            </button>
          </div>
        )}
        {draftFile && (
          <FileMessageCard
            url={draftFile.url}
            name={draftFile.name}
            sizeKb={draftFile.kb}
            isPreview
            onRemove={() => setDraftFile(null)}
          />
        )}
      </div>

      {/* Messenger-Style Composer Bar */}
      {canSend ? (
        <div style={{ display: "grid", gap: 6 }}>
          {mentions.length > 0 && (
            <div style={{ display: "grid", gap: 4, padding: 6, borderRadius: 12, background: "#0b1410", border: "1px solid rgba(52,211,153,0.45)", maxHeight: 140, overflowY: "auto" }}>
              {mentions.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() =>
                    setText((p) => p.replace(/(?:^|\s)@([a-zA-Z0-9_.\s-]*)$/, (f) => `${f.startsWith(" ") ? " " : ""}@${s.name} `))
                  }
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 8px", borderRadius: 8, border: "none", background: "rgba(255,255,255,0.05)", color: "#fff", cursor: "pointer", fontSize: 12 }}
                >
                  {s.logo ? (
                    <img src={s.logo} alt={s.name} style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover" }} />
                  ) : (
                    <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#34d399", color: "#03110c", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 10 }}>
                      {s.name[0]?.toUpperCase()}
                    </span>
                  )}
                  <b style={{ color: "#6ee7b7" }}>{s.name}</b>
                  <span style={{ fontSize: 10, color: "#fde047", marginLeft: "auto" }}>{s.role}</span>
                </button>
              ))}
            </div>
          )}

          {!recording && quickList.length > 0 && (
            <div style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 1 }}>
              {quickList.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  style={{
                    flexShrink: 0,
                    padding: "4px 9px",
                    borderRadius: 999,
                    border: "1px solid rgba(52,211,153,0.28)",
                    background: "rgba(12,26,20,0.92)",
                    color: "#a7f3d0",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {recording ? (
            /* Live Messenger-Style Voice Recorder Strip */
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 10px",
                borderRadius: 999,
                background: "linear-gradient(135deg, rgba(69,10,10,0.68), rgba(17,24,39,0.92))",
                border: "1px solid rgba(248,113,113,0.5)",
              }}
            >
              <button
                type="button"
                onClick={() => stopRecording("cancel")}
                title="Discard recording"
                style={{ width: 32, height: 32, borderRadius: 999, border: "1px solid rgba(248,113,113,0.45)", background: "rgba(239,68,68,0.18)", color: "#fca5a5", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}
              >
                <Trash2 size={14} />
              </button>

              <span style={{ width: 8, height: 8, borderRadius: 999, background: "#ef4444", animation: "etRecPulse 1s infinite", flexShrink: 0 }} />
              <span style={{ fontSize: 11.5, fontWeight: 900, color: "#fef2f2", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                {fmtRecTime(recSeconds)}
              </span>

              <div style={{ flex: 1, minWidth: 40, display: "flex", alignItems: "center", gap: 2, height: 24 }}>
                {recLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    style={{
                      flex: 1,
                      height: `${lvl}%`,
                      minWidth: 2,
                      borderRadius: 999,
                      background: "linear-gradient(180deg, #fca5a5, #ef4444)",
                      transition: "height 0.08s ease",
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => stopRecording("preview")}
                title="Stop & preview"
                style={{ width: 32, height: 32, borderRadius: 999, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(255,255,255,0.1)", color: "#f8fafc", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}
              >
                <Square size={12} fill="currentColor" />
              </button>
              <button
                type="button"
                onClick={() => stopRecording("send")}
                title="Send voice note"
                style={{ width: 34, height: 34, borderRadius: 999, border: "none", background: "linear-gradient(135deg,#10b981,#06b6d4)", color: "#03110c", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}
              >
                <Send size={15} />
              </button>
            </div>
          ) : (
            /* Premium Messenger Composer with + Menu & Live Idle Character Stage */
            <div style={{ position: "relative", display: "flex", gap: 6, alignItems: "center" }}>
              {/* Popover + Menu */}
              {plusOpen && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    bottom: "calc(100% + 8px)",
                    zIndex: 1700,
                    width: 224,
                    padding: 8,
                    borderRadius: 16,
                    background: "rgba(8,14,12,0.98)",
                    border: `1px solid ${activeTheme.id !== "none" ? activeTheme.accent : "rgba(52,211,153,0.45)"}`,
                    boxShadow: "0 18px 40px rgba(0,0,0,0.82)",
                    backdropFilter: "blur(10px)",
                    display: "grid",
                    gap: 4,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPlusOpen(false);
                      setPickerOpen(true);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      width: "100%",
                      padding: "9px 10px",
                      borderRadius: 11,
                      border: `1px solid ${activeTheme.accent}66`,
                      background: "rgba(255,255,255,0.05)",
                      color: activeTheme.textAccent,
                      fontSize: 11.5,
                      fontWeight: 900,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    {activeTheme.id !== "none" ? (
                      <ThemeMascot id={activeTheme.id} size={22} />
                    ) : (
                      <Sparkles size={17} />
                    )}
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block" }}>Chat Frame & Box</span>
                      <span style={{ display: "block", fontSize: 9, color: "#94a3b8", fontWeight: 700 }}>
                        {activeTheme.name} · 16 Themes
                      </span>
                    </span>
                  </button>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 11,
                      background: "rgba(16,185,129,0.08)",
                      color: "#6ee7b7",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    <ImageIcon size={16} />
                    <span>Attach Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setDraftImg(await compressTo150Kb(f));
                        e.target.value = "";
                        setPlusOpen(false);
                      }}
                    />
                  </label>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 11,
                      background: "rgba(14,165,233,0.08)",
                      color: "#7dd3fc",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    <Paperclip size={16} />
                    <span>Attach File (Max 2MB)</span>
                    <input
                      type="file"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          if (f.size > 2 * 1024 * 1024) setErrText("File must be under 2 MB");
                          else setDraftFile({ blob: f, url: await toUrl(f), name: f.name, kb: Math.max(1, Math.round(f.size / 1024)) });
                        }
                        e.target.value = "";
                        setPlusOpen(false);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setPlusOpen(false);
                      startRecording();
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 11,
                      border: "none",
                      background: "rgba(168,85,247,0.1)",
                      color: "#d8b4fe",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <Mic size={16} />
                    <span>Voice Message</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPlusOpen((v) => !v)}
                title="Frames, photo, file & voice"
                aria-label="Open chat tools menu"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  border: `1.5px solid ${plusOpen || activeTheme.id !== "none" ? activeTheme.accent : "rgba(52,211,153,0.4)"}`,
                  background: plusOpen ? activeTheme.accent : "rgba(255,255,255,0.06)",
                  color: plusOpen ? "#041008" : activeTheme.textAccent,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                  transform: plusOpen ? "rotate(45deg)" : "rotate(0deg)",
                  transition: "transform 160ms ease, background 160ms ease",
                  boxShadow: activeTheme.id !== "none" ? `0 0 12px ${activeTheme.cornerGlow}` : "none",
                }}
              >
                <Plus size={18} strokeWidth={2.6} />
              </button>

              {/* Themed Typing Box with Idle Shadow Character Stage */}
              <div
                onClick={() => inputRef.current?.focus()}
                style={{
                  position: "relative",
                  flex: 1,
                  minWidth: 0,
                  height: 42,
                  borderRadius: 999,
                  background: activeTheme.inputBg,
                  border: activeTheme.inputBorder,
                  boxShadow: activeTheme.id !== "none" ? activeTheme.glow : "none",
                  display: "flex",
                  alignItems: "center",
                  overflow: "hidden",
                }}
              >
                <input
                  ref={inputRef}
                  value={text}
                  onFocus={() => {
                    setInputFocused(true);
                    setIdleAway(false);
                    setPlusOpen(false);
                    scheduleIdleStage(3600);
                  }}
                  onBlur={() => {
                    setInputFocused(false);
                    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
                    setIdleAway(true);
                  }}
                  onChange={(e) => {
                    setText(e.target.value);
                    setIdleAway(false);
                    pulseTyping();
                    scheduleIdleStage(3200);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder={
                    showIdleOverlay
                      ? ""
                      : editId
                        ? "Edit message..."
                        : mentionDirectory?.length
                          ? "Message or @mention..."
                          : "Message..."
                  }
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: "100%",
                    height: "100%",
                    padding: "0 14px",
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    color: "#fff",
                    fontSize: 12,
                  }}
                />
                <ChatIdleStage theme={activeTheme} active={showIdleOverlay} />
              </div>

              <button
                type="button"
                onClick={startRecording}
                title="Record voice note"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  border: "1px solid rgba(56,189,248,0.34)",
                  background: "rgba(14,165,233,0.12)",
                  color: "#7dd3fc",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <Mic size={16} />
              </button>

              <button
                type="button"
                onClick={() => send()}
                title={editId ? "Save edit" : "Send message"}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  border: "none",
                  background: activeTheme.sendBg,
                  color: activeTheme.sendFg,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                  boxShadow: activeTheme.id !== "none" ? activeTheme.glow : "0 0 14px rgba(16,185,129,0.35)",
                }}
              >
                {editId ? <Check size={17} /> : <Send size={16} />}
              </button>
            </div>
          )}
        </div>
      ) : (
        readOnlyNote && (
          <div style={{ padding: "8px 12px", borderRadius: 12, background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.32)", color: "#fde68a", fontSize: 11, fontWeight: 700, textAlign: "center" }}>
            {readOnlyNote}
          </div>
        )
      )}

      <ChatThemePickerModal
        open={pickerOpen}
        selectedId={themeId}
        onSelect={handleSelectTheme}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}
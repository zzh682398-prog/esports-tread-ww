import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  ArrowLeft,
  Check,
  Crown,
  LogOut,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  Search,
  Settings,
  Shield,
  SquarePen,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "./firebase";
import { useAuthGate } from "./AuthGate";
import type { UserAcc } from "./HomeView";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import { SocialLogo, type AppName } from "./SocialLogo";
import { sendUserNotification } from "./notificationService";

type Tab = "all" | "unread" | "groups" | "friends" | "requests";
type UserProfile = Record<string, any> & { docId: string };
type FriendReq = {
  id: string;
  fromKey: string;
  fromName: string;
  fromPic?: string;
  toKey: string;
  toName: string;
  status: "pending" | "accepted" | "declined";
  at: number;
};
type MsgReq = {
  id: string;
  fromKey: string;
  fromName: string;
  fromPic?: string;
  toKey: string;
  toName: string;
  intro?: string;
  status: "pending" | "accepted" | "declined";
  at: number;
};
type GroupChat = {
  id: string;
  name: string;
  createdBy: string;
  createdByName: string;
  adminKeys?: string[];
  membersCanAddFriends?: boolean;
  members: string[];
  memberNames: Record<string, string>;
  at: number;
  lastMsg?: string;
  lastMsgKind?: string;
  lastMsgAt?: number;
  lastMsgSenderKey?: string;
  lastMsgSenderName?: string;
  lastReadBy?: Record<string, number>;
};
type DirectMeta = {
  id: string;
  lastMsg?: string;
  lastMsgKind?: string;
  lastMsgAt?: number;
  lastMsgSenderKey?: string;
  lastMsgSenderName?: string;
  lastReadBy?: Record<string, number>;
};
type ChatNote = {
  id: string;
  key: string;
  name: string;
  text: string;
  at: number;
};
type ActiveThread =
  | { kind: "dm"; pairId: string; peerKey: string; title: string; pic?: string; basePath: string; callScope: string }
  | { kind: "group"; groupId: string; title: string; memberCount: number; basePath: string; callScope: string };

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const safeKeyOf = (s?: string) => norm(s || "anon").replace(/[^a-zA-Z0-9_-]/g, "_");
const makePairId = (a: string, b: string) => [norm(a), norm(b)].sort().join("__");
const getGroupAdmins = (g: GroupChat): string[] => {
  const list = Array.isArray(g.adminKeys) ? g.adminKeys.map(norm).filter(Boolean) : [];
  const creator = norm(g.createdBy);
  if (creator && !list.includes(creator)) return [creator, ...list];
  return list;
};

/** Strictly 12-hour AM/PM timestamp (never 24h) */
const fmtChatTime12h = (ts?: number): string => {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  const yday = new Date(now);
  yday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yday.getFullYear() &&
    d.getMonth() === yday.getMonth() &&
    d.getDate() === yday.getDate()
  ) {
    return "Yesterday";
  }
  const diffDays = (now.getTime() - d.getTime()) / 86400000;
  if (diffDays >= 0 && diffDays < 7) {
    return d.toLocaleDateString("en-US", { weekday: "short" });
  }
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
};

const fmtExact12h = (ts?: number): string => {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
};

const formatPreview = (opts: {
  lastMsg?: string;
  lastMsgKind?: string;
  lastMsgSenderKey?: string;
  lastMsgSenderName?: string;
  myKey: string;
  isGroup: boolean;
  fallback: string;
}): string => {
  const senderKey = norm(opts.lastMsgSenderKey);
  const isMe = Boolean(senderKey && senderKey === norm(opts.myKey));
  const rawSender = String(opts.lastMsgSenderName || "").trim();
  const shortSender = rawSender ? rawSender.split(" ")[0] : "Someone";
  const text = String(opts.lastMsg || "").trim();
  const kind = String(opts.lastMsgKind || "").toLowerCase();

  if (!text && !kind) return opts.fallback;
  if (kind === "image" && (!text || text === "Photo")) {
    return isMe ? "You sent a photo." : `${shortSender} sent a photo.`;
  }
  if (kind === "audio" && (!text || text === "Voice message")) {
    return isMe ? "You sent a voice message." : `${shortSender} sent a voice message.`;
  }
  if (kind === "file" && (!text || text === "Attachment")) {
    return isMe ? "You sent an attachment." : `${shortSender} sent an attachment.`;
  }
  if (isMe) return `You: ${text}`;
  if (opts.isGroup && shortSender) return `${shortSender}: ${text}`;
  return text || opts.fallback;
};

function ProfileMeta({ u }: { u: UserProfile }) {
  const gameIds = Array.isArray(u.gameIds) ? u.gameIds : [];
  const activeGame = gameIds.find((x: any) => x.active) || gameIds[0] || null;
  const ign = activeGame?.ign || u.ign || "Not set";
  const uid = activeGame?.uid || u.uid || "Not set";
  const socials: { id: number; app: AppName; link: string }[] = Array.isArray(u.socials)
    ? u.socials
    : [];

  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div style={{ fontSize: 10.5, color: "#cbd5e1", fontWeight: 700 }}>
        IGN: <b style={{ color: "#7dd3fc" }}>{ign}</b> · UID: <b style={{ color: "#fde047" }}>{uid}</b>
      </div>
      {socials.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {socials.map((s) => (
            <a
              key={s.id}
              href={s.link}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "2px 7px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#7dd3fc",
                fontSize: 9.5,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              <SocialLogo app={s.app} />
              <span>{s.app}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function AvatarBadge({
  name,
  pic,
  size = 44,
  online = false,
  ringColor,
}: {
  name: string;
  pic?: string;
  size?: number;
  online?: boolean;
  ringColor?: string;
}) {
  const dotSize = Math.max(10, Math.round(size * 0.25));
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      {pic ? (
        <img
          src={pic}
          alt={name}
          referrerPolicy="no-referrer"
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            objectFit: "cover",
            border: ringColor ? `2.5px solid ${ringColor}` : "1px solid rgba(255,255,255,0.14)",
            display: "block",
          }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #1b2a22 0%, #102430 100%)",
            border: ringColor ? `2.5px solid ${ringColor}` : "1px solid rgba(255,255,255,0.14)",
            color: "#e2e8f0",
            fontSize: Math.round(size * 0.38),
            fontWeight: 800,
            display: "grid",
            placeItems: "center",
          }}
        >
          {(name || "U")[0]?.toUpperCase()}
        </div>
      )}
      {online && (
        <span
          aria-label="Active now"
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: dotSize,
            height: dotSize,
            borderRadius: "50%",
            background: "#22c55e",
            border: "2px solid #050806",
            boxSizing: "border-box",
          }}
        />
      )}
    </div>
  );
}

export default function ChatsView({ user }: { user: UserAcc }) {
  const [tab, setTab] = useState<Tab>("all");
  const [searchQ, setSearchQ] = useState("");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [friendReqs, setFriendReqs] = useState<FriendReq[]>([]);
  const [msgReqs, setMsgReqs] = useState<MsgReq[]>([]);
  const [groups, setGroups] = useState<GroupChat[]>([]);
  const [directMetaMap, setDirectMetaMap] = useState<Record<string, DirectMeta>>({});
  const [chatNotes, setChatNotes] = useState<Record<string, ChatNote>>({});
  const [presenceMap, setPresenceMap] = useState<Record<string, number>>({});
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [thread, setThread] = useState<ActiveThread | null>(null);
  const [toast, setToast] = useState("");

  // Create Group Modal
  const [grpOpen, setGrpOpen] = useState(false);
  const [grpName, setGrpName] = useState("");
  const [grpPicked, setGrpPicked] = useState<string[]>([]);
  const [grpMembersCanAdd, setGrpMembersCanAdd] = useState(true);
  const [grpCreating, setGrpCreating] = useState(false);

  // Active Group Settings Modal
  const [grpInfoOpen, setGrpInfoOpen] = useState(false);
  const [grpRenameDraft, setGrpRenameDraft] = useState("");
  const [grpBusy, setGrpBusy] = useState(false);

  // Message Request composer
  const [msgReqTarget, setMsgReqTarget] = useState<UserProfile | null>(null);
  const [msgReqIntro, setMsgReqIntro] = useState("");

  const { isGuest, requireAuth } = useAuthGate();
  const myKey = isGuest ? "" : norm(user.email || user.username || user.name);
  const mySafeKey = safeKeyOf(myKey || "guest");
  const myProfile = users.find((u) => norm(u.email || u.docId) === myKey);
  const myPic = String(myProfile?.pic || myProfile?.avatar || "");

  useEffect(() => {
    const unsubs = [
      onSnapshot(
        collection(db, "users"),
        (s) =>
          setUsers(
            s.docs
              .map((d) => ({ docId: d.id, ...d.data() }))
              .sort((a: any, b: any) =>
                String(a.name || a.docId).localeCompare(String(b.name || b.docId))
              )
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, "friendRequests"),
        (s) =>
          setFriendReqs(
            s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendReq, "id">) }))
              .sort((a, b) => (b.at || 0) - (a.at || 0))
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, "messageRequests"),
        (s) =>
          setMsgReqs(
            s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<MsgReq, "id">) }))
              .sort((a, b) => (b.at || 0) - (a.at || 0))
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, "groupChats"),
        (s) =>
          setGroups(
            s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupChat, "id">) }))
              .sort((a, b) => (b.lastMsgAt || b.at || 0) - (a.lastMsgAt || a.at || 0))
          ),
        (err) => setToast(`Groups load failed (${err.code || "error"})`)
      ),
      onSnapshot(
        collection(db, "directChats"),
        (s) => {
          const next: Record<string, DirectMeta> = {};
          s.docs.forEach((d) => {
            next[d.id] = { id: d.id, ...(d.data() as Omit<DirectMeta, "id">) };
          });
          setDirectMetaMap(next);
        },
        () => {}
      ),
      onSnapshot(
        collection(db, "chatNotes"),
        (s) => {
          const next: Record<string, ChatNote> = {};
          s.docs.forEach((d) => {
            const data = d.data() as Omit<ChatNote, "id">;
            if (data?.text && String(data.text).trim()) {
              next[norm(data.key || d.id)] = { id: d.id, ...data };
            }
          });
          setChatNotes(next);
        },
        () => {}
      ),
      onSnapshot(
        collection(db, "chatPresence"),
        (s) => {
          const next: Record<string, number> = {};
          s.docs.forEach((d) => {
            const data = d.data() as { key?: string; at?: number };
            const k = norm(data?.key || d.id);
            if (k && data?.at) next[k] = Number(data.at);
          });
          setPresenceMap(next);
        },
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  // Real online presence heartbeat (only counts active within 2.5 minutes)
  useEffect(() => {
    if (!myKey) return;
    const ping = () => {
      const stamp = Date.now();
      setNowTick(stamp);
      setDoc(
        doc(db, "chatPresence", mySafeKey),
        { key: myKey, name: user.name || myKey, at: stamp },
        { merge: true }
      ).catch(() => {});
    };
    ping();
    const id = window.setInterval(ping, 60_000);
    return () => window.clearInterval(id);
  }, [myKey, mySafeKey, user.name]);

  const isOnline = (key: string) => {
    const seenAt = presenceMap[norm(key)] || 0;
    return seenAt > 0 && nowTick - seenAt < 150_000;
  };

  const saveMyNote = async () => {
    if (!requireAuth("Sign in or create an account to post a status note.")) return;
    if (noteSaving || !myKey) return;
    const clean = noteDraft.trim().slice(0, 42);
    setNoteSaving(true);
    try {
      if (!clean) {
        await deleteDoc(doc(db, "chatNotes", mySafeKey));
        setToast("Note মুছে ফেলা হয়েছে।");
      } else {
        await setDoc(doc(db, "chatNotes", mySafeKey), {
          key: myKey,
          name: user.name || myKey,
          text: clean,
          at: Date.now(),
        });
        setToast("আপনার note আপডেট হয়েছে!");
      }
      setNoteModalOpen(false);
    } catch (err: any) {
      setToast(`Note save failed (${err?.code || "error"})`);
    } finally {
      setNoteSaving(false);
    }
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const userKey = (u: UserProfile) => norm(u.email || u.docId);
  const findUser = (key: string) => users.find((u) => userKey(u) === norm(key));

  // Derive relationships (strictly personal friend list!)
  const acceptedFriendKeys = useMemo(() => {
    const set = new Set<string>();
    friendReqs.forEach((r) => {
      if (r.status !== "accepted") return;
      if (norm(r.fromKey) === myKey) set.add(norm(r.toKey));
      if (norm(r.toKey) === myKey) set.add(norm(r.fromKey));
    });
    return set;
  }, [friendReqs, myKey]);

  const acceptedChatKeys = useMemo(() => {
    const set = new Set<string>(acceptedFriendKeys);
    msgReqs.forEach((r) => {
      if (r.status !== "accepted") return;
      if (norm(r.fromKey) === myKey) set.add(norm(r.toKey));
      if (norm(r.toKey) === myKey) set.add(norm(r.fromKey));
    });
    return set;
  }, [acceptedFriendKeys, msgReqs, myKey]);

  const myFriendsList = useMemo(
    () =>
      Array.from(acceptedFriendKeys)
        .filter((k) => k && k !== myKey)
        .map((k) => {
          const u = findUser(k);
          return {
            key: k,
            name: String(u?.name || k),
            pic: String(u?.pic || u?.avatar || ""),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [acceptedFriendKeys, myKey, users]
  );

  const incomingFriendReqs = friendReqs.filter((r) => norm(r.toKey) === myKey && r.status === "pending");
  const incomingMsgReqs = msgReqs.filter((r) => norm(r.toKey) === myKey && r.status === "pending");
  const totalIncoming = incomingFriendReqs.length + incomingMsgReqs.length;

  const myGroups = groups.filter((g) => Array.isArray(g.members) && g.members.map(norm).includes(myKey));
  const liveGroup = useMemo(
    () => (thread?.kind === "group" ? groups.find((g) => g.id === thread.groupId) || null : null),
    [groups, thread]
  );

  // Close group overlay if user was removed or group was deleted
  useEffect(() => {
    if (thread?.kind !== "group" || groups.length === 0) return;
    const found = groups.find((g) => g.id === thread.groupId);
    if (!found) return;
    if (!Array.isArray(found.members) || !found.members.map(norm).includes(myKey)) {
      setGrpInfoOpen(false);
      setThread(null);
      setToast("আপনি আর এই গ্রুপের সদস্য নন।");
    }
  }, [groups, thread, myKey]);

  const q = norm(searchQ);
  const searchResults = q
    ? users.filter(
        (u) =>
          userKey(u) !== myKey &&
          [u.name, u.username, u.ign].some((v) => norm(String(v || "")).includes(q))
      )
    : [];

  const sendFriendReq = async (target: UserProfile) => {
    if (!requireAuth("Sign in or create an account to send friend requests.")) return;
    try {
      const tk = userKey(target);
      const tn = String(target.name || target.docId);
      const pair = makePairId(myKey, tk);
      const exists = friendReqs.find((r) => r.id === pair);
      if (exists?.status === "accepted") return setToast("ইতিমধ্যে বন্ধু আছেন!");
      if (exists?.status === "pending") return setToast("Friend request ইতিমধ্যে পাঠানো আছে।");
      await setDoc(doc(db, "friendRequests", pair), {
        fromKey: myKey,
        fromName: user.name,
        fromPic: myPic,
        toKey: tk,
        toName: tn,
        status: "pending",
        at: Date.now(),
      });
      await sendUserNotification({
        toKey: tk,
        toName: tn,
        type: "friend_req",
        title: `👥 Friend Request from ${user.name}`,
        body: `${user.name} আপনাকে Friend Request পাঠিয়েছেন। CHAT'S → Requests থেকে Accept করুন।`,
        fromName: user.name,
        fromRole: "user",
      }).catch(() => {});
      setToast(`${tn}-কে Friend Request পাঠানো হয়েছে! ✅`);
    } catch (err: any) {
      setToast(`Friend request failed (${err?.code || "error"})`);
    }
  };

  const decideFriendReq = async (r: FriendReq, next: "accepted" | "declined") => {
    try {
      await setDoc(doc(db, "friendRequests", r.id), { status: next, at: Date.now() }, { merge: true });
      if (next === "accepted") {
        await sendUserNotification({
          toKey: r.fromKey,
          toName: r.fromName,
          type: "friend_req",
          title: `✅ ${user.name} accepted your Friend Request`,
          body: `এখন CHAT'S থেকে সরাসরি message ও call করতে পারবেন!`,
          fromName: user.name,
          fromRole: "user",
        }).catch(() => {});
      }
      setToast(next === "accepted" ? `${r.fromName} এখন আপনার Friend! 🎉` : "Request declined.");
    } catch (err: any) {
      setToast(`Action failed (${err?.code || "error"})`);
    }
  };

  const sendMessageReq = async () => {
    if (!requireAuth("Sign in or create an account to send message requests.")) return;
    if (!msgReqTarget) return;
    try {
      const tk = userKey(msgReqTarget);
      const tn = String(msgReqTarget.name || msgReqTarget.docId);
      const pair = makePairId(myKey, tk);
      await setDoc(doc(db, "messageRequests", pair), {
        fromKey: myKey,
        fromName: user.name,
        fromPic: myPic,
        toKey: tk,
        toName: tn,
        intro: msgReqIntro.trim() || "Hi! Let's connect on ESPORTS TREAD.",
        status: "pending",
        at: Date.now(),
      });
      await sendUserNotification({
        toKey: tk,
        toName: tn,
        type: "msg_req",
        title: `💬 Message Request from ${user.name}`,
        body: msgReqIntro.trim() || `${user.name} আপনাকে Message Request পাঠিয়েছেন। CHAT'S → Requests দেখুন।`,
        fromName: user.name,
        fromRole: "user",
      }).catch(() => {});
      setMsgReqTarget(null);
      setMsgReqIntro("");
      setToast(`${tn}-কে Message Request পাঠানো হয়েছে! 💬`);
    } catch (err: any) {
      setToast(`Message request failed (${err?.code || "error"})`);
    }
  };

  const decideMsgReq = async (r: MsgReq, next: "accepted" | "declined") => {
    try {
      await setDoc(doc(db, "messageRequests", r.id), { status: next, at: Date.now() }, { merge: true });
      if (next === "accepted") {
        setThread({
          kind: "dm",
          pairId: r.id,
          peerKey: r.fromKey,
          title: r.fromName,
          pic: r.fromPic || String(findUser(r.fromKey)?.pic || ""),
          basePath: `directChats/${r.id}`,
          callScope: `dm-${r.id}`,
        });
      }
      setToast(next === "accepted" ? `Chat চালু হয়েছে ${r.fromName} এর সাথে!` : "Message request declined.");
    } catch (err: any) {
      setToast(`Action failed (${err?.code || "error"})`);
    }
  };

  const openDirectChat = (peerKey: string) => {
    const u = findUser(peerKey);
    const pairId = makePairId(myKey, peerKey);
    setThread({
      kind: "dm",
      pairId,
      peerKey,
      title: String(u?.name || peerKey),
      pic: String(u?.pic || u?.avatar || ""),
      basePath: `directChats/${pairId}`,
      callScope: `dm-${pairId}`,
    });
  };

  const createGroup = async () => {
    if (!requireAuth("Sign in or create an account to create a group chat.")) return;
    if (grpCreating) return;
    const cleanName = grpName.trim();
    if (!cleanName) {
      setToast("Group নাম লিখুন।");
      return;
    }
    // Strict rule: Creator can ONLY add people from their OWN Friend List (no outsiders)
    const allowedPicked = grpPicked
      .map(norm)
      .filter((k) => k && k !== myKey && acceptedFriendKeys.has(k));

    setGrpCreating(true);
    try {
      const members = Array.from(new Set([myKey, ...allowedPicked]));
      const memberNames: Record<string, string> = { [myKey]: user.name || myKey };
      allowedPicked.forEach((k) => {
        const u = findUser(k);
        memberNames[k] = String(u?.name || k);
      });

      const ref = await addDoc(collection(db, "groupChats"), {
        name: cleanName,
        createdBy: myKey,
        createdByName: user.name || myKey,
        adminKeys: [myKey],
        membersCanAddFriends: grpMembersCanAdd,
        members,
        memberNames,
        at: Date.now(),
      });

      await Promise.all(
        allowedPicked.map((k) =>
          sendUserNotification({
            toKey: k,
            toName: memberNames[k],
            type: "msg_req",
            title: `👥 Added to Group: ${cleanName}`,
            body: `${user.name} আপনাকে "${cleanName}" গ্রুপে যুক্ত করেছেন। CHAT'S → Groups দেখুন!`,
            fromName: user.name,
            fromRole: "user",
          }).catch(() => {})
        )
      );

      setGrpOpen(false);
      setGrpName("");
      setGrpPicked([]);
      setGrpMembersCanAdd(true);
      setTab("groups");
      setThread({
        kind: "group",
        groupId: ref.id,
        title: cleanName,
        memberCount: members.length,
        basePath: `groupChats/${ref.id}`,
        callScope: `grp-${ref.id}`,
      });
      setToast(`"${cleanName}" গ্রুপ তৈরি হয়েছে! আপনি এই গ্রুপের Group Admin।`);
    } catch (err: any) {
      setToast(`গ্রুপ তৈরি করা যায়নি (${err?.code || err?.message || "error"})।`);
    } finally {
      setGrpCreating(false);
    }
  };

  // ── Group Admin & Member Actions (Strictly isolated from App MOD/ADMIN/HOST) ──
  const toggleMembersCanAdd = async (g: GroupChat) => {
    const admins = getGroupAdmins(g);
    if (!admins.includes(myKey) || grpBusy) return;
    setGrpBusy(true);
    try {
      const next = !(g.membersCanAddFriends !== false);
      await updateDoc(doc(db, "groupChats", g.id), { membersCanAddFriends: next });
      setToast(next ? "এখন Group members-রা তাদের friends add করতে পারবেন।" : "এখন শুধুমাত্র Group Admin members add করতে পারবেন।");
    } catch (err: any) {
      setToast(`Update failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const addFriendToGroup = async (g: GroupChat, friendKey: string, friendName: string) => {
    const admins = getGroupAdmins(g);
    const isGrpAdmin = admins.includes(myKey);
    const canAdd = isGrpAdmin || g.membersCanAddFriends !== false;
    if (!canAdd) return setToast("Group Admin members-দের friend add করা বন্ধ রেখেছেন।");
    const fk = norm(friendKey);
    if (!acceptedFriendKeys.has(fk)) return setToast("শুধু আপনার Friend List-এর member-কেই add করা যাবে।");
    if ((g.members || []).map(norm).includes(fk)) return setToast("ইতিমধ্যে গ্রুপে আছেন।");
    if (grpBusy) return;
    setGrpBusy(true);
    try {
      const nextMembers = Array.from(new Set([...(g.members || []).map(norm), fk]));
      const nextNames = { ...(g.memberNames || {}), [fk]: friendName };
      await updateDoc(doc(db, "groupChats", g.id), {
        members: nextMembers,
        memberNames: nextNames,
      });
      sendUserNotification({
        toKey: fk,
        toName: friendName,
        type: "msg_req",
        title: `👥 Added to Group: ${g.name}`,
        body: `${user.name} আপনাকে "${g.name}" গ্রুপে যুক্ত করেছেন।`,
        fromName: user.name,
        fromRole: "user",
      }).catch(() => {});
      setToast(`${friendName}-কে গ্রুপে add করা হয়েছে!`);
    } catch (err: any) {
      setToast(`Add failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const removeMemberFromGroup = async (g: GroupChat, targetKey: string) => {
    const admins = getGroupAdmins(g);
    const tk = norm(targetKey);
    const creator = norm(g.createdBy);
    if (!admins.includes(myKey) || tk === creator || grpBusy) return;
    setGrpBusy(true);
    try {
      const nextMembers = (g.members || []).map(norm).filter((k) => k !== tk);
      const nextAdmins = admins.filter((k) => k !== tk);
      await updateDoc(doc(db, "groupChats", g.id), {
        members: nextMembers,
        adminKeys: nextAdmins,
      });
      setToast("Member-কে গ্রুপ থেকে সরানো হয়েছে।");
    } catch (err: any) {
      setToast(`Remove failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const toggleMemberGroupAdmin = async (g: GroupChat, targetKey: string) => {
    const creator = norm(g.createdBy);
    if (myKey !== creator || grpBusy) return;
    const tk = norm(targetKey);
    if (tk === creator) return;
    setGrpBusy(true);
    try {
      const admins = getGroupAdmins(g);
      const nextAdmins = admins.includes(tk)
        ? admins.filter((k) => k !== tk)
        : Array.from(new Set([...admins, tk]));
      await updateDoc(doc(db, "groupChats", g.id), { adminKeys: nextAdmins });
      setToast(nextAdmins.includes(tk) ? "Group Admin করা হয়েছে।" : "Group Admin সরানো হয়েছে।");
    } catch (err: any) {
      setToast(`Failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const renameGroup = async (g: GroupChat) => {
    const admins = getGroupAdmins(g);
    const nextName = grpRenameDraft.trim();
    if (!admins.includes(myKey) || !nextName || grpBusy) return;
    setGrpBusy(true);
    try {
      await updateDoc(doc(db, "groupChats", g.id), { name: nextName });
      setThread((cur) => (cur && cur.kind === "group" ? { ...cur, title: nextName } : cur));
      setToast("Group নাম পরিবর্তন হয়েছে!");
    } catch (err: any) {
      setToast(`Rename failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const leaveGroup = async (g: GroupChat) => {
    if (grpBusy) return;
    setGrpBusy(true);
    try {
      const nextMembers = (g.members || []).map(norm).filter((k) => k !== myKey);
      const nextAdmins = getGroupAdmins(g).filter((k) => k !== myKey);
      if (nextMembers.length === 0) {
        await deleteDoc(doc(db, "groupChats", g.id));
      } else {
        await updateDoc(doc(db, "groupChats", g.id), {
          members: nextMembers,
          adminKeys: nextAdmins.length > 0 ? nextAdmins : [nextMembers[0]],
        });
      }
      setGrpInfoOpen(false);
      setThread(null);
      setToast("আপনি গ্রুপ থেকে বের হয়েছেন।");
    } catch (err: any) {
      setToast(`Leave failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const deleteGroupByCreator = async (g: GroupChat) => {
    if (norm(g.createdBy) !== myKey || grpBusy) return;
    setGrpBusy(true);
    try {
      await deleteDoc(doc(db, "groupChats", g.id));
      setGrpInfoOpen(false);
      setThread(null);
      setToast("গ্রুপটি delete করা হয়েছে।");
    } catch (err: any) {
      setToast(`Delete failed (${err?.code || "error"})`);
    } finally {
      setGrpBusy(false);
    }
  };

  const inboxRows = useMemo(() => {
    type Row = {
      id: string;
      kind: "dm" | "group";
      title: string;
      pic?: string;
      preview: string;
      at: number;
      unread: boolean;
      online: boolean;
      peerKey?: string;
      group?: GroupChat;
    };
    const rows: Row[] = [];

    acceptedChatKeys.forEach((pk) => {
      const u = findUser(pk);
      const nm = String(u?.name || pk);
      const pic = String(u?.pic || u?.avatar || "");
      const pairId = makePairId(myKey, pk);
      const meta = directMetaMap[pairId];
      const reqFallbackAt =
        friendReqs.find((r) => r.id === pairId)?.at ||
        msgReqs.find((r) => r.id === pairId)?.at ||
        0;
      const lastAt = Number(meta?.lastMsgAt || reqFallbackAt || 0);
      const myReadAt = Number(meta?.lastReadBy?.[mySafeKey] || 0);
      const lastSender = norm(meta?.lastMsgSenderKey);
      const unread = Boolean(meta?.lastMsgAt && lastSender && lastSender !== myKey && lastAt > myReadAt);

      rows.push({
        id: `dm_${pairId}`,
        kind: "dm",
        peerKey: pk,
        title: nm,
        pic,
        preview: formatPreview({
          lastMsg: meta?.lastMsg,
          lastMsgKind: meta?.lastMsgKind,
          lastMsgSenderKey: meta?.lastMsgSenderKey,
          lastMsgSenderName: meta?.lastMsgSenderName || nm,
          myKey,
          isGroup: false,
          fallback: "Tap to start chatting",
        }),
        at: lastAt,
        unread,
        online: isOnline(pk),
      });
    });

    myGroups.forEach((g) => {
      const lastAt = Number(g.lastMsgAt || g.at || 0);
      const myReadAt = Number(g.lastReadBy?.[mySafeKey] || 0);
      const lastSender = norm(g.lastMsgSenderKey);
      const unread = Boolean(g.lastMsgAt && lastSender && lastSender !== myKey && lastAt > myReadAt);

      rows.push({
        id: `grp_${g.id}`,
        kind: "group",
        group: g,
        title: g.name,
        preview: formatPreview({
          lastMsg: g.lastMsg,
          lastMsgKind: g.lastMsgKind,
          lastMsgSenderKey: g.lastMsgSenderKey,
          lastMsgSenderName: g.lastMsgSenderName,
          myKey,
          isGroup: true,
          fallback: `${g.members.length} members`,
        }),
        at: lastAt,
        unread,
        online: false,
      });
    });

    return rows.sort((a, b) => (b.at || 0) - (a.at || 0));
  }, [acceptedChatKeys, users, directMetaMap, friendReqs, msgReqs, myGroups, myKey, mySafeKey, presenceMap, nowTick]);

  const unreadCount = inboxRows.filter((r) => r.unread).length;
  const visibleInboxRows =
    tab === "unread"
      ? inboxRows.filter((r) => r.unread)
      : tab === "groups"
        ? inboxRows.filter((r) => r.kind === "group")
        : inboxRows;

  const activeStripFriends = useMemo(
    () =>
      [...myFriendsList].sort((a, b) => {
        const oa = isOnline(a.key) ? 1 : 0;
        const ob = isOnline(b.key) ? 1 : 0;
        if (ob !== oa) return ob - oa;
        const na = chatNotes[a.key] ? 1 : 0;
        const nb = chatNotes[b.key] ? 1 : 0;
        if (nb !== na) return nb - na;
        return a.name.localeCompare(b.name);
      }),
    [myFriendsList, presenceMap, chatNotes, nowTick]
  );

  const myNote = chatNotes[myKey]?.text || "";

  // Full-Screen Active DM or Group Conversation View
  // STRICT EQUAL ACCESS: Every user (including App Owner/Mod/Admin/Host) operates strictly as role="user", isStaff={false}, isOwnerViewer={false}.
  if (thread) {
    const activeTitle = liveGroup ? liveGroup.name : thread.title;
    const activeMembers = liveGroup ? liveGroup.members || [] : [];
    const activeCount = liveGroup ? activeMembers.length : thread.kind === "group" ? thread.memberCount : 2;
    const activeAdmins = liveGroup ? getGroupAdmins(liveGroup) : [];
    const amGroupAdmin = liveGroup ? activeAdmins.includes(myKey) : false;
    const amGroupCreator = liveGroup ? norm(liveGroup.createdBy) === myKey : false;
    const canAddFriendsNow = liveGroup ? amGroupAdmin || liveGroup.membersCanAddFriends !== false : false;
    const addableFriends = liveGroup
      ? myFriendsList.filter((f) => !activeMembers.map(norm).includes(f.key))
      : [];

    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 1550,
          display: "grid",
          gridTemplateRows: "auto auto 1fr",
          gap: 8,
          padding: "12px 12px 16px",
          background:
            "radial-gradient(circle at top right, rgba(14,165,233,0.2), transparent 42%), radial-gradient(circle at top left, rgba(16,185,129,0.18), transparent 40%), #050a07",
          color: "#f8fafc",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => {
                setGrpInfoOpen(false);
                setThread(null);
              }}
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.18)",
                background: "rgba(255,255,255,0.08)",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <ArrowLeft size={16} />
            </button>
            <AvatarBadge name={activeTitle} pic={thread.kind === "dm" ? thread.pic : ""} size={36} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {activeTitle}
              </div>
              {thread.kind === "group" && (
                <div style={{ fontSize: 10, color: "#6ee7b7", fontWeight: 700 }}>
                  {activeCount} members{amGroupAdmin ? " · Group Admin" : ""}
                </div>
              )}
            </div>
          </div>

          {thread.kind === "group" && liveGroup && (
            <button
              type="button"
              onClick={() => {
                setGrpRenameDraft(liveGroup.name);
                setGrpInfoOpen(true);
              }}
              style={{
                padding: "6px 10px",
                borderRadius: 999,
                border: "1px solid rgba(56,189,248,0.45)",
                background: "rgba(56,189,248,0.14)",
                color: "#bae6fd",
                fontSize: 10.5,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Settings size={13} /> Members
            </button>
          )}
        </div>

        <CallBar
          scope={thread.callScope}
          peerId={myKey}
          name={user.name}
          role="user"
          avatar={myPic}
          title={thread.kind === "dm" ? activeTitle.toUpperCase() : `${activeTitle.toUpperCase()} CALL`}
          compact
        />

        <div style={{ minHeight: 0, overflow: "hidden" }}>
          <RealtimeChatBox
            basePath={thread.basePath}
            meKey={myKey}
            meName={user.name}
            avatar={myPic || user.name.slice(0, 1).toUpperCase()}
            role="user"
            isOwnerViewer={false}
            canSend
            isStaff={false}
            quickReplies={[]}
            fullPage
          />
        </div>

        {toast && (
          <div
            style={{
              position: "fixed",
              left: 16,
              right: 16,
              bottom: 76,
              zIndex: 1700,
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(6,78,59,0.96)",
              border: "1px solid rgba(52,211,153,0.5)",
              color: "#ecfdf5",
              fontSize: 11.5,
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            {toast}
          </div>
        )}

        {/* Group Settings, Admin Rules & Friend-List Member Picker */}
        {grpInfoOpen && liveGroup && (
          <div
            onClick={() => setGrpInfoOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1750,
              background: "rgba(0,0,0,0.8)",
              backdropFilter: "blur(5px)",
              display: "grid",
              placeItems: "center",
              padding: 14,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="guide-card"
              style={{
                width: "min(430px, 100%)",
                maxHeight: "84vh",
                overflowY: "auto",
                display: "grid",
                gap: 11,
                background: "linear-gradient(160deg, #0b1612, #060a08)",
                borderColor: "rgba(56,189,248,0.45)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <b style={{ fontSize: 15, color: "#7dd3fc" }}>{liveGroup.name}</b>
                  <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                    {activeCount} members · Created by {liveGroup.createdByName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGrpInfoOpen(false)}
                  style={{ width: 32, height: 32, borderRadius: 999, border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>

              {/* Group Admin Settings (strictly Group Admin, NOT App Admin!) */}
              {amGroupAdmin && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: "rgba(250,204,21,0.07)",
                    border: "1px solid rgba(250,204,21,0.3)",
                    display: "grid",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 900, color: "#fde047" }}>
                    <Crown size={14} /> GROUP ADMIN SETTINGS
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      value={grpRenameDraft}
                      onChange={(e) => setGrpRenameDraft(e.target.value)}
                      placeholder="Group name..."
                      style={{ flex: 1, minWidth: 0, padding: "7px 10px", fontSize: 12 }}
                    />
                    <button
                      type="button"
                      disabled={grpBusy}
                      className="button-submit"
                      style={{ padding: "7px 11px", fontSize: 11 }}
                      onClick={() => renameGroup(liveGroup)}
                    >
                      Rename
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={grpBusy}
                    onClick={() => toggleMembersCanAdd(liveGroup)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: `1px solid ${liveGroup.membersCanAddFriends !== false ? "rgba(52,211,153,0.48)" : "rgba(248,113,113,0.45)"}`,
                      background: liveGroup.membersCanAddFriends !== false ? "rgba(16,185,129,0.14)" : "rgba(239,68,68,0.12)",
                      color: "#f8fafc",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    <span>Members can add their friends</span>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: liveGroup.membersCanAddFriends !== false ? "#10b981" : "#ef4444",
                        color: liveGroup.membersCanAddFriends !== false ? "#03110c" : "#fff",
                        fontSize: 9.5,
                        fontWeight: 900,
                      }}
                    >
                      {liveGroup.membersCanAddFriends !== false ? "ON" : "OFF"}
                    </span>
                  </button>
                </div>
              )}

              {/* Add from OWN Friend List ONLY */}
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: "#6ee7b7" }}>
                  ADD FROM YOUR FRIEND LIST
                </div>
                {!canAddFriendsNow ? (
                  <div style={{ fontSize: 11, color: "#fca5a5", padding: "8px 10px", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.28)" }}>
                    🔒 Only the Group Admin can add members to this group.
                  </div>
                ) : addableFriends.length === 0 ? (
                  <div style={{ fontSize: 11, color: "#94a3b8", padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,0.04)" }}>
                    {myFriendsList.length === 0
                      ? "আপনার Friend List খালি। আগে Friends add করুন — বাইরের কাউকে গ্রুপে add করা যাবে না।"
                      : "আপনার সব friend ইতিমধ্যে এই গ্রুপে আছেন।"}
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 5, maxHeight: 150, overflowY: "auto" }}>
                    {addableFriends.map((f) => (
                      <div
                        key={f.key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 9px",
                          borderRadius: 10,
                          background: "rgba(255,255,255,0.04)",
                          border: "1px solid rgba(255,255,255,0.09)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <AvatarBadge name={f.name} pic={f.pic} size={28} />
                          <span style={{ fontSize: 12, fontWeight: 800 }}>{f.name}</span>
                        </div>
                        <button
                          type="button"
                          disabled={grpBusy}
                          onClick={() => addFriendToGroup(liveGroup, f.key, f.name)}
                          style={{
                            padding: "4px 10px",
                            borderRadius: 8,
                            border: "none",
                            background: "linear-gradient(135deg,#10b981,#06b6d4)",
                            color: "#03110c",
                            fontSize: 10.5,
                            fontWeight: 900,
                            cursor: "pointer",
                          }}
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Members List */}
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: "#cbd5e1" }}>
                  MEMBERS ({activeCount})
                </div>
                <div style={{ display: "grid", gap: 5, maxHeight: 200, overflowY: "auto" }}>
                  {activeMembers.map((mk) => {
                    const mKey = norm(mk);
                    const u = findUser(mKey);
                    const mName = String(u?.name || liveGroup.memberNames?.[mk] || liveGroup.memberNames?.[mKey] || mKey);
                    const mPic = String(u?.pic || u?.avatar || "");
                    const isMemCreator = mKey === norm(liveGroup.createdBy);
                    const isMemAdmin = activeAdmins.includes(mKey);
                    return (
                      <div
                        key={mKey}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          padding: "7px 9px",
                          borderRadius: 10,
                          background: "rgba(255,255,255,0.04)",
                          border: `1px solid ${isMemAdmin ? "rgba(250,204,21,0.3)" : "rgba(255,255,255,0.08)"}`,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                          <AvatarBadge name={mName} pic={mPic} size={30} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 800, color: "#f8fafc", display: "flex", alignItems: "center", gap: 5 }}>
                              <span>{mName}</span>
                              {mKey === myKey && <span style={{ fontSize: 9.5, color: "#6ee7b7" }}>(You)</span>}
                            </div>
                            {isMemAdmin && (
                              <div style={{ fontSize: 9.5, fontWeight: 900, color: "#fde047", display: "inline-flex", alignItems: "center", gap: 3 }}>
                                <Crown size={10} /> {isMemCreator ? "Creator · Group Admin" : "Group Admin"}
                              </div>
                            )}
                          </div>
                        </div>

                        {amGroupAdmin && !isMemCreator && mKey !== myKey && (
                          <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                            {amGroupCreator && (
                              <button
                                type="button"
                                disabled={grpBusy}
                                title={isMemAdmin ? "Remove Group Admin" : "Make Group Admin"}
                                onClick={() => toggleMemberGroupAdmin(liveGroup, mKey)}
                                style={{
                                  padding: "4px 6px",
                                  borderRadius: 7,
                                  border: "1px solid rgba(250,204,21,0.4)",
                                  background: isMemAdmin ? "rgba(250,204,21,0.2)" : "rgba(255,255,255,0.05)",
                                  color: "#fde047",
                                  cursor: "pointer",
                                }}
                              >
                                <Shield size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={grpBusy}
                              title="Remove from group"
                              onClick={() => removeMemberFromGroup(liveGroup, mKey)}
                              style={{
                                padding: "4px 6px",
                                borderRadius: 7,
                                border: "1px solid rgba(248,113,113,0.4)",
                                background: "rgba(239,68,68,0.14)",
                                color: "#fca5a5",
                                cursor: "pointer",
                              }}
                            >
                              <UserMinus size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
                <button
                  type="button"
                  disabled={grpBusy}
                  onClick={() => leaveGroup(liveGroup)}
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 10,
                    border: "1px solid rgba(248,113,113,0.4)",
                    background: "rgba(239,68,68,0.1)",
                    color: "#fca5a5",
                    fontSize: 11,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    cursor: "pointer",
                  }}
                >
                  <LogOut size={13} /> Leave Group
                </button>
                {amGroupCreator && (
                  <button
                    type="button"
                    disabled={grpBusy}
                    onClick={() => deleteGroupByCreator(liveGroup)}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(239,68,68,0.6)",
                      background: "rgba(239,68,68,0.22)",
                      color: "#fecaca",
                      fontSize: 11,
                      fontWeight: 900,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={13} /> Delete Group
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="home-wrap" style={{ background: "#050806" }}>
      <div className="home-container" style={{ display: "grid", gap: 12, paddingBottom: 24 }}>
        {/* Messenger-Style Top Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "2px 2px 0",
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 28,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              color: "#f8fafc",
              lineHeight: 1.1,
            }}
          >
            chats<span style={{ color: "#39ff14" }}>.</span>
          </h1>
          <button
            type="button"
            aria-label="New Group"
            title="New Group"
            onClick={() => {
              setGrpName("");
              setGrpPicked([]);
              setGrpMembersCanAdd(true);
              setGrpOpen(true);
            }}
            style={{
              width: 42,
              height: 42,
              borderRadius: 999,
              border: "none",
              background: "rgba(255,255,255,0.08)",
              color: "#f8fafc",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
            }}
          >
            <SquarePen size={19} />
          </button>
        </div>

        {/* Clean Dark Search Bar */}
        <div style={{ position: "relative" }}>
          <Search
            size={16}
            color="#94a3b8"
            style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search players or start a chat"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "11px 38px 11px 40px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.07)",
              background: "#141816",
              color: "#f8fafc",
              fontSize: 14,
              outline: "none",
            }}
          />
          {searchQ && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQ("")}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                width: 28,
                height: 28,
                borderRadius: 999,
                background: "rgba(255,255,255,0.08)",
                border: "none",
                color: "#cbd5e1",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {toast && (
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(16,185,129,0.14)",
              border: "1px solid rgba(52,211,153,0.34)",
              color: "#a7f3d0",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {toast}
          </div>
        )}

        {/* Horizontal Notes & Active Friends Strip (Messenger Style) */}
        {!q && (
          <div
            style={{
              display: "flex",
              gap: 14,
              overflowX: "auto",
              padding: "24px 2px 4px",
              scrollbarWidth: "none",
            }}
          >
            {/* My Note Tile */}
            <button
              type="button"
              onClick={() => {
                setNoteDraft(myNote);
                setNoteModalOpen(true);
              }}
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                background: "none",
                border: "none",
                padding: 0,
                width: 68,
                flexShrink: 0,
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: -20,
                  left: "50%",
                  transform: "translateX(-50%)",
                  maxWidth: 74,
                  padding: "3px 8px",
                  borderRadius: 12,
                  background: "#1c2220",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: myNote ? "#f8fafc" : "#94a3b8",
                  fontSize: 9.5,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {myNote || "Add note..."}
              </span>
              <div style={{ position: "relative" }}>
                <AvatarBadge name={user.name || "Me"} pic={myPic} size={58} />
                <span
                  style={{
                    position: "absolute",
                    right: -2,
                    bottom: 0,
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "#262d2a",
                    border: "2.5px solid #050806",
                    color: "#f8fafc",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Plus size={12} />
                </span>
              </div>
              <span style={{ fontSize: 11.5, color: "#cbd5e1", fontWeight: 600, maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {myNote ? "Your note" : "Add note"}
              </span>
            </button>

            {/* Friends in Strip */}
            {activeStripFriends.map((f, idx) => {
              const online = isOnline(f.key);
              const note = chatNotes[f.key]?.text || "";
              const firstName = f.name.split(" ")[0] || f.name;
              const ringColors = ["#f59e0b", "#0ea5e9", "#10b981", "#ec4899"];
              const ring = note || online ? ringColors[idx % ringColors.length] : undefined;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => openDirectChat(f.key)}
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                    background: "none",
                    border: "none",
                    padding: 0,
                    width: 68,
                    flexShrink: 0,
                    cursor: "pointer",
                  }}
                >
                  {note && (
                    <span
                      style={{
                        position: "absolute",
                        top: -20,
                        left: "50%",
                        transform: "translateX(-50%)",
                        maxWidth: 74,
                        padding: "3px 8px",
                        borderRadius: 12,
                        background: "#1c2220",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "#f8fafc",
                        fontSize: 9.5,
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {note}
                    </span>
                  )}
                  <AvatarBadge name={f.name} pic={f.pic} size={58} online={online} ringColor={ring} />
                  <span style={{ fontSize: 11.5, color: "#e2e8f0", fontWeight: 600, maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {firstName}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Live Search Results */}
        {q && (
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: "#94a3b8", paddingLeft: 4 }}>
              Search results · {searchResults.length}
            </div>
            {searchResults.length === 0 ? (
              <div style={{ fontSize: 13, color: "#94a3b8", textAlign: "center", padding: 24 }}>
                কোনো member পাওয়া যায়নি।
              </div>
            ) : (
              searchResults.map((u) => {
                const tk = userKey(u);
                const nm = String(u.name || u.docId);
                const pic = String(u.pic || u.avatar || "");
                const pair = makePairId(myKey, tk);
                const isFriend = acceptedFriendKeys.has(tk);
                const canChat = acceptedChatKeys.has(tk);
                const pendingFr = friendReqs.find((r) => r.id === pair && r.status === "pending");

                return (
                  <div
                    key={u.docId}
                    style={{
                      padding: "10px 4px",
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <AvatarBadge name={nm} pic={pic} size={48} online={isOnline(tk)} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: "#f8fafc" }}>
                          {nm}{" "}
                          {u.username && (
                            <span style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 500 }}>
                              @{String(u.username).replace(/^@/, "")}
                            </span>
                          )}
                        </div>
                        <ProfileMeta u={u} />
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, paddingLeft: 60, flexWrap: "wrap" }}>
                      {isFriend ? (
                        <span style={{ padding: "6px 10px", fontSize: 11.5, color: "#4ade80", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <UserCheck size={14} /> Friends
                        </span>
                      ) : pendingFr ? (
                        <span style={{ padding: "6px 10px", fontSize: 11.5, color: "#fde047", fontWeight: 700 }}>
                          Request sent
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => sendFriendReq(u)}
                          style={{
                            padding: "7px 14px",
                            borderRadius: 999,
                            border: "none",
                            background: "#16a34a",
                            color: "#031108",
                            fontSize: 12,
                            fontWeight: 800,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            cursor: "pointer",
                          }}
                        >
                          <UserPlus size={14} /> Add Friend
                        </button>
                      )}

                      {canChat ? (
                        <button
                          type="button"
                          onClick={() => openDirectChat(tk)}
                          style={{
                            padding: "7px 14px",
                            borderRadius: 999,
                            border: "1px solid rgba(56,189,248,0.45)",
                            background: "rgba(14,165,233,0.16)",
                            color: "#7dd3fc",
                            fontSize: 12,
                            fontWeight: 800,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            cursor: "pointer",
                          }}
                        >
                          <MessageCircle size={14} /> Message
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setMsgReqTarget(u);
                            setMsgReqIntro("");
                          }}
                          style={{
                            padding: "7px 14px",
                            borderRadius: 999,
                            border: "1px solid rgba(255,255,255,0.16)",
                            background: "rgba(255,255,255,0.06)",
                            color: "#f8fafc",
                            fontSize: 12,
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            cursor: "pointer",
                          }}
                        >
                          <MessageSquarePlus size={14} /> Request
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Filter Bar (All / Unread / Groups / Friends / Requests) */}
        <div
          style={{
            display: "flex",
            gap: 6,
            overflowX: "auto",
            padding: "2px 0",
            scrollbarWidth: "none",
          }}
        >
          {(
            [
              { k: "all", label: "All" },
              { k: "unread", label: unreadCount > 0 ? `Unread (${unreadCount})` : "Unread" },
              { k: "groups", label: "Groups" },
              { k: "friends", label: "Friends" },
              { k: "requests", label: "Requests", badge: totalIncoming },
            ] as { k: Tab; label: string; badge?: number }[]
          ).map((t) => {
            const active = tab === t.k;
            return (
              <button
                key={t.k}
                type="button"
                onClick={() => setTab(t.k)}
                style={{
                  position: "relative",
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                  padding: "7px 15px",
                  minHeight: 34,
                  borderRadius: 999,
                  border: "none",
                  background: active ? "rgba(14,165,233,0.22)" : "rgba(255,255,255,0.06)",
                  color: active ? "#7dd3fc" : "#cbd5e1",
                  fontSize: 13,
                  fontWeight: active ? 800 : 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>{t.label}</span>
                {t.badge && t.badge > 0 ? (
                  <span
                    style={{
                      minWidth: 18,
                      height: 18,
                      padding: "0 5px",
                      borderRadius: 999,
                      background: "#ef4444",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 900,
                      display: "grid",
                      placeItems: "center",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {t.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* CONVERSATION LIST (All / Unread / Groups) */}
        {(tab === "all" || tab === "unread" || tab === "groups") && (
          <div style={{ display: "grid", gap: 2 }}>
            {tab === "groups" && (
              <button
                type="button"
                onClick={() => {
                  setGrpName("");
                  setGrpPicked([]);
                  setGrpMembersCanAdd(true);
                  setGrpOpen(true);
                }}
                style={{
                  marginBottom: 6,
                  padding: "10px 14px",
                  borderRadius: 14,
                  border: "1px solid rgba(56,189,248,0.32)",
                  background: "rgba(14,165,233,0.1)",
                  color: "#7dd3fc",
                  fontSize: 13,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Plus size={16} /> Create New Group
              </button>
            )}

            {visibleInboxRows.length === 0 ? (
              <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 13, padding: "36px 16px" }}>
                {tab === "unread"
                  ? "কোনো আনরিড মেসেজ নেই।"
                  : tab === "groups"
                    ? "আপনি এখনো কোনো গ্রুপে নেই। নতুন গ্রুপ তৈরি করুন!"
                    : "উপরে কারও Main Name লিখে সার্চ দিয়ে chat শুরু করুন বা নতুন Group তৈরি করুন।"}
              </div>
            ) : (
              visibleInboxRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => {
                    if (row.kind === "dm" && row.peerKey) {
                      openDirectChat(row.peerKey);
                    } else if (row.kind === "group" && row.group) {
                      const g = row.group;
                      setThread({
                        kind: "group",
                        groupId: g.id,
                        title: g.name,
                        memberCount: g.members.length,
                        basePath: `groupChats/${g.id}`,
                        callScope: `grp-${g.id}`,
                      });
                    }
                  }}
                  style={{
                    width: "100%",
                    minHeight: 68,
                    padding: "9px 4px",
                    border: "none",
                    borderRadius: 14,
                    background: "transparent",
                    display: "flex",
                    alignItems: "center",
                    gap: 13,
                    textAlign: "left",
                    color: "#f8fafc",
                    cursor: "pointer",
                  }}
                >
                  {row.kind === "dm" ? (
                    <AvatarBadge name={row.title} pic={row.pic} size={52} online={row.online} />
                  ) : (
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: "50%",
                        background: "linear-gradient(135deg, rgba(14,165,233,0.28), rgba(16,185,129,0.22))",
                        border: "1px solid rgba(56,189,248,0.38)",
                        display: "grid",
                        placeItems: "center",
                        color: "#7dd3fc",
                        flexShrink: 0,
                      }}
                    >
                      <Users size={22} />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 3 }}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                      <span
                        style={{
                          fontSize: 15.5,
                          fontWeight: row.unread ? 800 : 600,
                          color: row.unread ? "#ffffff" : "#f1f5f9",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.title}
                      </span>
                      {row.at > 0 && (
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: row.unread ? 700 : 500,
                            color: row.unread ? "#7dd3fc" : "#94a3b8",
                            fontVariantNumeric: "tabular-nums",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          {fmtChatTime12h(row.at)}
                        </span>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span
                        style={{
                          fontSize: 13.5,
                          fontWeight: row.unread ? 700 : 400,
                          color: row.unread ? "#f8fafc" : "#94a3b8",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.preview}
                      </span>
                      {row.unread && (
                        <span
                          aria-label="Unread"
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            background: "#0ea5e9",
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* FRIENDS TAB */}
        {tab === "friends" && (
          <div style={{ display: "grid", gap: 4 }}>
            {acceptedFriendKeys.size === 0 ? (
              <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 13, padding: 28 }}>
                এখনো কোনো friend নেই। উপরে Main Name লিখে search করুন!
              </div>
            ) : (
              Array.from(acceptedFriendKeys).map((fk) => {
                const u = findUser(fk);
                const nm = String(u?.name || fk);
                const pic = String(u?.pic || u?.avatar || "");
                const pair = makePairId(myKey, fk);
                return (
                  <div
                    key={fk}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 4px",
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <AvatarBadge name={nm} pic={pic} size={46} online={isOnline(fk)} />
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 14, color: "#f8fafc" }}>{nm}</b>
                        {u && <ProfileMeta u={u} />}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => openDirectChat(fk)}
                        style={{
                          padding: "7px 13px",
                          borderRadius: 999,
                          border: "none",
                          background: "rgba(14,165,233,0.2)",
                          color: "#7dd3fc",
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        Chat
                      </button>
                      <button
                        type="button"
                        className="logout-btn"
                        style={{ padding: "6px 10px", fontSize: 11, color: "#fda4af" }}
                        onClick={() => deleteDoc(doc(db, "friendRequests", pair))}
                      >
                        Unfriend
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* REQUESTS TAB */}
        {tab === "requests" && (
          <div style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "#6ee7b7", paddingLeft: 2 }}>
                Friend requests · {incomingFriendReqs.length}
              </div>
              {incomingFriendReqs.length === 0 ? (
                <div style={{ fontSize: 12.5, color: "#94a3b8", paddingLeft: 2 }}>No pending friend requests.</div>
              ) : (
                incomingFriendReqs.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 4px",
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <AvatarBadge name={r.fromName} pic={r.fromPic} size={44} />
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 14, color: "#f8fafc" }}>{r.fromName}</b>
                        <div style={{ fontSize: 11.5, color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>
                          {fmtChatTime12h(r.at)} · {fmtExact12h(r.at)}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => decideFriendReq(r, "accepted")}
                        style={{ padding: "7px 12px", borderRadius: 999, border: "none", background: "#22c55e", color: "#031108", fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => decideFriendReq(r, "declined")}
                        style={{ padding: "7px 11px", borderRadius: 999, border: "1px solid rgba(248,113,113,0.4)", background: "transparent", color: "#fca5a5", fontWeight: 700, fontSize: 11.5, cursor: "pointer" }}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "#7dd3fc", paddingLeft: 2 }}>
                Message requests · {incomingMsgReqs.length}
              </div>
              {incomingMsgReqs.length === 0 ? (
                <div style={{ fontSize: 12.5, color: "#94a3b8", paddingLeft: 2 }}>No pending message requests.</div>
              ) : (
                incomingMsgReqs.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: "grid",
                      gap: 8,
                      padding: "10px 4px",
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <AvatarBadge name={r.fromName} pic={r.fromPic} size={44} />
                        <div style={{ minWidth: 0 }}>
                          <b style={{ fontSize: 14, color: "#f8fafc" }}>{r.fromName}</b>
                          <div style={{ fontSize: 12.5, color: "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {r.intro || "Wants to message you"}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: "#94a3b8", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                        {fmtChatTime12h(r.at)}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 8, paddingLeft: 54 }}>
                      <button
                        type="button"
                        onClick={() => decideMsgReq(r, "accepted")}
                        style={{ flex: 1, padding: "7px 12px", borderRadius: 999, border: "none", background: "#0ea5e9", color: "#031116", fontWeight: 800, fontSize: 12, cursor: "pointer" }}
                      >
                        Accept & Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => decideMsgReq(r, "declined")}
                        style={{ padding: "7px 12px", borderRadius: 999, border: "1px solid rgba(248,113,113,0.4)", background: "transparent", color: "#fca5a5", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Share Note Modal */}
      {noteModalOpen && (
        <div
          onClick={() => setNoteModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1850,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(5px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(360px, 100%)",
              padding: 16,
              borderRadius: 20,
              background: "#0d1210",
              border: "1px solid rgba(255,255,255,0.12)",
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ fontSize: 15, color: "#f8fafc" }}>Your note</b>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setNoteModalOpen(false)}
                style={{ width: 32, height: 32, borderRadius: 999, border: "none", background: "rgba(255,255,255,0.08)", color: "#fff", cursor: "pointer" }}
              >
                <X size={15} />
              </button>
            </div>
            <input
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              maxLength={42}
              placeholder="Share a quick thought (e.g. Ready for scrims!)"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "10px 13px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "#050806",
                color: "#f8fafc",
                fontSize: 13.5,
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "#94a3b8" }}>
              <span>Visible to friends above your avatar</span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>{noteDraft.length}/42</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                disabled={noteSaving}
                className="button-submit"
                style={{ flex: 1 }}
                onClick={saveMyNote}
              >
                {noteSaving ? "Saving..." : "Save note"}
              </button>
              {myNote && (
                <button
                  type="button"
                  disabled={noteSaving}
                  className="logout-btn"
                  style={{ color: "#fca5a5", borderColor: "rgba(248,113,113,0.4)" }}
                  onClick={() => {
                    setNoteDraft("");
                    deleteDoc(doc(db, "chatNotes", mySafeKey)).catch(() => {});
                    setNoteModalOpen(false);
                    setToast("Note মুছে ফেলা হয়েছে।");
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Message Request Modal */}
      {msgReqTarget && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1850, background: "rgba(0,0,0,0.8)", display: "grid", placeItems: "center", padding: 16 }}>
          <div className="guide-card" style={{ width: "min(400px, 100%)", display: "grid", gap: 10, borderColor: "#38bdf8" }}>
            <b style={{ fontSize: 14, color: "#7dd3fc" }}>Message Request → {msgReqTarget.name}</b>
            <textarea
              rows={3}
              value={msgReqIntro}
              onChange={(e) => setMsgReqIntro(e.target.value)}
              placeholder="Write a short intro message..."
            />
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="button-submit" style={{ flex: 1 }} onClick={sendMessageReq}>
                Send Request
              </button>
              <button type="button" className="logout-btn" onClick={() => setMsgReqTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Group Modal (Friend-List ONLY + Group Admin Permissions) */}
      {grpOpen && (
        <div
          onClick={() => setGrpOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1850, background: "rgba(0,0,0,0.82)", display: "grid", placeItems: "center", padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="guide-card"
            style={{ width: "min(420px, 100%)", maxHeight: "82vh", overflowY: "auto", display: "grid", gap: 10, borderColor: "#39ff14" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <b style={{ fontSize: 15, color: "#39ff14" }}>Create Group Chat</b>
                <div style={{ fontSize: 10, color: "#fde047", fontWeight: 700 }}>
                  You will be the Group Admin of this group
                </div>
              </div>
              <button type="button" className="logout-btn" onClick={() => setGrpOpen(false)}>✕</button>
            </div>

            <input
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder="Group Name (e.g. Squad Practice)"
            />

            <button
              type="button"
              onClick={() => setGrpMembersCanAdd((v) => !v)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 10px",
                borderRadius: 10,
                border: `1px solid ${grpMembersCanAdd ? "rgba(52,211,153,0.45)" : "rgba(248,113,113,0.42)"}`,
                background: grpMembersCanAdd ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.1)",
                color: "#f8fafc",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              <span>Members can add their friends</span>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: grpMembersCanAdd ? "#10b981" : "#ef4444",
                  color: grpMembersCanAdd ? "#03110c" : "#fff",
                  fontSize: 9.5,
                  fontWeight: 900,
                }}
              >
                {grpMembersCanAdd ? "ON" : "OFF"}
              </span>
            </button>

            <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>
              Add from your Friend List only ({grpPicked.length} selected):
            </div>

            <div style={{ display: "grid", gap: 5, maxHeight: 220, overflowY: "auto" }}>
              {myFriendsList.length === 0 ? (
                <div style={{ fontSize: 11, color: "#94a3b8", padding: "10px 12px", borderRadius: 10, background: "rgba(255,255,255,0.04)" }}>
                  আপনার Friend List-এ এখনো কেউ নেই। শুধু Friend List-এর member-কেই add করতে পারবেন। চাইলে এখন গ্রুপ তৈরি করে পরে Friend add করতে পারবেন।
                </div>
              ) : (
                myFriendsList.map((f) => {
                  const checked = grpPicked.includes(f.key);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() =>
                        setGrpPicked((prev) =>
                          prev.includes(f.key) ? prev.filter((x) => x !== f.key) : [...prev, f.key]
                        )
                      }
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "7px 9px",
                        borderRadius: 10,
                        border: `1px solid ${checked ? "#39ff14" : "rgba(255,255,255,0.12)"}`,
                        background: checked ? "rgba(57,255,20,0.14)" : "rgba(255,255,255,0.03)",
                        color: "#fff",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <AvatarBadge name={f.name} pic={f.pic} size={28} />
                        <span style={{ fontSize: 12, fontWeight: 800 }}>{f.name}</span>
                      </div>
                      {checked && <Check size={15} color="#39ff14" />}
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="button"
              disabled={grpCreating}
              className="button-submit"
              onClick={createGroup}
            >
              {grpCreating ? "Creating..." : "Create & Open Group"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

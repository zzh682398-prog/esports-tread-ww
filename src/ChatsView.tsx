import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import {
  ArrowLeft,
  Check,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "./firebase";
import type { UserAcc } from "./HomeView";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import { SocialLogo, type AppName } from "./SocialLogo";
import { canSeeModTab, resolveStaffRole, type StaffRole } from "./modService";
import { sendUserNotification } from "./notificationService";

type Tab = "chats" | "friends" | "requests" | "groups";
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
  members: string[];
  memberNames: Record<string, string>;
  at: number;
};
type ActiveThread =
  | { kind: "dm"; pairId: string; peerKey: string; title: string; pic?: string; basePath: string; callScope: string }
  | { kind: "group"; groupId: string; title: string; memberCount: number; basePath: string; callScope: string };

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const makePairId = (a: string, b: string) => [norm(a), norm(b)].sort().join("__");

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

function AvatarBadge({ name, pic, size = 44 }: { name: string; pic?: string; size?: number }) {
  if (pic) {
    return (
      <img
        src={pic}
        alt={name}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          border: "2px solid rgba(57,255,20,0.65)",
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)",
        color: "#03110c",
        fontSize: Math.round(size * 0.4),
        fontWeight: 900,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      {(name || "U")[0]?.toUpperCase()}
    </div>
  );
}

export default function ChatsView({ user }: { user: UserAcc }) {
  const [tab, setTab] = useState<Tab>("chats");
  const [role, setRole] = useState<StaffRole>("user");
  const [searchQ, setSearchQ] = useState("");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [friendReqs, setFriendReqs] = useState<FriendReq[]>([]);
  const [msgReqs, setMsgReqs] = useState<MsgReq[]>([]);
  const [groups, setGroups] = useState<GroupChat[]>([]);
  const [thread, setThread] = useState<ActiveThread | null>(null);
  const [toast, setToast] = useState("");

  // Create Group Modal
  const [grpOpen, setGrpOpen] = useState(false);
  const [grpName, setGrpName] = useState("");
  const [grpPicked, setGrpPicked] = useState<string[]>([]);

  // Message Request composer
  const [msgReqTarget, setMsgReqTarget] = useState<UserProfile | null>(null);
  const [msgReqIntro, setMsgReqIntro] = useState("");

  const myKey = norm(user.email || user.username || user.name);
  const myProfile = users.find((u) => norm(u.email || u.docId) === myKey);
  const myPic = String(myProfile?.pic || myProfile?.avatar || "");

  useEffect(() => {
    resolveStaffRole(user).then(setRole).catch(() => {});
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
              .sort((a, b) => (b.at || 0) - (a.at || 0))
          ),
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const userKey = (u: UserProfile) => norm(u.email || u.docId);
  const findUser = (key: string) => users.find((u) => userKey(u) === norm(key));

  // Derive relationships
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

  const incomingFriendReqs = friendReqs.filter((r) => norm(r.toKey) === myKey && r.status === "pending");
  const incomingMsgReqs = msgReqs.filter((r) => norm(r.toKey) === myKey && r.status === "pending");
  const totalIncoming = incomingFriendReqs.length + incomingMsgReqs.length;

  const myGroups = groups.filter((g) => Array.isArray(g.members) && g.members.includes(myKey));

  const q = norm(searchQ);
  const searchResults = q
    ? users.filter(
        (u) =>
          userKey(u) !== myKey &&
          [u.name, u.username, u.ign].some((v) => norm(String(v || "")).includes(q))
      )
    : [];

  const sendFriendReq = async (target: UserProfile) => {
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
      fromRole: role,
    });
    setToast(`${tn}-কে Friend Request পাঠানো হয়েছে! ✅`);
  };

  const decideFriendReq = async (r: FriendReq, next: "accepted" | "declined") => {
    await setDoc(doc(db, "friendRequests", r.id), { status: next, at: Date.now() }, { merge: true });
    if (next === "accepted") {
      await sendUserNotification({
        toKey: r.fromKey,
        toName: r.fromName,
        type: "friend_req",
        title: `✅ ${user.name} accepted your Friend Request`,
        body: `এখন CHAT'S থেকে সরাসরি message ও call করতে পারবেন!`,
        fromName: user.name,
        fromRole: role,
      });
    }
    setToast(next === "accepted" ? `${r.fromName} এখন আপনার Friend! 🎉` : "Request declined.");
  };

  const sendMessageReq = async () => {
    if (!msgReqTarget) return;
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
      fromRole: role,
    });
    setMsgReqTarget(null);
    setMsgReqIntro("");
    setToast(`${tn}-কে Message Request পাঠানো হয়েছে! 💬`);
  };

  const decideMsgReq = async (r: MsgReq, next: "accepted" | "declined") => {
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
    if (!grpName.trim()) return setToast("Group নাম লিখুন।");
    if (grpPicked.length === 0) return setToast("কমপক্ষে ১ জন member সিলেক্ট করুন।");
    const members = Array.from(new Set([myKey, ...grpPicked]));
    const memberNames: Record<string, string> = { [myKey]: user.name };
    grpPicked.forEach((k) => {
      const u = findUser(k);
      memberNames[k] = String(u?.name || k);
    });
    const ref = await addDoc(collection(db, "groupChats"), {
      name: grpName.trim(),
      createdBy: myKey,
      createdByName: user.name,
      members,
      memberNames,
      at: Date.now(),
    });
    grpPicked.forEach((k) => {
      sendUserNotification({
        toKey: k,
        toName: memberNames[k],
        type: "msg_req",
        title: `👥 Added to Group: ${grpName.trim()}`,
        body: `${user.name} আপনাকে "${grpName.trim()}" গ্রুপে যুক্ত করেছেন। CHAT'S → Groups দেখুন!`,
        fromName: user.name,
        fromRole: role,
      }).catch(() => {});
    });
    setGrpOpen(false);
    setGrpName("");
    setGrpPicked([]);
    setTab("groups");
    setThread({
      kind: "group",
      groupId: ref.id,
      title: grpName.trim(),
      memberCount: members.length,
      basePath: `groupChats/${ref.id}`,
      callScope: `grp-${ref.id}`,
    });
  };

  // Full-Screen Active DM or Group Conversation View
  if (thread) {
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
              onClick={() => setThread(null)}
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
            <AvatarBadge name={thread.title} pic={thread.kind === "dm" ? thread.pic : ""} size={36} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {thread.title}
              </div>
              <div style={{ fontSize: 10, color: "#6ee7b7", fontWeight: 700 }}>
                {thread.kind === "dm"
                  ? "Direct Message · Voice · Video · Screen Share"
                  : `Group Chat · ${thread.memberCount} members`}
              </div>
            </div>
          </div>
          {thread.kind === "group" && (
            <button
              type="button"
              className="logout-btn"
              style={{ color: "#fca5a5", fontSize: 10, padding: "5px 8px" }}
              onClick={async () => {
                await deleteDoc(doc(db, "groupChats", thread.groupId)).catch(() => {});
                setThread(null);
              }}
            >
              Delete
            </button>
          )}
        </div>

        <CallBar
          scope={thread.callScope}
          peerId={myKey}
          name={user.name}
          role={role}
          avatar={myPic}
          title={thread.kind === "dm" ? thread.title.toUpperCase() : `${thread.title.toUpperCase()} CALL`}
          compact
        />

        <div style={{ minHeight: 0, overflow: "hidden" }}>
          <RealtimeChatBox
            basePath={thread.basePath}
            meKey={myKey}
            meName={user.name}
            avatar={myPic || user.name.slice(0, 1).toUpperCase()}
            role={role}
            isOwnerViewer={role === "owner"}
            canSend
            isStaff={canSeeModTab(role)}
            fullPage
          />
        </div>
      </div>
    );
  }

  return (
    <div className="home-wrap">
      <div className="home-container" style={{ display: "grid", gap: 11 }}>
        {/* Header */}
        <div className="home-top" style={{ alignItems: "center" }}>
          <div>
            <h1 className="home-welcome" style={{ margin: 0 }}>
              CHAT<span>'S</span>
            </h1>
            <div style={{ fontSize: 10.5, color: "#94a3b8", fontWeight: 700 }}>
              Messenger · Friends · Requests · Groups · Voice/Video Calls
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGrpOpen(true)}
            style={{
              padding: "7px 12px",
              borderRadius: 999,
              border: "1px solid rgba(57,255,20,0.5)",
              background: "linear-gradient(135deg, rgba(57,255,20,0.22), rgba(14,165,233,0.2))",
              color: "#6ee7b7",
              fontSize: 11,
              fontWeight: 900,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              cursor: "pointer",
            }}
          >
            <Plus size={14} /> New Group
          </button>
        </div>

        {/* Search any member by Main Name */}
        <div style={{ position: "relative" }}>
          <Search
            size={15}
            color="#39ff14"
            style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search member by Main Name (pic, UID, IGN, socials)..."
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 34px 10px 36px",
              borderRadius: 999,
              border: "1px solid rgba(57,255,20,0.38)",
              background: "#07100c",
              color: "#fff",
              fontSize: 12.5,
            }}
          />
          {searchQ && (
            <button
              type="button"
              onClick={() => setSearchQ("")}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {toast && (
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(57,255,20,0.12)",
              border: "1px solid rgba(57,255,20,0.38)",
              color: "#6ee7b7",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {toast}
          </div>
        )}

        {/* Live Search Results */}
        {q && (
          <div className="guide-card" style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: "#7dd3fc" }}>
              SEARCH RESULTS ({searchResults.length})
            </div>
            {searchResults.length === 0 ? (
              <div style={{ fontSize: 12, color: "#94a3b8" }}>কোনো member পাওয়া যায়নি।</div>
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
                      padding: 10,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <AvatarBadge name={nm} pic={pic} size={46} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 900, color: "#f8fafc" }}>
                          {nm}{" "}
                          {u.username && (
                            <span style={{ fontSize: 10.5, color: "#39ff14", fontWeight: 700 }}>
                              @{String(u.username).replace(/^@/, "")}
                            </span>
                          )}
                        </div>
                        <ProfileMeta u={u} />
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {isFriend ? (
                        <span style={{ padding: "5px 10px", borderRadius: 9, background: "rgba(57,255,20,0.14)", color: "#4ade80", fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <UserCheck size={13} /> Friends
                        </span>
                      ) : pendingFr ? (
                        <span style={{ padding: "5px 10px", borderRadius: 9, background: "rgba(250,204,21,0.14)", color: "#fde047", fontSize: 11, fontWeight: 800 }}>
                          Request Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => sendFriendReq(u)}
                          style={{
                            padding: "6px 11px",
                            borderRadius: 9,
                            border: "none",
                            background: "linear-gradient(135deg,#39ff14,#16a34a)",
                            color: "#031108",
                            fontSize: 11,
                            fontWeight: 900,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            cursor: "pointer",
                          }}
                        >
                          <UserPlus size={13} /> Add Friend
                        </button>
                      )}

                      {canChat ? (
                        <button
                          type="button"
                          onClick={() => openDirectChat(tk)}
                          style={{
                            padding: "6px 11px",
                            borderRadius: 9,
                            border: "1px solid rgba(56,189,248,0.5)",
                            background: "rgba(56,189,248,0.16)",
                            color: "#7dd3fc",
                            fontSize: 11,
                            fontWeight: 900,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            cursor: "pointer",
                          }}
                        >
                          <MessageCircle size={13} /> Message / Call
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setMsgReqTarget(u);
                            setMsgReqIntro("");
                          }}
                          style={{
                            padding: "6px 11px",
                            borderRadius: 9,
                            border: "1px solid rgba(56,189,248,0.45)",
                            background: "rgba(56,189,248,0.14)",
                            color: "#7dd3fc",
                            fontSize: 11,
                            fontWeight: 800,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            cursor: "pointer",
                          }}
                        >
                          <MessageSquarePlus size={13} /> Message Request
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Messenger Tabs */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
          {(
            [
              { k: "chats", label: "Chats" },
              { k: "friends", label: `Friends (${acceptedFriendKeys.size})` },
              { k: "requests", label: "Requests", badge: totalIncoming },
              { k: "groups", label: `Groups (${myGroups.length})` },
            ] as { k: Tab; label: string; badge?: number }[]
          ).map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              style={{
                position: "relative",
                padding: "8px 4px",
                borderRadius: 12,
                border: `1px solid ${tab === t.k ? "#39ff14" : "rgba(255,255,255,0.12)"}`,
                background: tab === t.k ? "rgba(57,255,20,0.18)" : "rgba(255,255,255,0.04)",
                color: tab === t.k ? "#39ff14" : "#cbd5e1",
                fontSize: 10.5,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              {t.label}
              {t.badge && t.badge > 0 ? (
                <span
                  style={{
                    position: "absolute",
                    top: -5,
                    right: -3,
                    minWidth: 16,
                    height: 16,
                    padding: "0 4px",
                    borderRadius: 999,
                    background: "#ef4444",
                    color: "#fff",
                    fontSize: 9,
                    fontWeight: 900,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {/* CHATS TAB */}
        {tab === "chats" && (
          <div style={{ display: "grid", gap: 8 }}>
            {acceptedChatKeys.size === 0 && myGroups.length === 0 ? (
              <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 28 }}>
                উপরে কারও <b>Main Name</b> লিখে সার্চ দিয়ে Friend Request বা Message Request পাঠান অথবা <b>New Group</b> তৈরি করুন!
              </div>
            ) : (
              <>
                {Array.from(acceptedChatKeys).map((pk) => {
                  const u = findUser(pk);
                  const nm = String(u?.name || pk);
                  const pic = String(u?.pic || u?.avatar || "");
                  return (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => openDirectChat(pk)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: 11,
                        borderRadius: 15,
                        background: "linear-gradient(155deg, rgba(12,24,18,0.96), rgba(7,14,20,0.96))",
                        border: "1px solid rgba(57,255,20,0.22)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        color: "#f8fafc",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <AvatarBadge name={nm} pic={pic} size={42} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 900 }}>{nm}</div>
                          <div style={{ fontSize: 10.5, color: "#6ee7b7" }}>Tap to message or call</div>
                        </div>
                      </div>
                      <MessageCircle size={18} color="#39ff14" />
                    </button>
                  );
                })}
                {myGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setThread({
                        kind: "group",
                        groupId: g.id,
                        title: g.name,
                        memberCount: g.members.length,
                        basePath: `groupChats/${g.id}`,
                        callScope: `grp-${g.id}`,
                      })
                    }
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: 11,
                      borderRadius: 15,
                      background: "linear-gradient(155deg, rgba(10,20,30,0.96), rgba(7,14,18,0.96))",
                      border: "1px solid rgba(56,189,248,0.3)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      color: "#f8fafc",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <div style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(56,189,248,0.2)", border: "1.5px solid #38bdf8", display: "grid", placeItems: "center", color: "#7dd3fc", flexShrink: 0 }}>
                        <Users size={19} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 900 }}>{g.name}</div>
                        <div style={{ fontSize: 10.5, color: "#7dd3fc" }}>Group · {g.members.length} members</div>
                      </div>
                    </div>
                    <MessageCircle size={18} color="#38bdf8" />
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        {/* FRIENDS TAB */}
        {tab === "friends" && (
          <div style={{ display: "grid", gap: 8 }}>
            {acceptedFriendKeys.size === 0 ? (
              <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 24 }}>
                এখনো কোনো friend নেই। উপরে Main Name লিখে search করুন!
              </div>
            ) : (
              Array.from(acceptedFriendKeys).map((fk) => {
                const u = findUser(fk);
                const nm = String(u?.name || fk);
                const pic = String(u?.pic || u?.avatar || "");
                const pair = makePairId(myKey, fk);
                return (
                  <div key={fk} className="guide-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                      <AvatarBadge name={nm} pic={pic} size={40} />
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 13, color: "#f8fafc" }}>{nm}</b>
                        {u && <ProfileMeta u={u} />}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                      <button type="button" className="button-submit" style={{ padding: "5px 10px", fontSize: 10.5 }} onClick={() => openDirectChat(fk)}>
                        Chat
                      </button>
                      <button
                        type="button"
                        className="logout-btn"
                        style={{ padding: "5px 8px", fontSize: 10, color: "#fda4af" }}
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
          <div style={{ display: "grid", gap: 10 }}>
            <div className="guide-card" style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: "#39ff14" }}>
                FRIEND REQUESTS ({incomingFriendReqs.length})
              </div>
              {incomingFriendReqs.length === 0 ? (
                <div style={{ fontSize: 11.5, color: "#94a3b8" }}>No pending friend requests.</div>
              ) : (
                incomingFriendReqs.map((r) => (
                  <div key={r.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: 8, borderRadius: 12, background: "rgba(255,255,255,0.04)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AvatarBadge name={r.fromName} pic={r.fromPic} size={36} />
                      <b style={{ fontSize: 12.5 }}>{r.fromName}</b>
                    </div>
                    <div style={{ display: "flex", gap: 5 }}>
                      <button type="button" onClick={() => decideFriendReq(r, "accepted")} style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "#22c55e", color: "#031108", fontWeight: 900, fontSize: 11, cursor: "pointer" }}>
                        <Check size={12} /> Accept
                      </button>
                      <button type="button" onClick={() => decideFriendReq(r, "declined")} style={{ padding: "5px 9px", borderRadius: 8, border: "1px solid rgba(248,113,113,0.4)", background: "transparent", color: "#fca5a5", fontWeight: 800, fontSize: 11, cursor: "pointer" }}>
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="guide-card" style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: "#7dd3fc" }}>
                MESSAGE REQUESTS ({incomingMsgReqs.length})
              </div>
              {incomingMsgReqs.length === 0 ? (
                <div style={{ fontSize: 11.5, color: "#94a3b8" }}>No pending message requests.</div>
              ) : (
                incomingMsgReqs.map((r) => (
                  <div key={r.id} style={{ display: "grid", gap: 6, padding: 9, borderRadius: 12, background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.28)" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <AvatarBadge name={r.fromName} pic={r.fromPic} size={36} />
                        <div>
                          <b style={{ fontSize: 12.5 }}>{r.fromName}</b>
                          <div style={{ fontSize: 11, color: "#cbd5e1" }}>{r.intro || "Wants to message you"}</div>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" onClick={() => decideMsgReq(r, "accepted")} style={{ flex: 1, padding: "6px 10px", borderRadius: 8, border: "none", background: "#38bdf8", color: "#031116", fontWeight: 900, fontSize: 11, cursor: "pointer" }}>
                        Accept & Open Chat
                      </button>
                      <button type="button" onClick={() => decideMsgReq(r, "declined")} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(248,113,113,0.4)", background: "transparent", color: "#fca5a5", fontWeight: 800, fontSize: 11, cursor: "pointer" }}>
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* GROUPS TAB */}
        {tab === "groups" && (
          <div style={{ display: "grid", gap: 8 }}>
            <button type="button" className="button-submit" onClick={() => setGrpOpen(true)}>
              + Create New Group
            </button>
            {myGroups.length === 0 ? (
              <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 24 }}>
                আপনি এখনো কোনো গ্রুপে নেই। নতুন গ্রুপ তৈরি করুন!
              </div>
            ) : (
              myGroups.map((g) => (
                <div key={g.id} className="guide-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div>
                    <b style={{ fontSize: 13.5, color: "#7dd3fc" }}>{g.name}</b>
                    <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                      {g.members.length} members · By {g.createdByName}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button-submit"
                    style={{ padding: "6px 12px", fontSize: 11 }}
                    onClick={() =>
                      setThread({
                        kind: "group",
                        groupId: g.id,
                        title: g.name,
                        memberCount: g.members.length,
                        basePath: `groupChats/${g.id}`,
                        callScope: `grp-${g.id}`,
                      })
                    }
                  >
                    Open
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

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

      {/* Create Group Modal */}
      {grpOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1850, background: "rgba(0,0,0,0.82)", display: "grid", placeItems: "center", padding: 16 }}>
          <div className="guide-card" style={{ width: "min(420px, 100%)", maxHeight: "82vh", overflowY: "auto", display: "grid", gap: 10, borderColor: "#39ff14" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ fontSize: 15, color: "#39ff14" }}>Create Group Chat</b>
              <button type="button" className="logout-btn" onClick={() => setGrpOpen(false)}>✕</button>
            </div>
            <input value={grpName} onChange={(e) => setGrpName(e.target.value)} placeholder="Group Name (e.g. Squad Practice)" />
            <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>
              Select members ({grpPicked.length} selected):
            </div>
            <div style={{ display: "grid", gap: 5, maxHeight: 260, overflowY: "auto" }}>
              {users
                .filter((u) => userKey(u) !== myKey)
                .map((u) => {
                  const k = userKey(u);
                  const checked = grpPicked.includes(k);
                  const nm = String(u.name || u.docId);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() =>
                        setGrpPicked((prev) =>
                          prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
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
                        <AvatarBadge name={nm} pic={String(u.pic || u.avatar || "")} size={28} />
                        <span style={{ fontSize: 12, fontWeight: 800 }}>{nm}</span>
                      </div>
                      {checked && <Check size={15} color="#39ff14" />}
                    </button>
                  );
                })}
            </div>
            <button type="button" className="button-submit" onClick={createGroup}>
              Create & Open Group
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

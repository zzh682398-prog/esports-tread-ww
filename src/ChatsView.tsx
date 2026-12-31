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
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "./firebase";
import type { UserAcc } from "./HomeView";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import { SocialLogo, type AppName } from "./SocialLogo";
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
  adminKeys?: string[];
  membersCanAddFriends?: boolean;
  members: string[];
  memberNames: Record<string, string>;
  at: number;
};
type ActiveThread =
  | { kind: "dm"; pairId: string; peerKey: string; title: string; pic?: string; basePath: string; callScope: string }
  | { kind: "group"; groupId: string; title: string; memberCount: number; basePath: string; callScope: string };

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const makePairId = (a: string, b: string) => [norm(a), norm(b)].sort().join("__");
const getGroupAdmins = (g: GroupChat): string[] => {
  const list = Array.isArray(g.adminKeys) ? g.adminKeys.map(norm).filter(Boolean) : [];
  const creator = norm(g.createdBy);
  if (creator && !list.includes(creator)) return [creator, ...list];
  return list;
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
  const [grpMembersCanAdd, setGrpMembersCanAdd] = useState(true);
  const [grpCreating, setGrpCreating] = useState(false);

  // Active Group Settings Modal
  const [grpInfoOpen, setGrpInfoOpen] = useState(false);
  const [grpRenameDraft, setGrpRenameDraft] = useState("");
  const [grpBusy, setGrpBusy] = useState(false);

  // Message Request composer
  const [msgReqTarget, setMsgReqTarget] = useState<UserProfile | null>(null);
  const [msgReqIntro, setMsgReqIntro] = useState("");

  const myKey = norm(user.email || user.username || user.name);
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
              .sort((a, b) => (b.at || 0) - (a.at || 0))
          ),
        (err) => setToast(`Groups load failed (${err.code || "error"})`)
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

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
    <div className="home-wrap">
      <div className="home-container" style={{ display: "grid", gap: 11 }}>
        {/* Header */}
        <div className="home-top" style={{ alignItems: "center" }}>
          <h1 className="home-welcome" style={{ margin: 0 }}>
            CHAT<span>'S</span>
          </h1>
          <button
            type="button"
            onClick={() => {
              setGrpName("");
              setGrpPicked([]);
              setGrpMembersCanAdd(true);
              setGrpOpen(true);
            }}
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
                        <div style={{ fontSize: 13.5, fontWeight: 900, minWidth: 0 }}>{nm}</div>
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
                        <div style={{ fontSize: 10.5, color: "#7dd3fc" }}>
                          Group · {g.members.length} members
                          {getGroupAdmins(g).includes(myKey) ? " · Group Admin" : ""}
                        </div>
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
            <button
              type="button"
              className="button-submit"
              onClick={() => {
                setGrpName("");
                setGrpPicked([]);
                setGrpMembersCanAdd(true);
                setGrpOpen(true);
              }}
            >
              + Create New Group
            </button>
            {myGroups.length === 0 ? (
              <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 24 }}>
                আপনি এখনো কোনো গ্রুপে নেই। নতুন গ্রুপ তৈরি করুন!
              </div>
            ) : (
              myGroups.map((g) => {
                const isAdm = getGroupAdmins(g).includes(myKey);
                return (
                  <div key={g.id} className="guide-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <b style={{ fontSize: 13.5, color: "#7dd3fc" }}>{g.name}</b>
                        {isAdm && (
                          <span style={{ fontSize: 9, fontWeight: 900, padding: "1px 6px", borderRadius: 999, background: "rgba(250,204,21,0.16)", border: "1px solid rgba(250,204,21,0.4)", color: "#fde047" }}>
                            Group Admin
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                        {g.members.length} members · By {g.createdByName} ·{" "}
                        {g.membersCanAddFriends !== false ? "Members can add friends" : "Admin-only add"}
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
                );
              })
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

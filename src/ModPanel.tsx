import { useEffect, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import {
  Bell,
  Clock,
  Headphones,
  Link2,
  MessageSquare,
  Send,
  Shield,
  ShieldAlert,
  Swords,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { db } from "./firebase";
import type { UserAcc } from "./HomeView";
import {
  canAdjustCoins,
  canAdjustRealMoney,
  canBroadcastNotification,
  canGrantRole,
  canManageTelegram,
  OWNER_EMAIL,
  resolveStaffRole,
  roleColor,
  roleLabel,
  writeActivityHistory,
  type StaffRole,
} from "./modService";
import { sendBroadcastNotification } from "./notificationService";
import UserCoinAdjustCard from "./UserCoinAdjustCard";
import UserWalletAdjustCard from "./UserWalletAdjustCard";
import SupportInbox from "./SupportInbox";
import MonitoringHistory from "./MonitoringHistory";
import { fmtAuditDT, getCategoryStyle, humanizeAction } from "./historyPdf";
import { approveTournament, getPrizeSplitsEntries, rejectTournament, type Tourney } from "./TourneyOps";
import CallBar from "./CallBar";
import RealtimeChatBox, { type MentionEntry } from "./RealtimeChatBox";
import { TeamStatusModal } from "./TeamStatusModal";
import type { Team } from "./teamTypes";

type Tab = "support" | "room" | "matches" | "teams" | "history" | "monitor" | "admin";
type RoomOverlay = {
  kind: "match" | "team";
  id: string;
  title: string;
  sub: string;
  basePath: string;
  callScope: string;
};
type TgLinkItem = { id: string; label: string; url: string; addedBy?: string; at?: number };

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const fmtTime = (ts?: number) =>
  ts
    ? new Date(ts).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Time unknown";

const normalizeTgUrl = (raw: string) => {
  const r = raw.trim().replace(/\s+/g, "");
  if (!r || /^(javascript|data|vbscript):/i.test(r)) return "";
  if (/^https?:\/\//i.test(r)) return r;
  const handle = r.replace(/^@/, "").replace(/^(t\.me|telegram\.me)\//i, "");
  return handle ? `https://t.me/${handle}` : "";
};

export default function ModPanel({
  user,
  initialTab,
  initialTicketId,
  onClearInitialTicket,
}: {
  user: UserAcc;
  initialTab?: Tab;
  initialTicketId?: string;
  onClearInitialTicket?: () => void;
}) {
  const [role, setRole] = useState<StaffRole>("user");
  const [tab, setTab] = useState<Tab>(initialTab || "support");
  const [msg, setMsg] = useState("");
  const [openTicketCount, setOpenTicketCount] = useState(0);
  const [historyList, setHistoryList] = useState<Record<string, any>[]>([]);
  const [usersList, setUsersList] = useState<Record<string, any>[]>([]);
  const [mods, setMods] = useState<Record<string, any>[]>([]);
  const [tournaments, setTournaments] = useState<Record<string, any>[]>([]);
  const [teams, setTeams] = useState<Record<string, any>[]>([]);
  const [tgLinks, setTgLinks] = useState<TgLinkItem[]>([]);

  // Staff Grant State
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<"moderator" | "admin" | "host">("host");

  // Broadcast Notification State
  const [bcTitle, setBcTitle] = useState("Official Notice");
  const [bcBody, setBcBody] = useState("");
  const [bcKind, setBcKind] = useState<"notice" | "offer" | "tourney" | "poll" | "urgent">("notice");
  const [bcBusy, setBcBusy] = useState(false);

  // Telegram Links State
  const [tgLabel, setTgLabel] = useState("");
  const [tgInput, setTgInput] = useState("");
  const [tgEditId, setTgEditId] = useState<string | null>(null);

  const [roomOverlay, setRoomOverlay] = useState<RoomOverlay | null>(null);
  const [statusTeam, setStatusTeam] = useState<Team | null>(null);

  const isOwner = role === "owner" || norm(user.email) === norm(OWNER_EMAIL);
  const effRole: StaffRole = isOwner ? "owner" : role;
  const isModOrOwner = isOwner || effRole === "moderator";
  const actor = { email: user.email, name: user.name, role: effRole };
  const myKey = norm(user.email || user.username || user.name);

  useEffect(() => {
    resolveStaffRole(user).then(setRole).catch(() => {});
    const unsubs = [
      onSnapshot(
        collection(db, "supportTickets"),
        (s) => setOpenTicketCount(s.docs.filter((d) => d.data().status === "open").length),
        () => {}
      ),
      onSnapshot(
        collection(db, "tourneyHistory"),
        (s) =>
          setHistoryList(
            s.docs
              .map((d) => ({ docId: d.id, ...d.data() }))
              .sort((a: any, b: any) => (b.at || 0) - (a.at || 0))
              .slice(0, 60)
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, "users"),
        (s) => setUsersList(s.docs.map((d) => ({ docId: d.id, ...d.data() }))),
        () => {}
      ),
      onSnapshot(
        collection(db, "moderators"),
        (s) => setMods(s.docs.map((d) => ({ docId: d.id, ...d.data() }))),
        () => {}
      ),
      onSnapshot(
        collection(db, "tournaments"),
        (s) =>
          setTournaments(
            s.docs
              .map((d) => ({ docId: d.id, ...d.data() }))
              .sort((a: any, b: any) => (b.id || 0) - (a.id || 0))
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, "teams"),
        (s) => setTeams(s.docs.map((d) => ({ docId: d.id, ...d.data() }))),
        () => {}
      ),
      onSnapshot(
        collection(db, "staffTelegramLinks"),
        (s) =>
          setTgLinks(
            s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<TgLinkItem, "id">) }))
              .sort((a, b) => (b.at || 0) - (a.at || 0))
          ),
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user.email, user.name]);

  useEffect(() => {
    if (initialTicketId) setTab("support");
    else if (initialTab) setTab(initialTab);
  }, [initialTab, initialTicketId]);

  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(""), 3500);
    return () => window.clearTimeout(t);
  }, [msg]);

  const staffDir = useMemo<MentionEntry[]>(() => {
    const map = new Map<string, MentionEntry>();
    const own = usersList.find((u) => norm(u.email || u.docId) === norm(OWNER_EMAIL));
    const ownName = String(own?.name || "Owner").trim();
    map.set(norm(ownName), { name: ownName, role: "OWNER", logo: String(own?.pic || own?.avatar || own?.logo || "") });
    for (const m of mods) {
      if (m.active === false) continue;
      const u = usersList.find(
        (x) =>
          norm(x.nameLower || x.name) === norm(m.mainNameLower || m.mainName) ||
          (m.email && norm(x.email || x.docId) === norm(m.email))
      );
      const nm = String(u?.name || m.mainName || m.docId).trim();
      if (nm) {
        map.set(norm(nm), {
          name: nm,
          role: String(m.role || "host").toUpperCase(),
          logo: String(u?.pic || u?.avatar || u?.logo || m.logo || ""),
        });
      }
    }
    return Array.from(map.values());
  }, [usersList, mods]);

  if (effRole === "user") {
    return (
      <div className="home-wrap">
        <div className="home-container">
          <div className="guide-card">Access Denied</div>
        </div>
      </div>
    );
  }

  const canManageRoles = effRole === "owner" || effRole === "moderator";
  const uSearch = staffName.trim()
    ? usersList
        .filter(
          (u) =>
            String(u.name || "").toLowerCase().includes(staffName.trim().toLowerCase()) ||
            String(u.username || "").toLowerCase().includes(staffName.trim().toLowerCase())
        )
        .slice(0, 6)
    : [];

  const grantStaff = async () => {
    if (!canGrantRole(effRole, staffRole)) {
      return setMsg("Moderator শুধু Admin ও Host role দিতে পারবেন (Mod/Owner নয়)।");
    }
    const key = norm(staffName);
    const found = usersList.find((u) => norm(u.nameLower || u.name) === key);
    if (!found) return setMsg("লিস্ট থেকে ইউজার সিলেক্ট করুন।");
    const rn = String(found.name || staffName).trim();
    await setDoc(
      doc(db, "moderators", key),
      {
        mainName: rn,
        mainNameLower: key,
        email: norm(found.email || found.docId),
        role: staffRole,
        active: true,
        at: Date.now(),
      },
      { merge: true }
    );
    await writeActivityHistory(actor, "STAFF", "STAFF_GRANT", `${rn} -> ${staffRole}`);
    setStaffName("");
    setMsg(`${rn} (${roleLabel(staffRole)}) যুক্ত হয়েছে ✅`);
  };

  const revokeStaff = async (m: Record<string, any>) => {
    if (norm(m.email) === norm(OWNER_EMAIL)) return setMsg("Owner সরানো যাবে না।");
    const targetRole = (norm(m.role) || "host") as StaffRole;
    if (!canGrantRole(effRole, targetRole)) {
      return setMsg("আপনি এই role রিমুভ করতে পারবেন না।");
    }
    await deleteDoc(doc(db, "moderators", m.docId));
    await writeActivityHistory(actor, "STAFF", "STAFF_REVOKE", `${m.mainName || m.docId} (${targetRole})`);
    setMsg(`${m.mainName || m.docId} সরানো হয়েছে।`);
  };

  const handleBroadcast = async () => {
    if (!canBroadcastNotification(effRole)) return;
    if (!bcBody.trim()) return setMsg("Notification মেসেজ লিখুন।");
    setBcBusy(true);
    try {
      await sendBroadcastNotification({
        title: bcTitle.trim() || "Official Notice",
        body: bcBody.trim(),
        kind: bcKind,
        fromName: user.name,
        fromRole: effRole,
      });
      await writeActivityHistory(actor, "STAFF", "BROADCAST_SENT", `${bcTitle}: ${bcBody.trim()}`);
      setBcBody("");
      setMsg("সকল মেম্বারের স্ক্রিনে ও বেল আইকনে Notification পাঠানো হয়েছে! 📢");
    } catch (e: any) {
      setMsg(e?.message || "Failed to send notification.");
    } finally {
      setBcBusy(false);
    }
  };

  const saveTgLink = async () => {
    if (!canManageTelegram(effRole)) return;
    const url = normalizeTgUrl(tgInput);
    if (!tgLabel.trim() || !url) return setMsg("নাম ও সঠিক Telegram লিংক/ইউজারনেম দিন।");
    if (tgEditId) {
      await setDoc(
        doc(db, "staffTelegramLinks", tgEditId),
        { label: tgLabel.trim(), url, addedBy: user.name, at: Date.now() },
        { merge: true }
      );
      setMsg("Telegram link আপডেট হয়েছে!");
    } else {
      await addDoc(collection(db, "staffTelegramLinks"), {
        label: tgLabel.trim(),
        url,
        addedBy: user.name,
        at: Date.now(),
      });
      setMsg("Telegram link যুক্ত হয়েছে!");
    }
    setTgLabel("");
    setTgInput("");
    setTgEditId(null);
  };

  const deleteTgLink = async (id: string) => {
    if (!canManageTelegram(effRole)) return;
    await deleteDoc(doc(db, "staffTelegramLinks", id));
    setMsg("Telegram link ডিলিট হয়েছে।");
  };

  const pendingTourneys = tournaments.filter((t) => t.approvalStatus === "pending" || t.status === "Pending");

  const tabItems: { key: Tab; label: string; icon: typeof Shield; badge?: number }[] = [
    { key: "support", label: "SUPPORT", icon: Headphones, badge: openTicketCount },
    { key: "room", label: "MOD ROOM", icon: MessageSquare },
    { key: "matches", label: "MATCH", icon: Swords, badge: isModOrOwner ? pendingTourneys.length : 0 },
    { key: "teams", label: "TEAM", icon: Users },
    { key: "history", label: "LOG", icon: Clock },
    ...(isModOrOwner ? [{ key: "monitor" as Tab, label: "MONITOR", icon: ShieldAlert }] : []),
    { key: "admin", label: "ADMIN", icon: Shield },
  ];

  const myUserDoc = usersList.find((u) => norm(u.email || u.docId) === myKey);
  const myPic = String(myUserDoc?.pic || myUserDoc?.avatar || "");

  return (
    <div className="home-wrap">
      <div className="home-container" style={{ display: "grid", gap: 10 }}>
        {/* Header */}
        <div className="home-top" style={{ alignItems: "center" }}>
          <div>
            <h1 className="home-welcome" style={{ margin: 0 }}>
              MOD <span>HUB</span>
            </h1>
            <div style={{ fontSize: 10.5, color: "#94a3b8", fontWeight: 700, marginTop: 2 }}>
              Role:{" "}
              <span style={{ color: roleColor(effRole), fontWeight: 900 }}>
                {roleLabel(effRole)}
              </span>
            </div>
          </div>
        </div>

        {/* Unified Tab Switcher */}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
          {tabItems.map(({ key, label, icon: Icon, badge }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                style={{
                  position: "relative",
                  flexShrink: 0,
                  padding: "7px 11px",
                  borderRadius: 999,
                  border: `1px solid ${active ? "rgba(52,211,153,0.75)" : "rgba(255,255,255,0.12)"}`,
                  background: active
                    ? "linear-gradient(135deg, rgba(16,185,129,0.28), rgba(6,182,212,0.2))"
                    : "rgba(255,255,255,0.04)",
                  color: active ? "#6ee7b7" : "#cbd5e1",
                  fontSize: 10.5,
                  fontWeight: 900,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  cursor: "pointer",
                }}
              >
                <Icon size={13} />
                {label}
                {badge && badge > 0 ? (
                  <span
                    style={{
                      minWidth: 16,
                      height: 16,
                      padding: "0 4px",
                      borderRadius: 999,
                      background: "#ef4444",
                      color: "#fff",
                      fontSize: 9,
                      fontWeight: 900,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {msg && (
          <div
            style={{
              color: "#6ee7b7",
              fontSize: 11.5,
              fontWeight: 700,
              padding: "7px 11px",
              borderRadius: 10,
              background: "rgba(16,185,129,0.12)",
              border: "1px solid rgba(52,211,153,0.34)",
            }}
          >
            {msg}
          </div>
        )}

        {/* SUPPORT DESK (single unified desk!) */}
        {tab === "support" && (
          <SupportInbox
            user={user}
            role={effRole}
            initialTicketId={initialTicketId}
            onClearInitialTicket={onClearInitialTicket}
          />
        )}

        {/* STAFF ROOM — Audio/Video/Screen Share CallBar + Messenger RealtimeChatBox + @Mention */}
        {tab === "room" && (
          <div className="guide-card" style={{ display: "grid", gap: 10 }}>
            <CallBar
              scope="staffRoom"
              peerId={myKey}
              name={user.name}
              role={effRole}
              avatar={myPic}
              title="STAFF ROOM CALL"
            />
            <div style={{ minHeight: 360, height: "54vh", overflow: "hidden" }}>
              <RealtimeChatBox
                basePath="chats/staffRoom"
                meKey={myKey}
                meName={user.name}
                avatar={myPic || user.name.slice(0, 1).toUpperCase()}
                role={effRole}
                isOwnerViewer={isOwner}
                canSend
                isStaff
                fullPage
                mentionDirectory={staffDir}
                quickReplies={[]}
                onAfterDelete={(m) => {
                  writeActivityHistory(actor, "STAFF", "MSG_DELETE", `${m.sender} (${m.mediaKind || "text"})`).catch(() => {});
                }}
              />
            </div>
          </div>
        )}

        {/* MATCHES HUB */}
        {tab === "matches" && (
          <div style={{ display: "grid", gap: 10 }}>
            {isModOrOwner && pendingTourneys.length > 0 && (
              <div
                className="guide-card"
                style={{
                  display: "grid",
                  gap: 7,
                  background: "linear-gradient(155deg, rgba(250,204,21,0.12), rgba(15,23,42,0.94))",
                  border: "1px solid rgba(250,204,21,0.45)",
                }}
              >
                <div style={{ fontWeight: 900, fontSize: 12.5, color: "#fde047" }}>
                  ⏳ PENDING APPROVALS ({pendingTourneys.length})
                </div>
                {pendingTourneys.map((pt) => {
                  const tObj = { ...(pt as unknown as Tourney), id: Number(pt.id ?? pt.docId) };
                  const splits = getPrizeSplitsEntries(tObj.prizeDistribution);
                  return (
                    <div
                      key={String(pt.id ?? pt.docId)}
                      style={{
                        padding: "9px 10px",
                        borderRadius: 11,
                        background: "rgba(4,9,7,0.8)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        display: "grid",
                        gap: 5,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                        <b style={{ fontSize: 12, color: "#f8fafc" }}>{tObj.title}</b>
                        <span style={{ fontSize: 9.5, fontWeight: 800, color: "#fde047" }}>
                          Tier {(pt as any).tier || "C"} • Pool {tObj.prize}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>
                        Host: <b style={{ color: "#e2e8f0" }}>{tObj.host}</b> • Fee ৳{tObj.fee} • {tObj.mode}
                      </div>
                      {splits.length > 0 && (
                        <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                          {splits.map((s) => (
                            <span key={s.rank} style={{ fontSize: 9, fontWeight: 800, padding: "1px 5px", borderRadius: 5, background: "rgba(250,204,21,0.12)", color: "#fde047" }}>
                              #{s.rank} ৳{s.amount}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="button-submit"
                          style={{ flex: 1, padding: "6px 10px", fontSize: 10.5 }}
                          onClick={() => approveTournament(tObj, actor, setMsg)}
                        >
                          Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          className="logout-btn"
                          style={{ padding: "6px 10px", fontSize: 10.5, color: "#f87171" }}
                          onClick={() => rejectTournament(tObj, actor, setMsg)}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="guide-card" style={{ display: "grid", gap: 8 }}>
            <div style={{ fontWeight: 900, fontSize: 13.5, color: "#6ee7b7" }}>
              MATCH ROOMS ({tournaments.length})
            </div>
            {tournaments.length === 0 ? (
              <div style={{ color: "#94a3b8", fontSize: 11.5 }}>No tournaments found.</div>
            ) : (
              tournaments.map((t) => {
                const tid = String(t.id ?? t.docId);
                return (
                  <div
                    key={tid}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "9px 11px",
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 12.5, color: "#f8fafc" }}>{t.title || `Match #${tid}`}</b>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>
                        {t.game || "Esports"} · {t.status || "open"} ·{" "}
                        {Array.isArray(t.slots) ? `${t.slots.length} slots` : "Room chat"}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="button-submit"
                      style={{ padding: "6px 11px", fontSize: 10.5 }}
                      onClick={() =>
                        setRoomOverlay({
                          kind: "match",
                          id: tid,
                          title: String(t.title || `Match #${tid}`),
                          sub: `${t.game || "Tournament"} · Staff Monitor`,
                          basePath: `tournaments/${tid}`,
                          callScope: `tourney-${tid}`,
                        })
                      }
                    >
                      Open Room
                    </button>
                  </div>
                );
              })
            )}
            </div>
          </div>
        )}

        {/* TEAMS HUB */}
        {tab === "teams" && (
          <div className="guide-card" style={{ display: "grid", gap: 8 }}>
            <div style={{ fontWeight: 900, fontSize: 13.5, color: "#7dd3fc" }}>
              TEAM LOUNGES ({teams.length})
            </div>
            {teams.length === 0 ? (
              <div style={{ color: "#94a3b8", fontSize: 11.5 }}>No teams created yet.</div>
            ) : (
              teams.map((t) => {
                const tid = String(t.id ?? t.docId);
                return (
                  <div
                    key={tid}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "9px 11px",
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 12.5, color: "#f8fafc" }}>
                        {t.name || `Team #${tid}`}{" "}
                        {t.tag ? <span style={{ color: "#fde047" }}>[{t.tag}]</span> : null}
                      </b>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>
                        {t.type || "Squad"} · Leader: {t.leader || "—"} ·{" "}
                        {Array.isArray(t.members) ? t.members.length : 0} members
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      {isOwner && (
                        <button
                          type="button"
                          className="logout-btn"
                          style={{
                            padding: "6px 10px",
                            fontSize: 10.5,
                            borderColor: "rgba(57,255,20,0.45)",
                            color: "#39ff14",
                            fontWeight: 800,
                          }}
                          onClick={() =>
                            setStatusTeam({
                              id: Number(t.id ?? t.docId) || 0,
                              name: String(t.name || `Team #${tid}`),
                              tag: t.tag || "",
                              logo: t.logo || "",
                              type: t.type === "Roster" ? "Roster" : "Squad",
                              maxMembers: t.maxMembers,
                              bio: t.bio || "",
                              leader: t.leader || "",
                              members: Array.isArray(t.members) ? t.members : [],
                              reqs: Array.isArray(t.reqs) ? t.reqs : [],
                              invites: Array.isArray(t.invites) ? t.invites : [],
                            })
                          }
                        >
                          Status
                        </button>
                      )}
                      <button
                        type="button"
                        className="button-submit"
                        style={{ padding: "6px 11px", fontSize: 10.5 }}
                        onClick={() =>
                          setRoomOverlay({
                            kind: "team",
                            id: tid,
                            title: `${t.name || "Team"} LOUNGE`,
                            sub: `Leader: ${t.leader || "—"} · Staff View`,
                            basePath: `teams/${tid}`,
                            callScope: `team-${tid}`,
                          })
                        }
                      >
                        Open Chat
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* MONITORING HISTORY (MOD & OWNER ONLY — All-in-One + PDF Export) */}
        {tab === "monitor" && isModOrOwner && (
          <MonitoringHistory viewerName={user.name} viewerRole={roleLabel(effRole)} />
        )}

        {/* AUDIT HISTORY */}
        {tab === "history" && (
          <div style={{ display: "grid", gap: 9 }}>
            {historyList.length === 0 ? (
              <div className="guide-card" style={{ textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 24 }}>
                No audit records yet.
              </div>
            ) : (
              historyList.map((h, idx) => {
                const sec = String(h.section || h.eventType || "MOD");
                const act = String(h.action || h.eventType || "EVENT");
                const st = getCategoryStyle(`${sec} ${act}`);
                const detail = String(h.detail || h.tourneyTitle || h.prizePool || "").trim();
                const actorName = String(h.actorName || h.byName || "Staff");
                const actorRole = String(h.byRole || "staff").toUpperCase();
                return (
                  <div
                    key={h.docId}
                    style={{
                      padding: "11px 13px",
                      borderRadius: 14,
                      background: "linear-gradient(160deg, rgba(13,22,18,0.96), rgba(7,12,14,0.98))",
                      border: `1px solid ${st.bd}`,
                      borderLeft: `3.5px solid ${st.fg}`,
                      boxShadow: "0 6px 18px rgba(0,0,0,0.34)",
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div style={{ display: "grid", gap: 3, minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 9, fontWeight: 900, color: "#94a3b8" }}>#{idx + 1}</span>
                          <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: st.bg, border: `1px solid ${st.bd}`, color: st.fg }}>
                            {sec.toUpperCase()}
                          </span>
                        </div>
                        <b style={{ fontSize: 13, color: "#f8fafc", lineHeight: 1.3 }}>
                          {humanizeAction(act)}
                        </b>
                      </div>
                      {h.amount != null && (
                        <span style={{ fontSize: 11.5, fontWeight: 900, padding: "3px 8px", borderRadius: 9, background: Number(h.amount) < 0 ? "rgba(239,68,68,0.16)" : "rgba(34,197,94,0.16)", color: Number(h.amount) < 0 ? "#fda4af" : "#4ade80", flexShrink: 0 }}>
                          {Number(h.amount) >= 0 ? "+" : ""}৳{h.amount}
                        </span>
                      )}
                    </div>

                    {detail && (
                      <div style={{ fontSize: 11.5, color: "#e2e8f0", lineHeight: 1.45, padding: "6px 9px", borderRadius: 9, background: "rgba(255,255,255,0.035)" }}>
                        {detail}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 10.2, color: "#94a3b8", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 5 }}>
                      <span>
                        By <b style={{ color: "#6ee7b7" }}>{actorName}</b>{" "}
                        <span style={{ color: "#fde047", fontWeight: 800 }}>[{actorRole}]</span>
                      </span>
                      <span>{fmtAuditDT(Number(h.at) || 0)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ADMIN / STAFF TOOLS */}
        {tab === "admin" && (
          <div style={{ display: "grid", gap: 10 }}>
            {/* Quick link to unified Support Desk */}
            <div
              className="guide-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                background: "linear-gradient(135deg, rgba(16,185,129,0.16), rgba(14,165,233,0.12))",
                borderColor: "rgba(52,211,153,0.4)",
              }}
            >
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 900, color: "#6ee7b7" }}>
                  🎧 Live Support Desk
                </div>
                <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                  Connected directly with SUPPORT 📁 system ({openTicketCount} open)
                </div>
              </div>
              <button
                type="button"
                className="button-submit"
                style={{ padding: "6px 12px", fontSize: 11 }}
                onClick={() => setTab("support")}
              >
                Open Desk
              </button>
            </div>

            {/* Broadcast Notification Sender (Host / Admin / Mod / Owner) */}
            {canBroadcastNotification(effRole) && (
              <div
                className="guide-card"
                style={{
                  display: "grid",
                  gap: 8,
                  borderColor: "rgba(56,189,248,0.45)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 900, color: "#7dd3fc" }}>
                  <Bell size={15} /> Send Notification to All Users
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 6 }}>
                  <input
                    value={bcTitle}
                    onChange={(e) => setBcTitle(e.target.value)}
                    placeholder="Title (e.g. Special Offer / Tournament Update)"
                  />
                  <select
                    value={bcKind}
                    onChange={(e) => setBcKind(e.target.value as any)}
                    style={{ width: 108 }}
                  >
                    <option value="notice">Notice</option>
                    <option value="offer">Offer</option>
                    <option value="tourney">Tourney</option>
                    <option value="poll">Poll</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={bcBody}
                  onChange={(e) => setBcBody(e.target.value)}
                  placeholder="Type notification message for every member's overlay banner & bell icon..."
                />
                <button
                  type="button"
                  disabled={bcBusy}
                  className="button-submit"
                  onClick={handleBroadcast}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                >
                  <Send size={13} /> {bcBusy ? "Sending..." : "Send Broadcast Notification"}
                </button>
              </div>
            )}

            {/* Telegram Links Manager (Add / Edit / Delete for all Staff) */}
            {canManageTelegram(effRole) && (
              <div className="guide-card" style={{ display: "grid", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 900, color: "#38bdf8" }}>
                  <Link2 size={15} /> Telegram Links (Add / Edit / Delete)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1.3fr auto", gap: 6 }}>
                  <input
                    value={tgLabel}
                    onChange={(e) => setTgLabel(e.target.value)}
                    placeholder="Label (e.g. Main Channel)"
                  />
                  <input
                    value={tgInput}
                    onChange={(e) => setTgInput(e.target.value)}
                    placeholder="@username or https://t.me/..."
                  />
                  <button type="button" className="button-submit" onClick={saveTgLink}>
                    {tgEditId ? "Update" : "Add"}
                  </button>
                </div>
                {tgEditId && (
                  <button
                    type="button"
                    className="logout-btn"
                    onClick={() => {
                      setTgEditId(null);
                      setTgLabel("");
                      setTgInput("");
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
                {tgLinks.length > 0 && (
                  <div style={{ display: "grid", gap: 5 }}>
                    {tgLinks.map((lk) => (
                      <div
                        key={lk.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          padding: "7px 9px",
                          borderRadius: 10,
                          background: "rgba(56,189,248,0.08)",
                          border: "1px solid rgba(56,189,248,0.28)",
                          fontSize: 11.5,
                        }}
                      >
                        <a
                          href={lk.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#7dd3fc", fontWeight: 800, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                        >
                          ✈️ {lk.label}
                        </a>
                        <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="logout-btn"
                            style={{ padding: "3px 7px", fontSize: 10 }}
                            onClick={() => {
                              setTgEditId(lk.id);
                              setTgLabel(lk.label);
                              setTgInput(lk.url);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="logout-btn"
                            style={{ padding: "3px 7px", fontSize: 10, color: "#f87171" }}
                            onClick={() => deleteTgLink(lk.id)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4-Tier Staff Role Management (Owner: Mod/Admin/Host; Moderator: Admin/Host ONLY) */}
            {canManageRoles && (
              <div className="guide-card" style={{ display: "grid", gap: 7 }}>
                <div style={{ fontWeight: 900, fontSize: 13, color: isOwner ? "#fde047" : "#39ff14" }}>
                  STAFF MANAGEMENT ({isOwner ? "OWNER: MOD / ADMIN / HOST" : "MOD: ADMIN / HOST ONLY"})
                </div>
                <div style={{ display: "flex", gap: 5 }}>
                  <input
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="Search Main Name..."
                  />
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as "moderator" | "admin" | "host")}
                    style={{ width: 104 }}
                  >
                    {isOwner && <option value="moderator">Mod</option>}
                    <option value="admin">Admin</option>
                    <option value="host">Host</option>
                  </select>
                  <button type="button" className="button-submit" onClick={grantStaff}>
                    Add
                  </button>
                </div>
                {uSearch.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gap: 4,
                      padding: 6,
                      borderRadius: 10,
                      background: "#0b1410",
                      border: "1px solid rgba(52,211,153,0.4)",
                    }}
                  >
                    {uSearch.map((u) => {
                      const logo = String(u.pic || u.avatar || u.logo || "");
                      const nm = String(u.name || u.docId);
                      return (
                        <button
                          key={u.docId}
                          type="button"
                          onClick={() => setStaffName(nm)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "5px 7px",
                            borderRadius: 7,
                            border: "none",
                            background: "rgba(255,255,255,0.05)",
                            color: "#fff",
                            cursor: "pointer",
                            textAlign: "left",
                            fontSize: 12,
                          }}
                        >
                          {logo ? (
                            <img
                              src={logo}
                              alt={nm}
                              style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover" }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: "50%",
                                background: "#34d399",
                                color: "#03110c",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 900,
                                fontSize: 10,
                              }}
                            >
                              {nm[0]?.toUpperCase()}
                            </span>
                          )}
                          <div>
                            <b style={{ color: "#6ee7b7" }}>{nm}</b>
                            {u.ign && <div style={{ fontSize: 10, color: "#94a3b8" }}>IGN: {u.ign}</div>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
                {mods.map((m) => {
                  const tRole = (norm(m.role) || "host") as StaffRole;
                  const canRem =
                    norm(m.email) !== norm(OWNER_EMAIL) && canGrantRole(effRole, tRole);
                  return (
                    <div
                      key={m.docId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 12,
                        padding: "4px 0",
                        borderBottom: "1px solid rgba(255,255,255,0.06)",
                      }}
                    >
                      <span>
                        <b>{m.mainName || m.docId}</b>{" "}
                        <span style={{ color: roleColor(tRole), fontWeight: 800 }}>
                          [{roleLabel(tRole)}]
                        </span>
                      </span>
                      {canRem && (
                        <button type="button" className="logout-btn" onClick={() => revokeStaff(m)}>
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Coins: Mod & Owner ONLY */}
            {canAdjustCoins(effRole) && <UserCoinAdjustCard actor={actor} onDone={setMsg} />}

            {/* Real Money: Owner ONLY */}
            {canAdjustRealMoney(effRole) && <UserWalletAdjustCard user={user} onDone={setMsg} />}
          </div>
        )}
      </div>

      {/* Unified Full-Screen Match / Team Room Overlay inside Mod Hub */}
      {roomOverlay && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1700,
            display: "grid",
            gridTemplateRows: "auto auto 1fr",
            gap: 8,
            padding: 12,
            background:
              "radial-gradient(circle at top right, rgba(16,185,129,0.2), transparent 44%), #050a07",
            color: "#f8fafc",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: roomOverlay.kind === "match" ? "#6ee7b7" : "#7dd3fc" }}>
                {roomOverlay.title}
              </div>
              <div style={{ fontSize: 10, color: "#94a3b8" }}>{roomOverlay.sub}</div>
            </div>
            <button
              type="button"
              onClick={() => setRoomOverlay(null)}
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
              }}
            >
              <X size={16} />
            </button>
          </div>
          <CallBar
            scope={roomOverlay.callScope}
            peerId={myKey}
            name={user.name}
            role={effRole}
            avatar={myPic}
            title={roomOverlay.kind === "match" ? "MATCH CALL" : "SQUAD CALL"}
            compact
          />
          <div style={{ minHeight: 0, overflow: "hidden" }}>
            <RealtimeChatBox
              basePath={roomOverlay.basePath}
              meKey={myKey}
              meName={user.name}
              avatar={myPic || user.name.slice(0, 1).toUpperCase()}
              role={effRole}
              isOwnerViewer={isOwner}
              canSend
              isStaff
              fullPage
            />
          </div>
        </div>
      )}
      {isOwner && statusTeam && (
        <TeamStatusModal
          team={statusTeam}
          me={{ email: user.email, name: user.name, role: "owner" }}
          isOwnerViewer
          onClose={() => setStatusTeam(null)}
        />
      )}
    </div>
  );
}
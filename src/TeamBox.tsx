import { useEffect, useState, type ChangeEvent } from "react";
import { collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { MessageSquare, Phone, Settings, Shield, Trash2, UserPlus, Video, X } from "lucide-react";
import { db } from "./firebase";
import { compressLogo } from "./teamMedia";
import { TeamRoster } from "./TeamRoster";
import { TeamCreateCard } from "./TeamCreateCard";
import { TeamFinding } from "./TeamFinding";
import { TeamStatusModal } from "./TeamStatusModal";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import { SocialLogo, type AppName } from "./SocialLogo";
import { canSeeModTab, resolveStaffRole, type StaffRole } from "./modService";
import { sendUserNotification } from "./notificationService";
import { sameTeamPerson, type Member, type Team } from "./teamTypes";

export type { Member };
type Identity = Member & { uid?: string; email?: string; pic?: string };

const norm = (v?: string) => String(v || "").trim().toLowerCase();
const samePerson = sameTeamPerson;

export function TeamBox({ me, onVisit }: { me: Identity; onVisit: (m: Member) => void }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [eName, setEName] = useState("");
  const [eTag, setETag] = useState("");
  const [eBio, setEBio] = useState("");
  const [eLogo, setELogo] = useState("");
  const [invCmd, setInvCmd] = useState("");
  const [showAllAt, setShowAllAt] = useState(false);
  const [status, setStatus] = useState("");
  const [showStatus, setShowStatus] = useState(false);
  const [teamChatOpen, setTeamChatOpen] = useState(false);
  const [staffRole, setStaffRole] = useState<StaffRole>("user");

  useEffect(() => {
    const u1 = onSnapshot(collection(db, "teams"), (snap) => {
      const parsed = snap.docs.map((d) => ({
        id: Number(d.data().id ?? d.id),
        ...(d.data() as Omit<Team, "id">),
      }));
      const valid: Team[] = [];
      for (const t of parsed) {
        const count = Array.isArray(t.members) ? t.members.length : 0;
        if (count === 0) {
          deleteDoc(doc(db, "teams", String(t.id))).catch(() => {});
        } else {
          valid.push(t);
        }
      }
      setTeams(valid);
    });
    const u2 = onSnapshot(collection(db, "users"), (snap) => {
      const list = snap.docs
        .map((d) => ({ docId: d.id, ...d.data() }))
        .sort((a: any, b: any) =>
          String(a.name || a.username || a.docId).localeCompare(
            String(b.name || b.username || b.docId)
          )
        );
      setUsers(list);
    });
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    resolveStaffRole({ email: me.email || "", name: me.name })
      .then(setStaffRole)
      .catch(() => setStaffRole("user"));
  }, [me.email, me.name]);

  const myTeam = teams.find((t) => t.members.some((m) => samePerson(m, me)));
  const isLeader = Boolean(
    myTeam &&
      (myTeam.members.some((m) => m.isLeader)
        ? myTeam.members.some((m) => m.isLeader && samePerson(m, me))
        : samePerson(
            { name: myTeam.leader, uid: myTeam.leaderUid, email: myTeam.leaderEmail },
            me
          ))
  );
  const maxCap = myTeam ? myTeam.maxMembers || (myTeam.type === "Squad" ? 5 : 8) : 5;
  const isStaff = canSeeModTab(staffRole);

  const saveTeam = (updated: Team, note = "") => {
    if (!updated.members || updated.members.length === 0) {
      setTeams((prev) => prev.filter((t) => t.id !== updated.id));
      deleteDoc(doc(db, "teams", String(updated.id))).catch(() => {});
      if (note) setStatus(note);
      return;
    }
    setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (note) setStatus(note);
    setDoc(doc(db, "teams", String(updated.id)), updated, { merge: true }).catch(() => {});
  };

  const leaveMyTeam = () => {
    if (!myTeam) return;
    const rem = myTeam.members.filter((m) => !samePerson(m, me));
    if (rem.length === 0) {
      setTeams((prev) => prev.filter((t) => t.id !== myTeam.id));
      setStatus("সব মেম্বার চলে যাওয়ায় টিমটি অটোমেটিক রিমুভ হয়ে গেছে");
      deleteDoc(doc(db, "teams", String(myTeam.id))).catch(() => {});
      return;
    }
    const nextLeader = isLeader ? rem[0] : null;
    saveTeam(
      {
        ...myTeam,
        leader: nextLeader ? nextLeader.name : myTeam.leader,
        leaderUid: nextLeader ? (nextLeader as any).uid || "" : myTeam.leaderUid || "",
        leaderEmail: nextLeader ? (nextLeader as any).email || "" : myTeam.leaderEmail || "",
        members: rem.map((m, idx) => (nextLeader && idx === 0 ? { ...m, isLeader: true } : m)),
      } as Team,
      nextLeader ? `নতুন লিডার হয়েছেন ${nextLeader.name}` : "টিম থেকে বের হয়েছেন"
    );
  };

  const sendInvite = async (u: any) => {
    if (!myTeam || !isLeader) return;
    const tag = String(u.name || u.username || u.docId || "").trim();
    const targetKey = norm(u.email || u.docId || u.name);
    if (!tag) return;
    if (myTeam.members.some((m) => samePerson(m, u)) || (myTeam.invites || []).includes(tag)) {
      return setStatus(`${tag} ইতিমধ্যে টিমে বা ইনভাইট লিস্টে আছেন`);
    }
    saveTeam(
      { ...myTeam, invites: [...(myTeam.invites || []), tag] },
      `${tag}-কে টিম ইনভাইট ও নোটিফিকেশন পাঠানো হয়েছে ✅`
    );
    await sendUserNotification({
      toKey: targetKey,
      toName: tag,
      type: "team_invite",
      title: `🛡️ Team Invite: ${myTeam.name}`,
      body: `${me.name} আপনাকে "${myTeam.name}" টিমে (${myTeam.type}) ইনভাইট করেছেন। Profile → MY TEAMS থেকে Accept করুন!`,
      fromName: me.name,
      fromRole: staffRole,
      meta: { teamId: myTeam.id, teamName: myTeam.name },
    });
  };

  // Typing "@" lists ALL users in serial order with pic + game ID + UID + socials
  const isAtMode = showAllAt || invCmd.trim().startsWith("@");
  const atFilter = invCmd.trim().startsWith("@") ? norm(invCmd.trim().slice(1)) : "";
  const atDirectory = isAtMode
    ? users.filter((u) => {
        if (samePerson(u, me)) return false;
        if (!atFilter) return true;
        const g = Array.isArray(u.gameIds) ? u.gameIds.find((x: any) => x.active) || u.gameIds[0] : null;
        return [u.name, u.username, u.ign, g?.ign, g?.uid, u.uid].some((v) =>
          norm(String(v || "")).includes(atFilter)
        );
      })
    : [];

  async function pickEditLogo(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const data = await compressLogo(f).catch(() => "");
    if (data) setELogo(data);
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {status && (
        <div
          style={{
            fontSize: 12,
            color: "#39ff14",
            fontWeight: 700,
            padding: "8px 12px",
            borderRadius: 12,
            background: "rgba(57,255,20,0.1)",
            border: "1px solid rgba(57,255,20,0.3)",
          }}
        >
          {status}
        </div>
      )}

      {!myTeam && (
        <TeamCreateCard
          me={me}
          onCreated={(newTeam) => {
            setTeams((prev) => [...prev, newTeam]);
            setStatus(`"${newTeam.name}" তৈরি হয়েছে`);
            setDoc(doc(db, "teams", String(newTeam.id)), newTeam).catch(() => {});
          }}
        />
      )}

      {myTeam && (
        <div className="guide-card" style={{ display: "grid", gap: 10 }}>
          {/* Team Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {myTeam.logo ? (
                <img
                  src={myTeam.logo}
                  alt=""
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "2px solid #39ff14",
                    boxShadow: "0 0 14px rgba(57,255,20,0.35)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg,#10b981,#0ea5e9)",
                    color: "#03110c",
                    fontWeight: 900,
                    fontSize: 18,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {(myTeam.name || "T")[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="guide-title" style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {myTeam.name}
                  {myTeam.tag && (
                    <small style={{ color: "#fde047", fontSize: 11, fontWeight: 900 }}>[{myTeam.tag}]</small>
                  )}
                  <span style={{ fontSize: 11, color: "#94a3b8" }}>
                    ({myTeam.members.length}/{maxCap})
                  </span>
                </h2>
                <span style={{ fontSize: 11.5, color: "#39ff14", fontWeight: 700 }}>
                  {myTeam.type} · Leader: {myTeam.leader}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="logout-btn"
                style={{ borderColor: "#39ff14", color: "#39ff14", fontWeight: 800 }}
                onClick={() => setShowStatus(true)}
              >
                Team Status
              </button>
              <button
                type="button"
                className="logout-btn"
                style={{
                  borderColor: "rgba(56,189,248,0.48)",
                  color: "#7dd3fc",
                  fontWeight: 800,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
                onClick={() => {
                  setEName(myTeam.name);
                  setETag(myTeam.tag || "");
                  setEBio(myTeam.bio || "");
                  setELogo(myTeam.logo || "");
                  setConfirmDelete(false);
                  setShowSettings(true);
                }}
              >
                <Settings size={13} /> Settings
                {isLeader && ((myTeam.reqs?.length || 0) + (myTeam.invites?.length || 0) > 0) && (
                  <span
                    style={{
                      marginLeft: 2,
                      padding: "0 5px",
                      borderRadius: 999,
                      background: "rgba(250,204,21,0.22)",
                      color: "#fde047",
                      fontSize: 9.5,
                      fontWeight: 900,
                      lineHeight: "15px",
                    }}
                  >
                    {(myTeam.reqs?.length || 0) + (myTeam.invites?.length || 0)}
                  </span>
                )}
              </button>
              <button type="button" className="logout-btn" onClick={leaveMyTeam}>
                Leave
              </button>
            </div>
          </div>

          {myTeam.bio && <p style={{ fontSize: 12, color: "#cbd5e1", margin: 0 }}>{myTeam.bio}</p>}

          {/* Premium Squad Lounge Launch Card */}
          <div
            style={{
              padding: "14px",
              borderRadius: 18,
              background:
                "radial-gradient(circle at top right, rgba(57,255,20,0.2), transparent 50%), linear-gradient(145deg, #0b1c14 0%, #07131e 100%)",
              border: "1px solid rgba(57,255,20,0.38)",
              boxShadow: "0 10px 26px rgba(0,0,0,0.45)",
              display: "grid",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    background: "linear-gradient(135deg, rgba(57,255,20,0.26), rgba(14,165,233,0.24))",
                    border: "1px solid rgba(57,255,20,0.5)",
                    display: "grid",
                    placeItems: "center",
                    color: "#39ff14",
                    flexShrink: 0,
                  }}
                >
                  <Shield size={20} />
                </div>
                <div style={{ color: "#f8fafc", fontSize: 14, fontWeight: 900, letterSpacing: "0.02em" }}>
                  SQUAD LOUNGE
                </div>
              </div>
              <div style={{ display: "flex", gap: 5, color: "#6ee7b7" }}>
                <span style={{ width: 28, height: 28, borderRadius: 999, background: "rgba(16,185,129,0.16)", border: "1px solid rgba(52,211,153,0.38)", display: "grid", placeItems: "center" }}>
                  <Phone size={13} />
                </span>
                <span style={{ width: 28, height: 28, borderRadius: 999, background: "rgba(14,165,233,0.16)", border: "1px solid rgba(56,189,248,0.38)", color: "#7dd3fc", display: "grid", placeItems: "center" }}>
                  <Video size={13} />
                </span>
                <span style={{ width: 28, height: 28, borderRadius: 999, background: "rgba(250,204,21,0.14)", border: "1px solid rgba(250,204,21,0.35)", color: "#fde047", display: "grid", placeItems: "center" }}>
                  <MessageSquare size={13} />
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTeamChatOpen(true)}
              style={{
                width: "100%",
                padding: "11px 14px",
                borderRadius: 13,
                border: "none",
                background: "linear-gradient(135deg, #39ff14 0%, #10b981 55%, #0ea5e9 100%)",
                color: "#03110a",
                fontSize: 13,
                fontWeight: 900,
                letterSpacing: "0.03em",
                cursor: "pointer",
                boxShadow: "0 6px 20px rgba(16,185,129,0.38)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <MessageSquare size={15} /> Enter Squad Chat & Call
            </button>
          </div>

          {/* @ Invite Directory — Replaces Old Search Box */}
          {isLeader && (
            <div
              style={{
                display: "grid",
                gap: 8,
                padding: 11,
                borderRadius: 14,
                background: "rgba(6, 13, 10, 0.9)",
                border: "1px solid rgba(56,189,248,0.28)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: "#7dd3fc", display: "flex", alignItems: "center", gap: 6 }}>
                  <UserPlus size={14} /> Invite Player (@)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showAllAt;
                    setShowAllAt(next);
                    if (next && !invCmd.startsWith("@")) setInvCmd("@");
                    if (!next) setInvCmd("");
                  }}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid rgba(57,255,20,0.4)",
                    background: isAtMode ? "rgba(57,255,20,0.2)" : "rgba(57,255,20,0.08)",
                    color: "#39ff14",
                    fontSize: 10.5,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  {isAtMode ? "Close List" : "@ All Players"}
                </button>
              </div>

              <input
                value={invCmd}
                onChange={(e) => {
                  const val = e.target.value;
                  setInvCmd(val);
                  if (val.trim().startsWith("@")) setShowAllAt(true);
                }}
                placeholder="Type @ to view all players (pic, IGN, UID, socials)"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "9px 12px",
                  borderRadius: 10,
                  border: `1px solid ${isAtMode ? "#39ff14" : "rgba(255,255,255,0.16)"}`,
                  background: "#07100c",
                  color: "#fff",
                  fontSize: 12,
                }}
              />

              {isAtMode && (
                <div
                  style={{
                    display: "grid",
                    gap: 8,
                    maxHeight: 340,
                    overflowY: "auto",
                    paddingRight: 2,
                  }}
                >
                  <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>
                    Showing {atDirectory.length} player{atDirectory.length === 1 ? "" : "s"} in serial order
                  </div>
                  {atDirectory.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: "#94a3b8", padding: 10, textAlign: "center" }}>
                      কোনো প্লেয়ার পাওয়া যায়নি।
                    </div>
                  ) : (
                    atDirectory.map((u, idx) => {
                      const nm = String(u.name || u.username || u.docId);
                      const pic = String(u.pic || u.avatar || u.logo || "");
                      const gameIds = Array.isArray(u.gameIds) ? u.gameIds : [];
                      const activeGame = gameIds.find((x: any) => x.active) || gameIds[0] || null;
                      const ign = activeGame?.ign || u.ign || "Not set";
                      const uid = activeGame?.uid || u.uid || "Not set";
                      const socials: { id: number; app: AppName; link: string }[] = Array.isArray(u.socials)
                        ? u.socials
                        : [];
                      const alreadyIn = myTeam.members.some((m) => samePerson(m, u));
                      const alreadyInv = (myTeam.invites || []).includes(nm);

                      return (
                        <div
                          key={u.docId}
                          style={{
                            padding: 10,
                            borderRadius: 14,
                            background: "linear-gradient(155deg, rgba(13,24,19,0.96), rgba(8,14,19,0.96))",
                            border: "1px solid rgba(57,255,20,0.24)",
                            display: "grid",
                            gap: 7,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                              <span style={{ fontSize: 10, fontWeight: 900, color: "#fde047", minWidth: 20 }}>
                                #{idx + 1}
                              </span>
                              {pic ? (
                                <img
                                  src={pic}
                                  alt={nm}
                                  style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "1.5px solid #39ff14",
                                    flexShrink: 0,
                                  }}
                                />
                              ) : (
                                <span
                                  style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: "50%",
                                    background: "linear-gradient(135deg,#10b981,#0ea5e9)",
                                    color: "#03110c",
                                    display: "grid",
                                    placeItems: "center",
                                    fontWeight: 900,
                                    fontSize: 14,
                                    flexShrink: 0,
                                  }}
                                >
                                  {nm.slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 12.5, fontWeight: 900, color: "#f8fafc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {nm} {u.username && <span style={{ color: "#39ff14", fontSize: 10.5, fontWeight: 700 }}>@{String(u.username).replace(/^@/, "")}</span>}
                                </div>
                                <div style={{ fontSize: 10.5, color: "#cbd5e1", fontWeight: 700 }}>
                                  IGN: <b style={{ color: "#7dd3fc" }}>{ign}</b> · UID: <b style={{ color: "#fde047" }}>{uid}</b>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={alreadyIn || alreadyInv}
                              onClick={() => sendInvite(u)}
                              style={{
                                padding: "6px 11px",
                                borderRadius: 10,
                                border: "none",
                                background: alreadyIn
                                  ? "rgba(148,163,184,0.2)"
                                  : alreadyInv
                                    ? "rgba(250,204,21,0.18)"
                                    : "linear-gradient(135deg,#39ff14,#16a34a)",
                                color: alreadyIn ? "#94a3b8" : alreadyInv ? "#fde047" : "#041108",
                                fontSize: 10.5,
                                fontWeight: 900,
                                cursor: alreadyIn || alreadyInv ? "default" : "pointer",
                                flexShrink: 0,
                              }}
                            >
                              {alreadyIn ? "In Team" : alreadyInv ? "Invited" : "Invite"}
                            </button>
                          </div>

                          {socials.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingLeft: 28 }}>
                              {socials.map((s) => (
                                <a
                                  key={s.id}
                                  href={s.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "3px 7px",
                                    borderRadius: 999,
                                    background: "rgba(255,255,255,0.06)",
                                    border: "1px solid rgba(255,255,255,0.12)",
                                    color: "#7dd3fc",
                                    fontSize: 10,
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
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Full-Screen Squad Chat & Call Overlay */}
      {myTeam && teamChatOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1500,
            display: "grid",
            gridTemplateRows: "auto auto 1fr",
            gap: 8,
            background:
              "radial-gradient(circle at top right, rgba(16,185,129,0.22), transparent 42%), radial-gradient(circle at top left, rgba(14,165,233,0.14), transparent 38%), #050a07",
            padding: "12px 12px 16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "2px 0 6px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              {myTeam.logo ? (
                <img
                  src={myTeam.logo}
                  alt=""
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1.5px solid rgba(52,211,153,0.65)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg,#10b981,#0ea5e9)",
                    color: "#03110c",
                    fontWeight: 900,
                    fontSize: 14,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {(myTeam.name || "T")[0]?.toUpperCase()}
                </div>
              )}
              <div style={{ color: "#6ee7b7", fontSize: 15, fontWeight: 900 }}>{myTeam.name} LOUNGE</div>
            </div>
            <button
              type="button"
              onClick={() => setTeamChatOpen(false)}
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.18)",
                background: "rgba(255,255,255,0.07)",
                color: "#f8fafc",
                fontSize: 16,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
          <CallBar
            scope={`team-${myTeam.id}`}
            peerId={String(me.email || me.uid || me.name).toLowerCase()}
            name={me.name}
            role={staffRole}
            avatar={me.pic || ""}
            title={`${myTeam.name.toUpperCase()} CALL`}
          />
          <div style={{ minHeight: 0, overflow: "hidden" }}>
            <RealtimeChatBox
              basePath={`teams/${myTeam.id}`}
              meKey={String(me.email || me.uid || me.name).toLowerCase()}
              meName={me.name}
              avatar={me.pic || me.name.slice(0, 1).toUpperCase()}
              role={staffRole}
              isOwnerViewer={staffRole === "owner"}
              canSend
              isStaff={isStaff}
              fullPage
            />
          </div>
        </div>
      )}

      {myTeam && showSettings && (
        <div
          onClick={() => setShowSettings(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1400,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 12,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 440,
              maxHeight: "86vh",
              overflowY: "auto",
              padding: 14,
              borderRadius: 18,
              background: "linear-gradient(160deg, #0b1812 0%, #050a08 100%)",
              border: "1px solid rgba(56,189,248,0.42)",
              boxShadow: "0 20px 52px rgba(0,0,0,0.7)",
              display: "grid",
              gap: 12,
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc", display: "flex", alignItems: "center", gap: 6 }}>
                  <Settings size={16} color="#7dd3fc" /> Team Settings
                </div>
                <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
                  {myTeam.name} {myTeam.tag ? `[${myTeam.tag}]` : ""} · {isLeader ? "Leader Controls" : "Member View"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* 1. Team Name / Tag / Bio / Logo (Leader Only) */}
            {isLeader && (
              <div
                style={{
                  display: "grid",
                  gap: 8,
                  padding: 11,
                  borderRadius: 13,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.1)",
                }}
              >
                <b style={{ fontSize: 11.5, color: "#39ff14" }}>Team Info (Name, Tag & Logo)</b>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 6 }}>
                  <input value={eName} onChange={(e) => setEName(e.target.value)} placeholder="Team Name" />
                  <input value={eTag} onChange={(e) => setETag(e.target.value)} placeholder="Tag (max 6)" maxLength={6} />
                </div>
                <input value={eBio} onChange={(e) => setEBio(e.target.value)} placeholder="Team Bio" />
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {eLogo ? (
                    <img
                      src={eLogo}
                      alt=""
                      style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", border: "1.5px solid #39ff14" }}
                    />
                  ) : null}
                  <label className="logout-btn" style={{ flex: 1, textAlign: "center", cursor: "pointer", fontSize: 11 }}>
                    Change Logo <input type="file" accept="image/*" onChange={pickEditLogo} hidden />
                  </label>
                </div>
                <button
                  type="button"
                  className="button-submit"
                  style={{ padding: "8px 12px", fontSize: 12 }}
                  onClick={() => {
                    if (!eName.trim()) return setStatus("টিমের নাম ফাঁকা রাখা যাবে না");
                    saveTeam(
                      {
                        ...myTeam,
                        name: eName.trim(),
                        tag: eTag.trim().toUpperCase().slice(0, 6),
                        bio: eBio.trim(),
                        logo: eLogo,
                      },
                      "টিমের নাম, ট্যাগ ও তথ্য আপডেট হয়েছে ✅"
                    );
                    setShowSettings(false);
                  }}
                >
                  Save Changes
                </button>
              </div>
            )}

            {/* 2. Pending Invites, Join Requests & Roster (Role, Leadership Transfer, Kick) */}
            <TeamRoster
              team={myTeam}
              me={me}
              isLeader={isLeader}
              maxCap={maxCap}
              onVisit={(m) => {
                setShowSettings(false);
                onVisit(m);
              }}
              onUpdate={(fn, note) => saveTeam(fn(myTeam), note)}
            />

            {/* 3. Danger Zone: Delete Team (Leader Only) */}
            {isLeader && (
              <div
                style={{
                  display: "grid",
                  gap: 7,
                  padding: 11,
                  borderRadius: 13,
                  background: "rgba(244,63,94,0.08)",
                  border: "1px solid rgba(244,63,94,0.34)",
                }}
              >
                <b style={{ fontSize: 11.5, color: "#fda4af" }}>Danger Zone</b>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(248,113,113,0.5)",
                      background: "rgba(239,68,68,0.16)",
                      color: "#fecaca",
                      fontSize: 12,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={13} /> Delete Team
                  </button>
                ) : (
                  <div style={{ display: "grid", gap: 6 }}>
                    <div style={{ fontSize: 11, color: "#fecaca" }}>
                      নিশ্চিত তো? "{myTeam.name}" টিমটি স্থায়ীভাবে ডিলিট হবে (তবে লাইফটাইম টুর্নামেন্ট স্ট্যাটস সেভড থাকবে)।
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setTeams((prev) => prev.filter((t) => t.id !== myTeam.id));
                          setStatus("টিম ডিলিট করা হয়েছে");
                          setShowSettings(false);
                          deleteDoc(doc(db, "teams", String(myTeam.id))).catch(() => {});
                        }}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 9,
                          border: "none",
                          background: "#dc2626",
                          color: "#fff",
                          fontSize: 11.5,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        className="logout-btn"
                        onClick={() => setConfirmDelete(false)}
                        style={{ fontSize: 11.5 }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {myTeam && showStatus && (
        <TeamStatusModal
          team={myTeam}
          me={{ ...me, role: staffRole }}
          isOwnerViewer={staffRole === "owner"}
          onClose={() => setShowStatus(false)}
        />
      )}

      <TeamFinding
        teams={teams}
        me={me}
        hasTeam={Boolean(myTeam)}
        onReq={(teamId) => {
          const target = teams.find((t) => t.id === teamId);
          const cap = target ? target.maxMembers || (target.type === "Squad" ? 5 : 8) : 5;
          if (
            !target ||
            target.members.length >= cap ||
            target.members.some((m) => samePerson(m, me)) ||
            target.reqs.some((r) => samePerson(r, me))
          )
            return;
          saveTeam(
            { ...target, reqs: [...target.reqs, { ...me, role: "Rusher" }] },
            `"${target.name}"-এ রিকোয়েস্ট পাঠানো হয়েছে`
          );
        }}
        onAcceptInv={(teamId) => {
          const target = teams.find((t) => t.id === teamId);
          const cap = target ? target.maxMembers || (target.type === "Squad" ? 5 : 8) : 5;
          if (!target || target.members.length >= cap) return;
          saveTeam(
            {
              ...target,
              members: [...target.members, { ...me, role: "Rusher" }],
              invites: target.invites.filter((x) => x !== me.name && x !== me.uid),
            },
            `"${target.name}" টিমে যুক্ত হয়েছেন`
          );
        }}
        onDeclineInv={(teamId) => {
          const target = teams.find((t) => t.id === teamId);
          if (!target) return;
          saveTeam(
            {
              ...target,
              invites: target.invites.filter((x) => x !== me.name && x !== me.uid),
            },
            "ইনভাইট বাতিল করা হয়েছে"
          );
        }}
      />
    </div>
  );
}
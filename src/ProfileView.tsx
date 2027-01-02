import { useEffect, useState, type ChangeEvent } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { Bell, CheckCheck, X } from "lucide-react";
import { db } from "./firebase";
import { useAuthGate } from "./AuthGate";
import type { UserAcc } from "./HomeView.tsx";
import { GameBox, SocialBox } from "./ProfileParts.tsx";
import { TeamBox, type Member } from "./TeamBox.tsx";
import {
  fmtNotifTime,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIF_META,
  type BroadcastNotification,
  type UserNotification,
} from "./notificationService";
import { resolveStaffRole, roleColor, roleLabel, type StaffRole } from "./modService";

type Props = {
  user: UserAcc;
  onUpdateUser: (u: UserAcc) => void;
  onBack?: () => void;
  onLogout: () => void;
};

const norm = (s?: string) => String(s || "").trim().toLowerCase();

export default function ProfileView({ user, onUpdateUser, onBack, onLogout }: Props) {
  const [tab, setTab] = useState<"general" | "teams">("general");
  const [visit, setVisit] = useState<Member | null>(null);
  const [pic, setPic] = useState("");
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [lockedName, setLockedName] = useState(Boolean(user.name?.trim()));
  const [staffRole, setStaffRole] = useState<StaffRole>("user");
  const [notifOpen, setNotifOpen] = useState(false);
  const [userNotifs, setUserNotifs] = useState<UserNotification[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastNotification[]>([]);

  const { isGuest, openAuth } = useAuthGate();
  const myKey = norm(user.email || user.username || user.name);
  const safeEmail = norm(user.email);
  const userRef = safeEmail ? doc(db, "users", safeEmail) : null;

  useEffect(() => {
    if (isGuest || !userRef) return;
    getDoc(userRef)
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        if (d.name) {
          setName(d.name);
          setLockedName(true);
        }
        if (d.username) setUsername(d.username);
        if (d.bio) setBio(d.bio);
        if (d.pic) setPic(d.pic);
      })
      .catch(() => {});
    resolveStaffRole({ email: user.email, name: user.name })
      .then(setStaffRole)
      .catch(() => setStaffRole("user"));
  }, [user.email, isGuest]);

  // Listen to per-user notifications & global broadcasts
  useEffect(() => {
    if (isGuest || !myKey) return;
    const u1 = onSnapshot(
      collection(db, "userNotifications"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, "id">) }))
          .filter((n) => norm(n.toKey) === myKey || (user.name && norm(n.toName) === norm(user.name)))
          .sort((a, b) => (b.at || 0) - (a.at || 0));
        setUserNotifs(list);
      },
      () => {}
    );
    const u2 = onSnapshot(
      collection(db, "broadcastNotifications"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BroadcastNotification, "id">) }))
          .sort((a, b) => (b.at || 0) - (a.at || 0))
          .slice(0, 30);
        setBroadcasts(list);
      },
      () => {}
    );
    return () => {
      u1();
      u2();
    };
  }, [isGuest, myKey, user.name]);

  if (isGuest) {
    return (
      <div className="home-wrap">
        <div
          className="home-container"
          style={{
            minHeight: "65vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "min(410px, 100%)",
              padding: "28px 22px",
              borderRadius: 22,
              background: "linear-gradient(165deg, #0b1411 0%, #050807 100%)",
              border: "1px solid rgba(57,255,20,0.34)",
              boxShadow: "0 20px 50px rgba(0,0,0,0.7)",
              textAlign: "center",
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ fontSize: 19, fontWeight: 900, color: "#39ff14", letterSpacing: "0.06em" }}>
              ESPORT TREAD
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#f8fafc" }}>
              Guest Browsing Mode
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: "#94a3b8", lineHeight: 1.5 }}>
              আপনি লগইন ছাড়াই সব টুর্নামেন্ট, পোল ও চ্যাট দেখতে পারবেন। জয়েন, পোল পিক, টিম বা প্রোফাইল ব্যবহার করতে Sign In অথবা Create Account করুন।
            </p>
            <button
              type="button"
              onClick={() => openAuth("Sign in or create an account to access your profile, wallet & team.")}
              style={{
                height: 46,
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(135deg, #39ff14 0%, #10b981 100%)",
                color: "#031107",
                fontSize: 14,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const unreadIds = userNotifs.filter((n) => !n.read).map((n) => n.id);
  const unreadCount = unreadIds.length;

  function pickPic(e: ChangeEvent<HTMLInputElement>) {
    if (visit) return;
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      if (typeof r.result === "string") {
        setPic(r.result);
        if (userRef) setDoc(userRef, { pic: r.result }, { merge: true }).catch(() => {});
      }
    };
    r.readAsDataURL(f);
  }

  async function save() {
    if (visit || !name.trim() || !username.trim()) return;
    setSavedMsg("");
    const cleanName = name.trim();
    const cleanUser = username.trim().replace(/^@/, "");

    if (!lockedName) {
      const snap = await getDocs(
        query(collection(db, "users"), where("name", "==", cleanName))
      ).catch(() => null);
      if (snap?.docs.some((d) => d.id.toLowerCase() !== user.email.toLowerCase())) {
        setSavedMsg("এই Full Name ইতিমধ্যে অন্য একজন ব্যবহার করছে!");
        return;
      }
    }

    if (!userRef) return;
    await setDoc(
      userRef,
      { name: cleanName, username: cleanUser, bio: bio.trim(), pic, email: user.email },
      { merge: true }
    ).catch(() => {});
    if (!lockedName && cleanName) setLockedName(true);
    onUpdateUser({ ...user, name: cleanName, username: cleanUser });
    setSavedMsg("Profile সেভ হয়েছে!");
  }

  // Merge user notifications + broadcasts into one chronological timeline
  const combinedFeed = [
    ...userNotifs.map((n) => ({ kind: "user" as const, at: n.at || 0, item: n })),
    ...broadcasts.map((b) => ({ kind: "broadcast" as const, at: b.at || 0, item: b })),
  ].sort((a, b) => b.at - a.at);

  if (visit) {
    return (
      <div className="home-wrap">
        <div className="home-container">
          <button type="button" className="logout-btn" onClick={() => setVisit(null)}>
            ← Back to Team
          </button>
          <div className="guide-card" style={{ marginTop: 12 }}>
            <div style={{ fontSize: 11, color: "#39ff14", marginBottom: 4 }}>
              VIEW ONLY • PROFILE VISIT
            </div>
            <h2 className="guide-title">
              {visit.name} {visit.isLeader ? "(Leader)" : ""}
            </h2>
            <p style={{ color: "#39ff14", fontSize: 13 }}>
              IGN: {visit.ign} • UID: {visit.uid}
            </p>
            <p style={{ color: "#e5e7eb", fontSize: 13, marginTop: 6 }}>{visit.bio}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="home-wrap">
      <div className="home-container">
        <div className="home-top">
          <h1 className="home-welcome">
            MY <span>PROFILE</span>
          </h1>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {/* Notification Bell Icon */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              title="Notifications"
              style={{
                position: "relative",
                width: 38,
                height: 38,
                borderRadius: 999,
                border: `1px solid ${unreadCount > 0 ? "rgba(250,204,21,0.7)" : "rgba(57,255,20,0.4)"}`,
                background: unreadCount > 0 ? "rgba(250,204,21,0.16)" : "rgba(10,18,14,0.92)",
                color: unreadCount > 0 ? "#fde047" : "#39ff14",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                boxShadow: unreadCount > 0 ? "0 0 14px rgba(250,204,21,0.35)" : "none",
              }}
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    minWidth: 18,
                    height: 18,
                    padding: "0 4px",
                    borderRadius: 999,
                    background: "#ef4444",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 900,
                    display: "grid",
                    placeItems: "center",
                    border: "2px solid #050a07",
                  }}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            {onBack && (
              <button type="button" className="logout-btn" onClick={onBack}>
                Home
              </button>
            )}
            <button type="button" className="logout-btn" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className="button-submit"
            style={{ opacity: tab === "general" ? 1 : 0.6 }}
            onClick={() => setTab("general")}
          >
            GENERAL
          </button>
          <button
            type="button"
            className="button-submit"
            style={{ opacity: tab === "teams" ? 1 : 0.6 }}
            onClick={() => setTab("teams")}
          >
            MY TEAMS
          </button>
        </div>

        {tab === "general" ? (
          <>
            <div className="guide-card">
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ textAlign: "center" }}>
                  <img
                    src={pic || "https://via.placeholder.com/70?text=FF"}
                    alt="pic"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid #39ff14",
                    }}
                  />
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: "#39ff14",
                      marginTop: 4,
                      cursor: "pointer",
                    }}
                  >
                    {pic ? "Edit Pic" : "Add Pic"}
                    <input type="file" accept="image/*" onChange={pickPic} hidden />
                  </label>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 19, fontWeight: 700, color: "#fff" }}>{name}</span>
                    {staffRole !== "user" && (
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: 999,
                          background: "rgba(255,255,255,0.08)",
                          border: `1px solid ${roleColor(staffRole)}`,
                          color: roleColor(staffRole),
                          fontSize: 9.5,
                          fontWeight: 900,
                        }}
                      >
                        {roleLabel(staffRole)}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: "#39ff14" }}>@{username}</div>
                  {bio.trim() && (
                    <p style={{ fontSize: 13, color: "#cbd5e1", marginTop: 4 }}>{bio}</p>
                  )}
                </div>
              </div>

              <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                <input
                  value={name}
                  disabled={lockedName}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                />
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Your Bio"
                />
                {savedMsg && (
                  <div style={{ color: "#39ff14", fontSize: 12, fontWeight: 700 }}>{savedMsg}</div>
                )}
                <button type="button" className="button-submit" onClick={save}>
                  Save Info
                </button>
              </div>
            </div>

            <GameBox email={user.email} />
            <SocialBox email={user.email} />
          </>
        ) : (
          <TeamBox
            me={{
              name,
              username,
              ign: name,
              uid: "",
              email: user.email,
              bio: bio || "ESPORT TREAD Player",
              role: "Rusher",
              pic,
            }}
            onVisit={(m) => setVisit(m)}
          />
        )}
      </div>

      {/* Notification Center Modal */}
      {notifOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1800,
            background: "rgba(2, 6, 4, 0.86)",
            backdropFilter: "blur(6px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            padding: "20px 12px 40px",
            overflowY: "auto",
          }}
          onClick={() => setNotifOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              borderRadius: 20,
              background: "linear-gradient(160deg, #0b1611 0%, #060b0f 100%)",
              border: "1px solid rgba(57,255,20,0.38)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.75)",
              overflow: "hidden",
              display: "grid",
            }}
          >
            <div
              style={{
                padding: "13px 15px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Bell size={18} color="#fde047" />
                <div style={{ fontSize: 15, fontWeight: 900, color: "#f8fafc" }}>
                  Notifications
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllNotificationsRead(unreadIds)}
                    style={{
                      padding: "5px 9px",
                      borderRadius: 999,
                      border: "1px solid rgba(57,255,20,0.4)",
                      background: "rgba(57,255,20,0.12)",
                      color: "#39ff14",
                      fontSize: 10,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      cursor: "pointer",
                    }}
                  >
                    <CheckCheck size={12} /> Read All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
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
            </div>

            <div style={{ maxHeight: "72vh", overflowY: "auto", padding: 12, display: "grid", gap: 8 }}>
              {combinedFeed.length === 0 ? (
                <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 12.5, padding: "36px 12px" }}>
                  এখনো কোনো নোটিফিকেশন নেই।
                </div>
              ) : (
                combinedFeed.map((entry) => {
                  if (entry.kind === "broadcast") {
                    const b = entry.item;
                    const meta = b.kind === "offer" ? NOTIF_META.offer : NOTIF_META.broadcast;
                    return (
                      <div
                        key={`bc-${b.id}`}
                        style={{
                          padding: 11,
                          borderRadius: 14,
                          background: meta.bg,
                          border: `1px solid ${meta.color}55`,
                          display: "grid",
                          gap: 4,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 900, color: meta.color }}>
                            {meta.icon} {b.title}
                          </span>
                          <span style={{ fontSize: 9.5, color: "#94a3b8" }}>{fmtNotifTime(b.at)}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#f8fafc", lineHeight: 1.4 }}>{b.body}</div>
                        <div style={{ fontSize: 9.5, color: "#cbd5e1", fontWeight: 700 }}>
                          Sent by {b.fromName} ({String(b.fromRole || "staff").toUpperCase()}) · All Members
                        </div>
                      </div>
                    );
                  }

                  const n = entry.item;
                  const meta = NOTIF_META[n.type] || NOTIF_META.admin;
                  return (
                    <div
                      key={n.id}
                      onClick={() => !n.read && markNotificationRead(n.id)}
                      style={{
                        padding: 11,
                        borderRadius: 14,
                        background: n.read ? "rgba(255,255,255,0.03)" : meta.bg,
                        border: `1px solid ${n.read ? "rgba(255,255,255,0.09)" : `${meta.color}70`}`,
                        display: "grid",
                        gap: 4,
                        cursor: n.read ? "default" : "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 900, color: meta.color, display: "inline-flex", alignItems: "center", gap: 5 }}>
                          {!n.read && (
                            <span style={{ width: 6, height: 6, borderRadius: 999, background: "#ef4444" }} />
                          )}
                          {meta.icon} {n.title}
                        </span>
                        <span style={{ fontSize: 9.5, color: "#94a3b8", flexShrink: 0 }}>
                          {fmtNotifTime(n.at)}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "#f8fafc", lineHeight: 1.4 }}>{n.body}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 9.5, color: "#94a3b8", fontWeight: 700 }}>
                        <span>{meta.label}</span>
                        {n.fromName && <span>From: {n.fromName}</span>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
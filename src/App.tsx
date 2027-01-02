import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import "./App.css";
import { auth, db, isFirebaseConfigured } from "./firebase";
import AuthView from "./AuthView";
import { AuthGateContext, GUEST_USER, isGuestUser } from "./AuthGate";
import HomeView, { type UserAcc } from "./HomeView";
import ProfileView from "./ProfileView";
import ChatsView from "./ChatsView";
import TourneyView from "./TourneyView";
import TradingView from "./TradingView";
import ModPanel from "./ModPanel";
import SupportCenter from "./SupportCenter";
import {
  canManagePolls,
  canSeeModTab,
  cleanModPatch,
  resolveStaffRole,
  writeActivityHistory,
  type StaffRole,
} from "./modService";
import {
  playStaffAlertChime,
  PRIORITY_STYLE,
  type SupportNotification,
} from "./supportTypes";
import {
  NOTIF_META,
  type BroadcastNotification,
  type UserNotification,
} from "./notificationService";

type TabKey = "home" | "tournament" | "trading" | "update" | "profile" | "mod";

const BASE_NAV: { key: TabKey; label: string }[] = [
  { key: "home", label: "HOME" },
  { key: "tournament", label: "TOURNEY" },
  { key: "trading", label: "TRADING" },
  { key: "update", label: "CHAT'S" },
  { key: "profile", label: "PROFILE" },
];

type PushBanner = { id: string; title: string; body: string; color: string; icon: string; meta?: string };

export default function App() {
  const [users, setUsers] = useState<UserAcc[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAcc | null>(null);
  const [role, setRole] = useState<StaffRole>("user");
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<TabKey>("home");
  const [tradingNote, setTradingNote] = useState("");
  const [editTrade, setEditTrade] = useState(false);
  const [tradeDraft, setTradeDraft] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState("");

  // Support popup & real-time notifications
  const [supportOpen, setSupportOpen] = useState(false);
  const [openSupportCount, setOpenSupportCount] = useState(0);
  const [staffAlert, setStaffAlert] = useState<SupportNotification | null>(null);
  const [pushBanner, setPushBanner] = useState<PushBanner | null>(null);
  const [modFocusTicketId, setModFocusTicketId] = useState<string>("");
  const [modFocusTab, setModFocusTab] = useState<"support" | "room" | undefined>(undefined);
  const seenNotifIds = useRef<Set<string>>(new Set());
  const firstNotifSnapshot = useRef(true);
  const seenPushIds = useRef<Set<string>>(new Set());
  const firstBroadcastSnap = useRef(true);
  const firstUserNotifSnap = useRef(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const email = fbUser.email || "";
        const snap = await getDoc(doc(db, "users", email.toLowerCase())).catch(() => null);
        const savedData = snap?.exists() ? snap.data() : null;
        const fallbackName = savedData?.name || fbUser.displayName || email.split("@")[0] || "Player";
        setCurrentUser((prev) =>
          prev && prev.email.toLowerCase() === email.toLowerCase()
            ? prev
            : {
                name: fallbackName,
                username: savedData?.username || fallbackName.replace(/\s+/g, "").toLowerCase(),
                email,
                password: "",
              }
        );
      }
      setReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) {
      setRole("user");
      return;
    }
    resolveStaffRole(currentUser).then(setRole).catch(() => setRole("user"));
  }, [currentUser]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onSnapshot(
      doc(db, "esport_tread", "guide_config"),
      (snap) => {
        if (snap.exists() && typeof snap.data().tradingSlot === "string") {
          setTradingNote(snap.data().tradingSlot);
        }
      },
      () => {}
    );
  }, []);

  // Auto-hide top overlay push banner after 7s
  useEffect(() => {
    if (!pushBanner) return;
    const t = window.setTimeout(() => setPushBanner(null), 7000);
    return () => window.clearTimeout(t);
  }, [pushBanner]);

  // Global Broadcast + Personal User Notifications top-of-screen overlay banner
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser) return;
    const myKey = String(currentUser.email || currentUser.username || currentUser.name).trim().toLowerCase();

    const uBc = onSnapshot(
      collection(db, "broadcastNotifications"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BroadcastNotification, "id">) }))
          .sort((a, b) => (b.at || 0) - (a.at || 0));

        if (firstBroadcastSnap.current) {
          firstBroadcastSnap.current = false;
          list.forEach((b) => seenPushIds.current.add(`bc-${b.id}`));
          return;
        }
        const newest = list.find((b) => !seenPushIds.current.has(`bc-${b.id}`));
        if (newest) {
          seenPushIds.current.add(`bc-${newest.id}`);
          const meta = newest.kind === "offer" ? NOTIF_META.offer : NOTIF_META.broadcast;
          setPushBanner({
            id: `bc-${newest.id}`,
            title: newest.title,
            body: newest.body,
            color: meta.color,
            icon: meta.icon,
            meta: `${newest.fromName} (${String(newest.fromRole || "staff").toUpperCase()})`,
          });
          playStaffAlertChime();
        }
      },
      () => {}
    );

    const uUser = onSnapshot(
      collection(db, "userNotifications"),
      (snap) => {
        const mine = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, "id">) }))
          .filter(
            (n) =>
              !n.read &&
              (String(n.toKey || "").trim().toLowerCase() === myKey ||
                String(n.toName || "").trim().toLowerCase() === currentUser.name.trim().toLowerCase())
          )
          .sort((a, b) => (b.at || 0) - (a.at || 0));

        if (firstUserNotifSnap.current) {
          firstUserNotifSnap.current = false;
          mine.forEach((n) => seenPushIds.current.add(`un-${n.id}`));
          return;
        }
        const newest = mine.find((n) => !seenPushIds.current.has(`un-${n.id}`));
        if (newest) {
          seenPushIds.current.add(`un-${newest.id}`);
          const meta = NOTIF_META[newest.type] || NOTIF_META.admin;
          setPushBanner({
            id: `un-${newest.id}`,
            title: newest.title,
            body: newest.body,
            color: meta.color,
            icon: meta.icon,
            meta: newest.fromName ? `From: ${newest.fromName}` : undefined,
          });
          playStaffAlertChime();
        }
      },
      () => {}
    );

    return () => {
      uBc();
      uUser();
    };
  }, [currentUser]);

  // Real-time open ticket count + instant alert banner for ALL online staff
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser || !canSeeModTab(role)) {
      setOpenSupportCount(0);
      setStaffAlert(null);
      return;
    }

    const uTickets = onSnapshot(
      query(collection(db, "supportTickets"), where("status", "==", "open")),
      (snap) => setOpenSupportCount(snap.size),
      () => {}
    );

    const uNotifs = onSnapshot(
      query(collection(db, "supportNotifications"), where("status", "==", "open")),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportNotification, "id">) }))
          .sort((a, b) => (b.at || 0) - (a.at || 0));

        if (firstNotifSnapshot.current) {
          firstNotifSnapshot.current = false;
          list.forEach((n) => seenNotifIds.current.add(n.id));
          if (list.length > 0 && Date.now() - (list[0].at || 0) < 5 * 60 * 1000) {
            setStaffAlert(list[0]);
          }
          return;
        }

        const newest = list.find((n) => !seenNotifIds.current.has(n.id));
        if (newest) {
          seenNotifIds.current.add(newest.id);
          setStaffAlert(newest);
          playStaffAlertChime();
        } else {
          setStaffAlert((prev) => (prev && !list.some((n) => n.id === prev.id) ? null : prev));
        }
      },
      () => {}
    );

    return () => {
      uTickets();
      uNotifs();
    };
  }, [currentUser, role]);

  async function handleLogout() {
    if (auth) await signOut(auth).catch(() => {});
    setCurrentUser(null);
    setRole("user");
    setTab("home");
    setSupportOpen(false);
    setStaffAlert(null);
    setPushBanner(null);
    firstNotifSnapshot.current = true;
    firstBroadcastSnap.current = true;
    firstUserNotifSnap.current = true;
    seenNotifIds.current.clear();
    seenPushIds.current.clear();
  }

  function updateUser(updated: UserAcc) {
    setCurrentUser(updated);
    setUsers((prev) => prev.map((u) => (u.email === updated.email ? updated : u)));
  }

  async function saveTradingNote() {
    if (!currentUser || !canManagePolls(role)) return;
    const clean = tradeDraft.trim();
    await setDoc(doc(db, "esport_tread", "guide_config"), cleanModPatch({ tradingSlot: clean }), { merge: true });
    setTradingNote(clean);
    setEditTrade(false);
    await writeActivityHistory(
      { email: currentUser.email, name: currentUser.name, role },
      "TRADING",
      "TEXT_EDIT",
      clean || "Cleared"
    );
  }

  if (!ready) {
    return (
      <div className="home-wrap">
        <div className="home-container" style={{ textAlign: "center", paddingTop: 60 }}>
          <p className="guide-title">Connecting ESPORT TREAD...</p>
        </div>
      </div>
    );
  }

  const isGuest = isGuestUser(currentUser);
  const effectiveUser = currentUser || GUEST_USER;
  const openAuth = (reason?: string) => {
    setAuthReason(reason || "Sign in or create an account to continue.");
    setAuthOpen(true);
  };
  const requireAuth = (reason?: string) => {
    if (!isGuest) return true;
    openAuth(reason);
    return false;
  };

  const isStaffUser = !isGuest && canSeeModTab(role);
  const navItems = isStaffUser ? [...BASE_NAV, { key: "mod" as TabKey, label: "MOD" }] : BASE_NAV;
  const alertStyle = PRIORITY_STYLE[staffAlert?.priority || "normal"];

  return (
    <AuthGateContext.Provider value={{ isGuest, openAuth, requireAuth }}>
    <div style={{ paddingBottom: 80 }}>
      <style>{`
        .section-heading, .nav-cards, .status-banner { display: none !important; }
        .bottom-nav { position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%); width: calc(100% - 24px); max-width: 480px; z-index: 100; display: flex; justify-content: space-around; align-items: center; gap: 4px; padding: 6px; border-radius: 999px; background: rgba(8, 16, 10, 0.95); border: 1px solid #39ff14; box-shadow: 0 0 18px rgba(57, 255, 20, 0.25); backdrop-filter: blur(8px); }
        .bottom-nav .nav-btn { position: relative; flex: 1; padding: 8px 4px; border: none; border-radius: 999px; background: transparent; color: #39ff14; font-weight: 700; font-size: 10.5px; letter-spacing: 0.35px; cursor: pointer; transition: 0.2s; white-space: nowrap; }
        .bottom-nav .nav-btn.active { background: #39ff14; color: #000; box-shadow: 0 0 12px rgba(57, 255, 20, 0.5); }
        .support-fab {
          position: fixed;
          right: 16px;
          bottom: 72px;
          z-index: 140;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 10px 16px;
          border-radius: 999px;
          border: 1px solid rgba(52, 211, 153, 0.65);
          background: linear-gradient(135deg, rgba(6, 78, 59, 0.95) 0%, rgba(14, 116, 144, 0.94) 55%, rgba(12, 25, 19, 0.96) 100%);
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.55), 0 0 22px rgba(16, 185, 129, 0.28);
          backdrop-filter: blur(10px);
          cursor: pointer;
          transition: transform 0.16s ease, box-shadow 0.16s ease;
        }
        .support-fab:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65), 0 0 26px rgba(56, 189, 248, 0.36);
        }
        .support-fab-label {
          font-size: 12.5px;
          font-weight: 900;
          letter-spacing: 0.08em;
          background: linear-gradient(90deg, #a7f3d0 0%, #bae6fd 55%, #fde68a 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
      `}</style>

      {/* Premium Top-of-Screen Push Overlay Banner (Broadcasts + Personal Alerts) */}
      {pushBanner && (
        <div
          style={{
            position: "fixed",
            top: staffAlert && isStaffUser ? 78 : 12,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(460px, calc(100% - 20px))",
            zIndex: 2100,
            padding: "11px 13px",
            borderRadius: 16,
            background: "linear-gradient(135deg, rgba(6, 20, 16, 0.98), rgba(8, 18, 30, 0.98))",
            border: `1.5px solid ${pushBanner.color}`,
            boxShadow: `0 16px 40px rgba(0,0,0,0.75), 0 0 24px ${pushBanner.color}40`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: pushBanner.color }}>
              {pushBanner.icon} {pushBanner.title}
            </div>
            <div style={{ fontSize: 11.5, color: "#f8fafc", marginTop: 2, lineHeight: 1.35 }}>
              {pushBanner.body}
            </div>
            {pushBanner.meta && (
              <div style={{ fontSize: 9.5, color: "#94a3b8", marginTop: 2, fontWeight: 700 }}>
                {pushBanner.meta}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPushBanner(null)}
            style={{
              width: 26,
              height: 26,
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.08)",
              color: "#fff",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Instant Live Support Notification Banner for Staff */}
      {isStaffUser && staffAlert && (
        <div
          style={{
            position: "fixed",
            top: 12,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(460px, calc(100% - 20px))",
            zIndex: 2050,
            padding: "10px 12px",
            borderRadius: 14,
            background: "linear-gradient(135deg, rgba(6, 26, 20, 0.98), rgba(10, 18, 30, 0.98))",
            border: `1.5px solid ${alertStyle.border}`,
            boxShadow: "0 14px 36px rgba(0,0,0,0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 6px", borderRadius: 999, background: alertStyle.bg, color: alertStyle.color, border: `1px solid ${alertStyle.border}` }}>
                {alertStyle.label}
              </span>
              <b style={{ fontSize: 12, color: "#f8fafc" }}>
                {staffAlert.userName} ({staffAlert.shortCode || "NEW"})
              </b>
            </div>
            <div style={{ fontSize: 10.5, color: "#cbd5e1", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {staffAlert.category} · {staffAlert.subject}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                setModFocusTab("support");
                setModFocusTicketId(staffAlert.ticketId);
                setTab("mod");
                setStaffAlert(null);
              }}
              style={{
                padding: "6px 11px",
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(135deg, #10b981, #06b6d4)",
                color: "#03110c",
                fontSize: 11,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => setStaffAlert(null)}
              style={{
                width: 26,
                height: 26,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(255,255,255,0.06)",
                color: "#cbd5e1",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {tab === "home" && <HomeView user={effectiveUser} onUpdateUser={updateUser} onLogout={handleLogout} />}
      {tab === "tournament" && <TourneyView user={effectiveUser} />}
      {tab === "trading" && (
        <TradingView
          user={effectiveUser}
          canEdit={!isGuest && canManagePolls(role)}
          tradingNote={tradingNote}
          editTrade={editTrade}
          tradeDraft={tradeDraft}
          onToggleEdit={() => {
            setTradeDraft(tradingNote);
            setEditTrade(!editTrade);
          }}
          onDraftChange={setTradeDraft}
          onSaveNote={saveTradingNote}
        />
      )}
      {tab === "update" && <ChatsView user={effectiveUser} />}
      {tab === "profile" && <ProfileView user={effectiveUser} onUpdateUser={updateUser} onLogout={handleLogout} />}
      {tab === "mod" && isStaffUser && currentUser && (
        <ModPanel
          user={currentUser}
          initialTab={modFocusTab}
          initialTicketId={modFocusTicketId}
          onClearInitialTicket={() => setModFocusTicketId("")}
        />
      )}

      {/* Sleek Floating Bottom SUPPORT 📁 Trigger */}
      {tab !== "mod" && !supportOpen && (
        <button
          type="button"
          className="support-fab"
          onClick={() => {
            if (!requireAuth("Sign in or create an account to contact Support.")) return;
            setSupportOpen(true);
          }}
          aria-label="Open Support"
        >
          <span className="support-fab-label">SUPPORT</span>
          <span style={{ fontSize: 14, lineHeight: 1 }} aria-hidden="true">📁</span>
        </button>
      )}

      {supportOpen && currentUser && (
        <SupportCenter user={currentUser} onClose={() => setSupportOpen(false)} />
      )}

      {authOpen && (
        <AuthView
          users={users}
          reason={authReason}
          onClose={() => setAuthOpen(false)}
          onRegister={(newUser) => {
            setUsers([newUser, ...users]);
            setCurrentUser(newUser);
            setAuthOpen(false);
          }}
          onLogin={(foundUser) => {
            setCurrentUser(foundUser);
            setAuthOpen(false);
          }}
        />
      )}

      <nav className="bottom-nav">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`nav-btn ${tab === item.key ? "active" : ""}`}
            onClick={() => setTab(item.key)}
          >
            {item.label}
            {item.key === "mod" && openSupportCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -4,
                  right: 2,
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
                  boxShadow: "0 0 8px rgba(239,68,68,0.65)",
                }}
              >
                {openSupportCount}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
    </AuthGateContext.Provider>
  );
}
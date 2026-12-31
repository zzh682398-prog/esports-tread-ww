import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, setDoc } from "firebase/firestore";
import { History, Users } from "lucide-react";
import { db } from "./firebase";
import {
  canEditContent,
  canSeeAllMembers,
  cleanModPatch,
  resolveStaffRole,
  writeActivityHistory,
  type StaffRole,
} from "./modService";
import ProfileView from "./ProfileView.tsx";
import MemberHistoryModal from "./MemberHistoryModal";
import { SocialLogo, type AppName } from "./SocialLogo";

export type UserAcc = { name: string; username: string; email: string; password: string };
type SectionKey = "tournament" | "trading" | "update" | "profile";
type Props = { user: UserAcc; onUpdateUser: (updated: UserAcc) => void; onLogout: () => void };

export default function HomeView({ user, onUpdateUser, onLogout }: Props) {
  const [selected, setSelected] = useState<SectionKey | null>(null);
  const [openProfile, setOpenProfile] = useState(false);
  const [role, setRole] = useState<StaffRole>("user");
  const [editing, setEditing] = useState(false);
  const [bannerTitle, setBannerTitle] = useState("");
  const [guideNote, setGuideNote] = useState("");
  const [tTitle, setTTitle] = useState("");
  const [tNote, setTNote] = useState("");
  const [members, setMembers] = useState<Array<Record<string, any> & { docId: string }>>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [historyMember, setHistoryMember] = useState<(Record<string, any> & { docId: string }) | null>(null);

  const showAllMembers = canSeeAllMembers(role);

  useEffect(() => {
    resolveStaffRole(user).then(setRole).catch(() => {});
    return onSnapshot(
      doc(db, "esport_tread", "guide_config"),
      (s) => {
        if (!s.exists()) return;
        const d = s.data() as Record<string, unknown>;
        setBannerTitle(String(d.homeBannerTitle || ""));
        setGuideNote(String(d.homeBannerSub || ""));
      },
      () => {}
    );
  }, [user.email, user.name]);

  // Load All Members list ONLY for Moderator & Owner
  useEffect(() => {
    if (!showAllMembers) {
      setMembers([]);
      return;
    }
    return onSnapshot(
      collection(db, "users"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ docId: d.id, ...d.data() }))
          .sort((a: any, b: any) =>
            String(a.name || a.username || a.docId).localeCompare(
              String(b.name || b.username || b.docId)
            )
          );
        setMembers(list);
      },
      () => {}
    );
  }, [showAllMembers]);

  if (openProfile) {
    return (
      <ProfileView
        user={user}
        onUpdateUser={onUpdateUser}
        onBack={() => setOpenProfile(false)}
        onLogout={onLogout}
      />
    );
  }

  const canEdit = canEditContent(role);
  const items: { key: SectionKey; title: string; desc: string }[] = [
    { key: "tournament", title: "TOURNAMENT", desc: "ম্যাচ, স্ক্রিম ও টুর্নামেন্টে জয়েন করার সেকশন।" },
    { key: "trading", title: "TRADING", desc: "ট্রেডিং ও পোল প্রেডিকশন সেকশন।" },
    { key: "update", title: "CHAT'S", desc: "ফ্রেন্ড রিকোয়েস্ট, মেসেজ, গ্রুপ চ্যাট ও কল।" },
    { key: "profile", title: "PROFILE", desc: `${user.name} (@${user.username}) এর প্রোফাইল ও বেল নোটিফিকেশন।` },
  ];

  const q = memberSearch.trim().toLowerCase();
  const visibleMembers = q
    ? members.filter((m) => {
        const g = Array.isArray(m.gameIds) ? m.gameIds.find((x: any) => x.active) || m.gameIds[0] : null;
        return [m.name, m.username, m.email, m.ign, m.uid, g?.ign, g?.uid].some((v) =>
          String(v || "").toLowerCase().includes(q)
        );
      })
    : members;

  async function saveHomeText() {
    const nt = tTitle.trim();
    const nn = tNote.trim();
    await setDoc(
      doc(db, "esport_tread", "guide_config"),
      cleanModPatch({ homeBannerTitle: nt, homeBannerSub: nn }),
      { merge: true }
    );
    setBannerTitle(nt);
    setGuideNote(nn);
    setEditing(false);
    await writeActivityHistory(
      { email: user.email, name: user.name, role },
      "HOME",
      "TEXT_EDIT",
      `${nt || "Banner"} | ${nn}`
    );
  }

  return (
    <div className="home-wrap">
      <div className="home-container">
        <div className="home-top">
          <div>
            <h1 className="home-welcome">
              {bannerTitle || (
                <>
                  WELCOME TO <span>ESPORTS TREAD</span>
                </>
              )}
            </h1>
            <p className="home-sub">
              প্লেয়ার: <strong>{user.name}</strong> (@{user.username})
            </p>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {canEdit && (
              <button
                type="button"
                className="logout-btn"
                onClick={() => {
                  setTTitle(bannerTitle);
                  setTNote(guideNote);
                  setEditing(!editing);
                }}
              >
                {editing ? "Cancel" : "Edit"}
              </button>
            )}
            <button type="button" className="logout-btn" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>

        {canEdit && editing && (
          <div className="guide-card" style={{ display: "grid", gap: 6, marginBottom: 10 }}>
            <input value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="Home Banner Title" />
            <textarea rows={2} value={tNote} onChange={(e) => setTNote(e.target.value)} placeholder="Home Notice / Guide Text" />
            <button type="button" className="button-submit" onClick={saveHomeText}>
              Save Home Text
            </button>
          </div>
        )}

        <div className="guide-card">
          <h2 className="guide-title">ওয়েবসাইট কীভাবে ব্যবহার করবেন</h2>
          <p className="guide-desc">
            {guideNote || "ESPORT TREAD প্ল্যাটফর্মে নিচে স্ক্রল করে পছন্দের সেকশন বেছে নিন:"}
          </p>
          <ul className="guide-list">
            <li>১. <strong>Tournament</strong>-এ ম্যাচ ও ইভেন্ট দেখুন।</li>
            <li>২. <strong>Trading</strong> ও <strong>CHAT'S</strong> সেকশনে পোল, মেসেজ, কল এবং গ্রুপ চ্যাট করুন।</li>
            <li>৩. <strong>Profile</strong> সেকশনে নিজের ছবি, FF UID, সোশ্যাল মিডিয়া এবং 🔔 নোটিফিকেশন চেক করুন।</li>
          </ul>
        </div>

        <h3 className="section-heading">নিচে স্ক্রল করে সেকশন বেছে নিন</h3>
        <div className="nav-cards">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`nav-card ${selected === item.key ? "active" : ""}`}
              onClick={() => {
                setSelected(item.key);
                if (item.key === "profile") setOpenProfile(true);
              }}
            >
              <div className="nav-card-title">{item.title}</div>
              <div className="nav-card-text">{item.desc}</div>
            </button>
          ))}
        </div>

        {selected && selected !== "profile" && (
          <div className="status-banner">
            নিচের নেভিগেশন বার থেকে <strong>{selected === "update" ? "CHAT'S" : selected.toUpperCase()}</strong> ট্যাবে যান।
          </div>
        )}

        {/* ALL MEMBERS DIRECTORY — Strictly VISIBLE ONLY TO MODERATOR & OWNER */}
        {showAllMembers && (
          <div
            style={{
              marginTop: 18,
              padding: 14,
              borderRadius: 18,
              background: "linear-gradient(155deg, rgba(10,22,16,0.96), rgba(6,11,16,0.96))",
              border: "1px solid rgba(57,255,20,0.38)",
              display: "grid",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Users size={18} color="#39ff14" />
                <div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: "#f8fafc" }}>
                    ALL MEMBERS ({members.length})
                  </div>
                  <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>
                    Only Mod & Owner · Click any profile to view full lifetime history
                  </div>
                </div>
              </div>
              <span
                style={{
                  padding: "3px 8px",
                  borderRadius: 999,
                  background: role === "owner" ? "rgba(250,204,21,0.16)" : "rgba(57,255,20,0.16)",
                  color: role === "owner" ? "#fde047" : "#39ff14",
                  fontSize: 10,
                  fontWeight: 900,
                }}
              >
                {role.toUpperCase()} VIEW
              </span>
            </div>

            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Filter members by name, IGN, UID or email..."
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "9px 12px",
                borderRadius: 10,
                border: "1px solid rgba(57,255,20,0.28)",
                background: "#060c09",
                color: "#fff",
                fontSize: 12,
              }}
            />

            <div style={{ display: "grid", gap: 8, maxHeight: 460, overflowY: "auto" }}>
              {visibleMembers.map((m, idx) => {
                const nm = String(m.name || m.username || m.docId);
                const pic = String(m.pic || m.avatar || m.logo || "");
                const gameIds = Array.isArray(m.gameIds) ? m.gameIds : [];
                const activeGame = gameIds.find((x: any) => x.active) || gameIds[0] || null;
                const ign = activeGame?.ign || m.ign || "Not set";
                const uid = activeGame?.uid || m.uid || "Not set";
                const socials: { id: number; app: AppName; link: string }[] = Array.isArray(m.socials)
                  ? m.socials
                  : [];

                return (
                  <button
                    key={m.docId}
                    type="button"
                    onClick={() => setHistoryMember(m)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: 10,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.035)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "#f8fafc",
                      cursor: "pointer",
                      display: "grid",
                      gap: 6,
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
                            style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", border: "1.5px solid #39ff14", flexShrink: 0 }}
                          />
                        ) : (
                          <span
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: "50%",
                              background: "linear-gradient(135deg,#10b981,#0ea5e9)",
                              color: "#03110c",
                              fontWeight: 900,
                              fontSize: 15,
                              display: "grid",
                              placeItems: "center",
                              flexShrink: 0,
                            }}
                          >
                            {nm[0]?.toUpperCase()}
                          </span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 900, color: "#f8fafc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {nm}{" "}
                            {m.username && (
                              <span style={{ fontSize: 10.5, color: "#39ff14", fontWeight: 700 }}>
                                @{String(m.username).replace(/^@/, "")}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 10.5, color: "#cbd5e1", fontWeight: 700 }}>
                            IGN: <b style={{ color: "#7dd3fc" }}>{ign}</b> • UID: <b style={{ color: "#fde047" }}>{uid}</b>
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          padding: "5px 9px",
                          borderRadius: 999,
                          background: "rgba(56,189,248,0.16)",
                          border: "1px solid rgba(56,189,248,0.45)",
                          color: "#7dd3fc",
                          fontSize: 10,
                          fontWeight: 900,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          flexShrink: 0,
                        }}
                      >
                        <History size={11} /> History
                      </span>
                    </div>

                    {socials.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5, paddingLeft: 28 }}>
                        {socials.map((s) => (
                          <span
                            key={s.id}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "2px 7px",
                              borderRadius: 999,
                              background: "rgba(255,255,255,0.06)",
                              color: "#7dd3fc",
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            <SocialLogo app={s.app} />
                            {s.app}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {historyMember && (
        <MemberHistoryModal member={historyMember} onClose={() => setHistoryMember(null)} />
      )}
    </div>
  );
}
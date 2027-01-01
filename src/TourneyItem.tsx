import { useEffect, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import {
  canHostTourney,
  canManageMatchLifecycle,
  canManagePayments,
  canManageTelegram,
  resolveStaffRole,
  writeActivityHistory,
  type StaffRole,
} from "./modService";
import {
  cancelWholeMatch,
  getPrizeSplitsEntries,
  refundOneSlot,
  reqCancelSlot,
  type Tourney,
} from "./TourneyOps";
import { syncTeamTourneySnapshot } from "./teamTourneyHistory";

import { TIERS, TIER_THEME, type Tier } from "./tierTheme";

type TieredTourney = Tourney & { tier?: Tier; tgLink?: string };
type Props = {
  t: TieredTourney;
  me: string;
  userName: string;
  userEmail?: string;
  onJoin: (t: Tourney) => void;
  onCopy: (lbl: string, v: string) => void;
  setMsg: (m: string) => void;
  onOpenPrize?: () => void;
  onOpenChat?: (t: TieredTourney) => void;
};

const TS = TIER_THEME;

const normTg = (v?: string) => {
  const r = (v || "").trim().replace(/\s+/g, "");
  if (!r || /^(javascript|data|vbscript):/i.test(r)) return "";
  if (/^tg:\/\/resolve\?domain=/i.test(r)) {
    const u = r.split("domain=")[1]?.split("&")[0]?.replace(/^@/, "");
    return u ? `https://t.me/${u}` : "";
  }
  const s = r
    .replace(/^@/, "")
    .replace(/^(https?:\/\/)?(www\.)?(telegram\.(me|dog)|t\.me)\//i, "");
  return s ? `https://t.me/${s.replace(/^\/+/, "")}` : "";
};

export default function TourneyItem({
  t,
  me,
  userName,
  userEmail = "",
  onJoin,
  onCopy,
  setMsg,
  onOpenPrize,
  onOpenChat,
}: Props) {
  const [role, setRole] = useState<StaffRole>("user");
  const [showSlots, setShowSlots] = useState(false);
  const [showPrizes, setShowPrizes] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [editMode, setEditMode] = useState<"none" | "room" | "match" | "tg">("none");
  const [rDraft, setRDraft] = useState({ roomId: t.roomId || "", roomPass: t.roomPass || "" });
  const [tgDraft, setTgDraft] = useState(t.tgLink || "");
  const [mDraft, setMDraft] = useState({
    title: t.title,
    mode: t.mode,
    fee: String(t.fee),
    prize: t.prize,
    maxSlots: String(t.maxSlots),
    time: t.time,
    tier: (t.tier || "C") as Tier,
  });

  useEffect(() => {
    resolveStaffRole({ email: userEmail, name: userName }).then(setRole);
  }, [userEmail, userName]);

  const st = t.status || "Open";
  const tier: Tier = t.tier || "C";
  const ts = TS[tier];
  const tg = normTg(t.tgLink);
  const mySlot = t.slots?.find((s) => s.leader.toLowerCase() === me);

  // Strict 4-Tier permissions:
  // Host: edit room/match/tg/chat on-off/status Open-Live. NO cancel/delete/complete/refund/prize!
  // Admin: + cancel/delete/complete match. NO refund/prize!
  // Mod & Owner: full access including payments/refund/prize.
  const canHost = t.host?.toLowerCase() === me || canHostTourney(role);
  const canLifecycle = canManageMatchLifecycle(role);
  const canPay = canManagePayments(role);
  const canEditTg = canManageTelegram(role);

  const used = t.slots?.length || 0;
  const full = used >= t.maxSlots;
  const pct = Math.min(100, Math.round((used / Math.max(1, t.maxSlots)) * 100));
  const actor = { email: userEmail, name: userName, role };

  const openEdit = (mode: "room" | "match" | "tg") => {
    setShowMenu(false);
    setEditMode(editMode === mode ? "none" : mode);
    if (mode === "room") setRDraft({ roomId: t.roomId || "", roomPass: t.roomPass || "" });
    if (mode === "tg") setTgDraft(t.tgLink || "");
    if (mode === "match")
      setMDraft({
        title: t.title,
        mode: t.mode,
        fee: String(t.fee),
        prize: t.prize,
        maxSlots: String(t.maxSlots),
        time: t.time,
        tier: (t.tier || "C") as Tier,
      });
  };

  const save = async (kind: "room" | "match" | "tg", clearTg = false) => {
    if (kind === "room") {
      await setDoc(doc(db, "tournaments", String(t.id)), rDraft, { merge: true });
      await syncTeamTourneySnapshot({ ...t, ...rDraft }).catch(() => {});
      await writeActivityHistory(actor, "TOURNEY", "ROOM_EDIT", `${t.title}: ${rDraft.roomId || "-"}`, {
        tourneyTitle: t.title,
      });
    }
    if (kind === "tg") {
      if (!canEditTg) return setMsg("শুধু Staff TG বদলাতে পারবেন");
      const next = clearTg ? "" : normTg(tgDraft);
      if (!clearTg && tgDraft.trim() && !next) return setMsg("Invalid Telegram link/username");
      await setDoc(doc(db, "tournaments", String(t.id)), { tgLink: next }, { merge: true });
      await writeActivityHistory(
        actor,
        "TOURNEY",
        "TG_LINK_EDIT",
        `${t.title}: ${t.tgLink || "none"} -> ${next || "none"}`,
        { tourneyTitle: t.title }
      );
    }
    if (kind === "match" && mDraft.title.trim()) {
      const p = {
        title: mDraft.title.trim(),
        mode: mDraft.mode.trim() || "Squad",
        fee: Math.max(0, Number(mDraft.fee) || 0),
        prize: mDraft.prize.trim() || "TBA",
        maxSlots: Math.max(2, Number(mDraft.maxSlots) || 12),
        time: mDraft.time.trim() || t.time,
        tier: mDraft.tier,
      };
      await setDoc(doc(db, "tournaments", String(t.id)), p, { merge: true });
      await syncTeamTourneySnapshot({ ...t, ...p }).catch(() => {});
      await writeActivityHistory(actor, "TOURNEY", "MATCH_EDIT", `${p.title} (Tier ${p.tier} • ৳${p.fee})`, {
        tourneyTitle: p.title,
      });
    }
    setEditMode("none");
    setMsg("Saved!");
  };

  const mBtn = {
    width: "100%",
    textAlign: "left" as const,
    padding: "7px 10px",
    borderRadius: 8,
    border: "none",
    background: "transparent",
    color: "#e2e8f0",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer" as const,
  };

  return (
    <div
      style={{
        position: "relative",
        display: "grid",
        gap: 8,
        padding: 13,
        borderRadius: 16,
        background: ts.cardBg,
        border: `1px solid ${ts.bd}`,
        boxShadow: `${ts.glow}, 0 8px 22px rgba(0,0,0,0.42)`,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <b style={{ fontSize: 15, color: "#f8fafc" }}>{t.title}</b>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: 999,
                background: st === "Live" ? "rgba(239,68,68,0.18)" : "rgba(57,255,20,0.14)",
                color: st === "Live" ? "#fca5a5" : "#4ade80",
              }}
            >
              ● {st}
            </span>
            {t.chatOpen === false && (
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  padding: "2px 6px",
                  borderRadius: 999,
                  background: "rgba(251,113,133,0.16)",
                  color: "#fda4af",
                }}
              >
                Chat OFF
              </span>
            )}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              fontSize: 11,
              color: "#94a3b8",
              marginTop: 2,
            }}
          >
            <span>
              {t.mode} • Host: {t.host} • {t.time}
            </span>
            {tg && (
              <a
                href={tg}
                target="_blank"
                rel="noreferrer"
                title="Telegram DM"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 22,
                  height: 20,
                  borderRadius: 999,
                  background: "rgba(41,182,246,0.2)",
                  border: "1px solid rgba(41,182,246,0.65)",
                  color: "#7dd3fc",
                  textDecoration: "none",
                  fontSize: 9.5,
                  fontWeight: 900,
                }}
              >
                TG
              </a>
            )}
          </div>
        </div>
        <span
          style={{
            flexShrink: 0,
            padding: "4px 11px",
            borderRadius: 999,
            background: ts.bg,
            border: `1.5px solid ${ts.accent}`,
            color: ts.fg,
            boxShadow: ts.glow,
            fontSize: 10.5,
            fontWeight: 900,
            letterSpacing: "0.05em",
          }}
        >
          ★ {ts.label}
        </span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 6 }}>
          <span
            style={{
              padding: "3px 8px",
              borderRadius: 8,
              background: "rgba(57,255,20,0.1)",
              border: "1px solid rgba(57,255,20,0.3)",
              color: "#4ade80",
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            Fee: {t.fee > 0 ? `৳${t.fee}` : "Free"}
          </span>
          <span
            style={{
              padding: "3px 8px",
              borderRadius: 8,
              background: "rgba(250,204,21,0.1)",
              border: "1px solid rgba(250,204,21,0.35)",
              color: "#fde047",
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            Prize: {t.prize}
          </span>
        </div>
        <div style={{ minWidth: 108, flex: "0 1 130px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#cbd5e1", marginBottom: 3 }}>
            <span>
              Slots: {used}/{t.maxSlots}
            </span>
            <span>{pct}%</span>
          </div>
          <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ width: `${pct}%`, height: "100%", background: "#39ff14" }} />
          </div>
        </div>
      </div>

      {(() => {
        const splits = getPrizeSplitsEntries(t.prizeDistribution);
        if (splits.length === 0) return null;
        const preview = showPrizes ? splits : splits.slice(0, 4);
        return (
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            {preview.map((s) => (
              <span
                key={s.rank}
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  padding: "2px 6px",
                  borderRadius: 6,
                  background: s.rank === 1 ? "rgba(250,204,21,0.16)" : "rgba(255,255,255,0.05)",
                  border: `1px solid ${s.rank === 1 ? "rgba(250,204,21,0.4)" : "rgba(255,255,255,0.1)"}`,
                  color: s.rank === 1 ? "#fde047" : "#e2e8f0",
                }}
              >
                #{s.rank} ৳{s.amount}
              </span>
            ))}
            {splits.length > 4 && (
              <button
                type="button"
                onClick={() => setShowPrizes((v) => !v)}
                style={{
                  background: "rgba(250,204,21,0.1)",
                  border: "1px solid rgba(250,204,21,0.28)",
                  color: "#fde047",
                  fontSize: 9,
                  fontWeight: 800,
                  padding: "2px 6px",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                {showPrizes ? "Less" : `+${splits.length - 4} more`}
              </button>
            )}
          </div>
        );
      })()}

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr 1fr", gap: 6, position: "relative" }}>
        <button
          type="button"
          disabled={Boolean(mySlot) || full || st !== "Open"}
          onClick={() => onJoin(t)}
          style={{
            padding: "7px 8px",
            borderRadius: 10,
            border: "none",
            background: mySlot
              ? "rgba(57,255,20,0.18)"
              : full || st !== "Open"
                ? "rgba(255,255,255,0.08)"
                : "linear-gradient(135deg,#39ff14,#16a34a)",
            color: mySlot ? "#86efac" : full || st !== "Open" ? "#94a3b8" : "#040906",
            fontWeight: 900,
            fontSize: 12,
          }}
        >
          {mySlot ? "Joined ✓" : full ? "Full" : "Join"}
        </button>
        <button
          type="button"
          onClick={() => onOpenChat?.(t)}
          style={{
            padding: "7px 8px",
            borderRadius: 10,
            border: "1px solid rgba(57,255,20,0.35)",
            background: "rgba(57,255,20,0.09)",
            color: "#86efac",
            fontWeight: 800,
            fontSize: 12,
          }}
        >
          Chat
        </button>
        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            style={{
              width: "100%",
              padding: "7px 8px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.16)",
              background: "rgba(18,28,22,0.95)",
              color: "#e2e8f0",
              fontWeight: 800,
              fontSize: 12,
            }}
          >
            Manage ▾
          </button>
          {showMenu && (
            <div
              style={{
                position: "absolute",
                right: 0,
                top: "calc(100% + 5px)",
                zIndex: 35,
                minWidth: 170,
                padding: 6,
                borderRadius: 12,
                background: "rgba(10,16,13,0.98)",
                border: "1px solid rgba(57,255,20,0.3)",
                display: "grid",
                gap: 2,
              }}
            >
              <button type="button" style={mBtn} onClick={() => { setShowSlots((v) => !v); setShowMenu(false); }}>
                Slots ({used})
              </button>
              {canHost && (
                <button type="button" style={mBtn} onClick={() => openEdit("room")}>
                  Edit Room
                </button>
              )}
              {canHost && (
                <button type="button" style={mBtn} onClick={() => openEdit("match")}>
                  Edit Match
                </button>
              )}
              {canHost && (
                <button
                  type="button"
                  style={{ ...mBtn, color: t.chatOpen === false ? "#4ade80" : "#fbbf24" }}
                  onClick={async () => {
                    const nextChat = t.chatOpen === false;
                    await setDoc(doc(db, "tournaments", String(t.id)), { chatOpen: nextChat }, { merge: true });
                    await writeActivityHistory(actor, "TOURNEY", "CHAT_TOGGLE", `${t.title}: ${nextChat ? "ON" : "OFF"}`, {
                      tourneyTitle: t.title,
                    });
                    setMsg(`Match chat ${nextChat ? "ON" : "OFF"} হয়েছে`);
                    setShowMenu(false);
                  }}
                >
                  Chat: {t.chatOpen === false ? "Turn ON" : "Turn OFF"}
                </button>
              )}
              {canEditTg && (
                <button type="button" style={{ ...mBtn, color: "#7dd3fc" }} onClick={() => openEdit("tg")}>
                  Edit/Add TG Link
                </button>
              )}
              {canHost && (
                <button
                  type="button"
                  style={mBtn}
                  onClick={async () => {
                    const next = st === "Live" ? "Open" : "Live";
                    await setDoc(doc(db, "tournaments", String(t.id)), { status: next }, { merge: true });
                    await syncTeamTourneySnapshot({ ...t, status: next }).catch(() => {});
                    await writeActivityHistory(actor, "TOURNEY", "STATUS_CHANGE", `${t.title} -> ${next}`, {
                      tourneyTitle: t.title,
                    });
                    setShowMenu(false);
                  }}
                >
                  {st === "Live" ? "Set Open" : "Set Live"}
                </button>
              )}
              {canLifecycle && (
                <button
                  type="button"
                  style={{ ...mBtn, color: "#f87171" }}
                  onClick={async () => {
                    await cancelWholeMatch(t, setMsg, actor);
                    setShowMenu(false);
                  }}
                >
                  Cancel Match
                </button>
              )}
              {onOpenPrize && (canLifecycle || canPay) && (
                <button
                  type="button"
                  style={{ ...mBtn, color: "#fde047" }}
                  onClick={() => {
                    onOpenPrize();
                    setShowMenu(false);
                  }}
                >
                  {canPay ? "Prize & Complete" : "Complete / Delete"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {(mySlot || canHost) && (t.roomId || t.roomPass) && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#e2e8f0" }}>
          <span>
            ID: <b>{t.roomId || "-"}</b> • Pass: <b>{t.roomPass || "-"}</b>
          </span>
          <div style={{ display: "flex", gap: 4 }}>
            {t.roomId && (
              <button type="button" className="logout-btn" onClick={() => onCopy("ID", t.roomId)}>
                Copy ID
              </button>
            )}
            {t.roomPass && (
              <button type="button" className="logout-btn" onClick={() => onCopy("Pass", t.roomPass)}>
                Copy Pass
              </button>
            )}
          </div>
        </div>
      )}

      {mySlot && !mySlot.cancelRequested && (
        <button type="button" className="logout-btn" onClick={() => reqCancelSlot(t, mySlot.slotNo, setMsg)}>
          Request Cancel
        </button>
      )}
      {canHost && editMode === "room" && (
        <div style={{ display: "flex", gap: 6 }}>
          <input value={rDraft.roomId} onChange={(e) => setRDraft({ ...rDraft, roomId: e.target.value })} placeholder="Room ID" />
          <input value={rDraft.roomPass} onChange={(e) => setRDraft({ ...rDraft, roomPass: e.target.value })} placeholder="Pass" />
          <button type="button" className="button-submit" onClick={() => save("room")}>
            Save
          </button>
        </div>
      )}
      {canEditTg && editMode === "tg" && (
        <div style={{ display: "flex", gap: 6 }}>
          <input value={tgDraft} onChange={(e) => setTgDraft(e.target.value)} placeholder="@user or t.me/..." />
          <button type="button" className="logout-btn" onClick={() => save("tg", true)}>
            Delete
          </button>
          <button type="button" className="button-submit" onClick={() => save("tg")}>
            Save
          </button>
        </div>
      )}
      {canHost && editMode === "match" && (
        <div style={{ display: "grid", gap: 7, padding: 9, borderRadius: 12, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)" }}>
          <input value={mDraft.title} onChange={(e) => setMDraft({ ...mDraft, title: e.target.value })} placeholder="Title" />
          <input value={mDraft.time} onChange={(e) => setMDraft({ ...mDraft, time: e.target.value })} placeholder="Time" />
          <div style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8" }}>TIER</span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
              {TIERS.map((x) => {
                const tv = TIER_THEME[x];
                const act = mDraft.tier === x;
                return (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setMDraft({ ...mDraft, tier: x })}
                    style={{
                      padding: "6px 4px",
                      borderRadius: 9,
                      border: `1.5px solid ${act ? tv.accent : "rgba(255,255,255,0.14)"}`,
                      background: act ? tv.bg : "rgba(255,255,255,0.04)",
                      color: act ? tv.fg : "#cbd5e1",
                      fontSize: 11,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    ★ {x}
                  </button>
                );
              })}
            </div>
          </div>
          <button type="button" className="button-submit" onClick={() => save("match")}>
            Save Match
          </button>
        </div>
      )}
      {showSlots &&
        (t.slots || []).map((s) => (
          <div key={s.slotNo} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <div>
              <b>
                #{s.slotNo} {s.teamName}
              </b>{" "}
              ({s.leader})
            </div>
            {canPay && (
              <button
                type="button"
                className="logout-btn"
                onClick={async () => {
                  await refundOneSlot(t, s.slotNo, setMsg, actor);
                }}
              >
                Refund
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
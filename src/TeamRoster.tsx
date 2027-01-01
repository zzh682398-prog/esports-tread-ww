import { useState } from "react";
import { Clock, Crown, Shield, UserMinus, UserPlus, X } from "lucide-react";
import { sendUserNotification } from "./notificationService";
import { ROLES, type Member, type PlayerRole, type Team } from "./teamTypes";

type Props = {
  team: Team;
  me: Member & { uid?: string; email?: string };
  isLeader: boolean;
  maxCap: number;
  onVisit: (m: Member) => void;
  onUpdate: (fn: (t: Team) => Team, note?: string) => void;
};

const norm = (v?: string) => String(v || "").trim().toLowerCase();
const samePerson = (a: any, b: any) => {
  if (!a || !b) return false;
  if (a.uid && b.uid && String(a.uid) === String(b.uid)) return true;
  if (a.email && b.email && norm(a.email) === norm(b.email)) return true;
  return Boolean(norm(a.name) && norm(a.name) === norm(b.name));
};

export function TeamRoster({ team, me, isLeader, maxCap, onVisit, onUpdate }: Props) {
  const [confirmLead, setConfirmLead] = useState<string | null>(null);
  const [confirmKick, setConfirmKick] = useState<string | null>(null);

  const invites = Array.isArray(team.invites) ? team.invites : [];
  const reqs = Array.isArray(team.reqs) ? team.reqs : [];

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {/* Pending Invites (Leader Only) */}
      {isLeader && (
        <div
          style={{
            display: "grid",
            gap: 7,
            padding: 11,
            borderRadius: 13,
            background: "rgba(250,204,21,0.05)",
            border: "1px solid rgba(250,204,21,0.24)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <b
              style={{
                fontSize: 11.5,
                color: "#fde047",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Clock size={12} /> Pending Invites ({invites.length})
            </b>
          </div>

          {invites.length === 0 ? (
            <div style={{ fontSize: 10.5, color: "#94a3b8" }}>
              কোনো পেন্ডিং ইনভাইট নেই।
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {invites.map((p) => (
                <span
                  key={p}
                  style={{
                    fontSize: 11,
                    color: "#fde047",
                    background: "rgba(28,25,23,0.95)",
                    border: "1px solid rgba(250,204,21,0.35)",
                    borderRadius: 999,
                    padding: "4px 9px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontWeight: 700,
                  }}
                >
                  <span>{p}</span>
                  <button
                    type="button"
                    title="Cancel invite"
                    onClick={() =>
                      onUpdate(
                        (t) => ({ ...t, invites: (t.invites || []).filter((x) => x !== p) }),
                        `"${p}"-এর ইনভাইট বাতিল করা হয়েছে`
                      )
                    }
                    style={{
                      background: "rgba(248,113,113,0.16)",
                      border: "none",
                      color: "#fca5a5",
                      cursor: "pointer",
                      padding: 2,
                      borderRadius: 999,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Join Requests (Leader Only) */}
      {isLeader && reqs.length > 0 && (
        <div
          style={{
            display: "grid",
            gap: 7,
            padding: 11,
            borderRadius: 13,
            background: "rgba(56,189,248,0.06)",
            border: "1px solid rgba(56,189,248,0.3)",
          }}
        >
          <b
            style={{
              color: "#7dd3fc",
              fontSize: 11.5,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <UserPlus size={12} /> Join Requests ({reqs.length})
          </b>
          {reqs.map((r) => (
            <div
              key={r.name}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "7px 9px",
                border: "1px solid rgba(56,189,248,0.22)",
                background: "rgba(4,10,8,0.7)",
                borderRadius: 10,
                gap: 8,
              }}
            >
              <div onClick={() => onVisit(r)} style={{ cursor: "pointer", minWidth: 0 }}>
                <div style={{ fontSize: 12, color: "#f8fafc", fontWeight: 800 }}>
                  {r.ign || r.name}
                </div>
                <div style={{ fontSize: 10, color: "#94a3b8" }}>
                  @{r.username || r.name} · {r.role}
                </div>
              </div>
              <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                <button
                  type="button"
                  className="button-submit"
                  style={{ padding: "5px 10px", fontSize: 10.5 }}
                  onClick={() => {
                    if (team.members.length >= maxCap) return;
                    onUpdate(
                      (t) => ({
                        ...t,
                        members: [...t.members, { ...r, isLeader: false }],
                        reqs: (t.reqs || []).filter((x) => x.name !== r.name),
                      }),
                      `${r.name} টিমে যুক্ত হয়েছেন`
                    );
                  }}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="logout-btn"
                  style={{ padding: "5px 10px", fontSize: 10.5 }}
                  onClick={() =>
                    onUpdate(
                      (t) => ({ ...t, reqs: (t.reqs || []).filter((x) => x.name !== r.name) }),
                      "রিকোয়েস্ট বাতিল করা হয়েছে"
                    )
                  }
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Roster, Roles, Kick & Leadership Transfer */}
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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <b
            style={{
              fontSize: 11.5,
              color: "#39ff14",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Shield size={12} /> Roster ({team.members.length}/{maxCap})
          </b>
          {isLeader && (
            <span style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 700 }}>
              Role · Lead · Kick
            </span>
          )}
        </div>

        {team.members.map((m) => {
          const isThisMe = samePerson(m, me);
          const isThisLeader = Boolean(m.isLeader || norm(m.name) === norm(team.leader));
          return (
            <div
              key={m.name}
              style={{
                display: "grid",
                gap: 7,
                padding: "9px 10px",
                borderRadius: 11,
                background: isThisLeader ? "rgba(250,204,21,0.07)" : "rgba(4,10,8,0.68)",
                border: `1px solid ${
                  isThisLeader ? "rgba(250,204,21,0.36)" : "rgba(255,255,255,0.1)"
                }`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div
                  onClick={() => onVisit(m)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    cursor: "pointer",
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      background: isThisLeader
                        ? "linear-gradient(135deg, #facc15, #f59e0b)"
                        : "linear-gradient(135deg, #10b981, #0ea5e9)",
                      color: "#041108",
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 900,
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    {(m.ign || m.name || "P").slice(0, 1).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: "#f8fafc",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        flexWrap: "wrap",
                      }}
                    >
                      <span>{m.ign || m.name}</span>
                      {isThisLeader && (
                        <span
                          style={{
                            fontSize: 9,
                            color: "#fde047",
                            background: "rgba(250,204,21,0.16)",
                            padding: "1px 6px",
                            borderRadius: 999,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 2,
                          }}
                        >
                          <Crown size={9} /> Leader
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 10, color: "#94a3b8" }}>
                      @{m.username || m.name} · UID: {m.uid || "—"}
                    </div>
                  </div>
                </div>

                {isLeader ? (
                  <label
                    style={{
                      display: "grid",
                      gap: 2,
                      flexShrink: 0,
                      fontSize: 8.5,
                      color: "#94a3b8",
                      fontWeight: 700,
                      textAlign: "right",
                    }}
                  >
                    ROLE
                    <select
                      aria-label={`Role for ${m.name}`}
                      value={m.role}
                      onChange={(e) =>
                        onUpdate(
                          (t) => ({
                            ...t,
                            members: t.members.map((x) =>
                              x.name === m.name
                                ? { ...x, role: e.target.value as PlayerRole }
                                : x
                            ),
                          }),
                          `${m.name}-এর রোল ${e.target.value} করা হয়েছে`
                        )
                      }
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#39ff14",
                        background: "#07120c",
                        border: "1px solid rgba(57,255,20,0.45)",
                        borderRadius: 8,
                        padding: "4px 7px",
                        cursor: "pointer",
                      }}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r} style={{ background: "#07120c", color: "#fff" }}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: "#39ff14",
                      background: "rgba(57,255,20,0.09)",
                      border: "1px solid rgba(57,255,20,0.28)",
                      padding: "3px 8px",
                      borderRadius: 8,
                      flexShrink: 0,
                    }}
                  >
                    <Shield size={10} /> {m.role}
                  </span>
                )}
              </div>

              {isLeader && !isThisMe && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {confirmLead === m.name ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          onUpdate(
                            (t) =>
                              ({
                                ...t,
                                leader: m.name,
                                leaderUid: (m as any).uid || "",
                                members: t.members.map((x) => ({
                                  ...x,
                                  isLeader: x.name === m.name,
                                })),
                              }) as Team,
                            `লিডারশিপ ${m.name}-কে ট্রান্সফার করা হয়েছে 👑`
                          );
                          await sendUserNotification({
                            toKey: norm((m as any).email || m.username || m.name),
                            toName: m.name,
                            type: "admin",
                            title: `👑 You are now Leader: ${team.name}`,
                            body: `${me.name} আপনাকে "${team.name}" টিমের নতুন Leader বানিয়েছেন।`,
                            fromName: me.name,
                            fromRole: "leader",
                            meta: { teamId: team.id },
                          });
                          setConfirmLead(null);
                        }}
                        style={{
                          flex: 1,
                          padding: "6px 8px",
                          borderRadius: 8,
                          border: "none",
                          background: "#facc15",
                          color: "#050a08",
                          fontSize: 10.5,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        Confirm Transfer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLead(null)}
                        className="logout-btn"
                        style={{ padding: "5px 9px", fontSize: 10.5 }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmLead(m.name);
                        setConfirmKick(null);
                      }}
                      style={{
                        flex: 1,
                        padding: "6px 8px",
                        borderRadius: 8,
                        border: "1px solid rgba(250,204,21,0.45)",
                        background: "rgba(250,204,21,0.1)",
                        color: "#fde047",
                        fontSize: 10.5,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 4,
                        cursor: "pointer",
                      }}
                    >
                      <Crown size={11} /> Transfer Lead
                    </button>
                  )}

                  {confirmKick === m.name ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdate(
                            (t) => ({
                              ...t,
                              members: t.members.filter((x) => x.name !== m.name),
                            }),
                            `${m.name}-কে টিম থেকে রিমুভ করা হয়েছে`
                          );
                          setConfirmKick(null);
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 8,
                          border: "none",
                          background: "#ef4444",
                          color: "#fff",
                          fontSize: 10.5,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        Yes, Kick
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmKick(null)}
                        className="logout-btn"
                        style={{ padding: "5px 9px", fontSize: 10.5 }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmKick(m.name);
                        setConfirmLead(null);
                      }}
                      style={{
                        padding: "6px 11px",
                        borderRadius: 8,
                        border: "1px solid rgba(248,113,113,0.45)",
                        background: "rgba(248,113,113,0.12)",
                        color: "#fca5a5",
                        fontSize: 10.5,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        cursor: "pointer",
                      }}
                    >
                      <UserMinus size={11} /> Kick
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
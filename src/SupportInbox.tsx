import { useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type { UserAcc } from "./HomeView";
import { OWNER_EMAIL, resolveStaffRole, writeActivityHistory, type StaffRole } from "./modService";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import {
  formatShortCode,
  formatSupportTime,
  PRIORITY_STYLE,
  type SupportTicket,
} from "./supportTypes";

type FilterKey = "all" | "open" | "mine" | "claimed" | "resolved";
const norm = (s?: string) => String(s || "").trim().toLowerCase();

export default function SupportInbox({
  user,
  role: propRole,
  initialTicketId,
  onClearInitialTicket,
}: {
  user: UserAcc;
  role?: StaffRole;
  initialTicketId?: string;
  onClearInitialTicket?: () => void;
}) {
  const [role, setRole] = useState<StaffRole>(propRole || "user");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [ownerReplyMode, setOwnerReplyMode] = useState(false);
  const handledInitialRef = useRef("");

  const myEmail = norm(user.email);
  const isOwner = role === "owner" || myEmail === norm(OWNER_EMAIL);
  const actor = { email: user.email, name: user.name, role };

  useEffect(() => {
    if (propRole) {
      setRole(propRole);
      return;
    }
    resolveStaffRole(user).then(setRole).catch(() => {});
  }, [propRole, user]);

  useEffect(() => {
    return onSnapshot(
      collection(db, "supportTickets"),
      (snap) => {
        const list = snap.docs
          .map((item) => ({ id: item.id, ...(item.data() as Omit<SupportTicket, "id">) }))
          .sort((a, b) => (b.at || 0) - (a.at || 0));
        setTickets(list);
      },
      () => setNotice("Support inbox unavailable")
    );
  }, []);

  useEffect(() => {
    if (!initialTicketId) {
      handledInitialRef.current = "";
      return;
    }
    if (handledInitialRef.current === initialTicketId || tickets.length === 0) return;
    const found = tickets.find((t) => t.id === initialTicketId);
    if (found) {
      handledInitialRef.current = initialTicketId;
      const canOpen =
        isOwner ||
        found.status === "open" ||
        norm(found.assignedTo) === myEmail;
      if (canOpen) {
        setSelectedId(found.id);
        setOwnerReplyMode(false);
      } else {
        setNotice(`এই টিকিটটি ${found.assignedName || "অন্য একজন অ্যাডমিন"}-এর কাছে লক করা আছে।`);
      }
      onClearInitialTicket?.();
    }
  }, [initialTicketId, tickets, isOwner, myEmail, onClearInitialTicket]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const selected = useMemo(
    () => tickets.find((t) => t.id === selectedId) || null,
    [tickets, selectedId]
  );

  const stats = useMemo(() => {
    const openCount = tickets.filter((t) => t.status === "open").length;
    const mineCount = tickets.filter((t) => t.status === "claimed" && norm(t.assignedTo) === myEmail).length;
    const claimedCount = tickets.filter((t) => t.status === "claimed").length;
    const resolvedCount = tickets.filter((t) => t.status === "resolved" || t.status === "closed").length;
    return { openCount, mineCount, claimedCount, resolvedCount };
  }, [tickets, myEmail]);

  const visibleTickets = useMemo(() => {
    const qLow = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filter === "open" && t.status !== "open") return false;
      if (filter === "mine" && !(t.status === "claimed" && norm(t.assignedTo) === myEmail)) return false;
      if (filter === "claimed" && t.status !== "claimed") return false;
      if (filter === "resolved" && !(t.status === "resolved" || t.status === "closed")) return false;
      if (!qLow) return true;
      return (
        String(t.userName || "").toLowerCase().includes(qLow) ||
        String(t.userEmail || "").toLowerCase().includes(qLow) ||
        String(t.subject || "").toLowerCase().includes(qLow) ||
        String(t.shortCode || "").toLowerCase().includes(qLow) ||
        String(t.assignedName || "").toLowerCase().includes(qLow)
      );
    });
  }, [tickets, filter, search, myEmail]);

  const acceptTicket = async (ticket: SupportTicket) => {
    if (busyId) return;
    setBusyId(ticket.id);
    try {
      const accepted = await runTransaction(db, async (tx) => {
        const ref = doc(db, "supportTickets", ticket.id);
        const snap = await tx.get(ref);
        const data = snap.data() as SupportTicket | undefined;
        if (!data || data.status !== "open" || data.assignedTo) return false;
        tx.update(ref, {
          status: "claimed",
          assignedTo: myEmail,
          assignedName: user.name,
          assignedRole: role,
          acceptedAt: Date.now(),
          updatedAt: Date.now(),
          unreadForStaff: false,
        });
        return true;
      });

      if (!accepted) {
        setNotice("এই রিকোয়েস্ট ইতিমধ্যে অন্য একজন অ্যাডমিন/মড অ্যাকসেপ্ট করেছেন।");
        return;
      }

      // Mark notifications for this ticket as claimed so alerts clear for all staff
      const nSnap = await getDocs(
        query(collection(db, "supportNotifications"), where("ticketId", "==", ticket.id))
      ).catch(() => null);
      if (nSnap) {
        await Promise.all(
          nSnap.docs.map((d) =>
            updateDoc(d.ref, { status: "claimed", claimedBy: myEmail, claimedByName: user.name }).catch(() => {})
          )
        );
      }

      await addDoc(collection(db, "supportChats", ticket.id, "messages"), {
        sender: "SYSTEM",
        senderKey: "system",
        role: "system",
        text: `${user.name} [${role.toUpperCase()}] accepted this request. This chat is now locked exclusively to ${user.name} (Owner can monitor).`,
        mediaKind: "none",
        at: Date.now(),
        seenBy: ["system"],
        seenDetails: {},
        reactions: {},
      }).catch(() => {});

      await writeActivityHistory(
        actor,
        "STAFF",
        "SUPPORT_CLAIM",
        `${ticket.shortCode || formatShortCode(ticket.id)} · Claimed ${ticket.userName}`
      ).catch(() => {});

      setSelectedId(ticket.id);
      setOwnerReplyMode(false);
      setNotice("সাপোর্ট রিকোয়েস্ট অ্যাকসেপ্ট হয়েছে — এখন শুধু আপনিই এতে মেসেজ করতে পারবেন।");
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      setNotice(`সাপোর্ট রিকোয়েস্ট আপডেট করা যায়নি (${e?.code || e?.message || "error"})।`);
    } finally {
      setBusyId("");
    }
  };

  const resolveTicket = async (ticket: SupportTicket) => {
    const canAct = isOwner || norm(ticket.assignedTo) === myEmail;
    if (!canAct) return;
    try {
      await updateDoc(doc(db, "supportTickets", ticket.id), {
        status: "resolved",
        resolvedAt: Date.now(),
        resolvedBy: user.name,
        updatedAt: Date.now(),
      });
      await addDoc(collection(db, "supportChats", ticket.id, "messages"), {
        sender: "SYSTEM",
        senderKey: "system",
        role: "system",
        text: `Ticket resolved by ${user.name} [${role.toUpperCase()}].`,
        mediaKind: "none",
        at: Date.now(),
        seenBy: ["system"],
        seenDetails: {},
        reactions: {},
      }).catch(() => {});
      await writeActivityHistory(
        actor,
        "STAFF",
        "SUPPORT_RESOLVE",
        `${ticket.shortCode || formatShortCode(ticket.id)} · ${ticket.userName}`
      ).catch(() => {});
      setNotice("টিকিট Resolved হয়েছে।");
    } catch {
      setNotice("টিকিট Resolved করা যায়নি।");
    }
  };

  const releaseTicket = async (ticket: SupportTicket) => {
    const canAct = isOwner || norm(ticket.assignedTo) === myEmail;
    if (!canAct) return;
    try {
      await updateDoc(doc(db, "supportTickets", ticket.id), {
        status: "open",
        assignedTo: "",
        assignedName: "",
        assignedRole: "",
        updatedAt: Date.now(),
      });
      await addDoc(collection(db, "supportChats", ticket.id, "messages"), {
        sender: "SYSTEM",
        senderKey: "system",
        role: "system",
        text: `Ticket was released back to Open queue by ${user.name}. Any available admin/mod can accept it.`,
        mediaKind: "none",
        at: Date.now(),
        seenBy: ["system"],
        seenDetails: {},
        reactions: {},
      }).catch(() => {});
      await writeActivityHistory(
        actor,
        "STAFF",
        "SUPPORT_RELEASE",
        `${ticket.shortCode || formatShortCode(ticket.id)} · Released`
      ).catch(() => {});
      setNotice("টিকিট আবার Open queue-তে পাঠানো হয়েছে।");
      if (!isOwner) setSelectedId("");
    } catch {
      setNotice("রিলিজ করা যায়নি।");
    }
  };

  const isSelectedClaimedByMe = selected ? norm(selected.assignedTo) === myEmail : false;
  const isSelectedClosed = selected ? selected.status === "resolved" || selected.status === "closed" : false;
  const canSendInSelected = selected
    ? !isSelectedClosed &&
      ((selected.status === "claimed" && isSelectedClaimedByMe) || (isOwner && ownerReplyMode))
    : false;
  const canJoinCallInSelected = selected
    ? !isSelectedClosed && (isSelectedClaimedByMe || isOwner)
    : false;

  return (
    <div className="guide-card" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 900, fontSize: 14, background: "linear-gradient(90deg,#6ee7b7,#38bdf8,#fde047)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          SUPPORT DESK 📁
        </div>
        <span style={{ fontSize: 10, fontWeight: 900, padding: "3px 8px", borderRadius: 999, background: stats.openCount ? "rgba(239,68,68,0.2)" : "rgba(16,185,129,0.14)", color: stats.openCount ? "#fca5a5" : "#6ee7b7", border: `1px solid ${stats.openCount ? "rgba(239,68,68,0.45)" : "rgba(52,211,153,0.3)"}` }}>
          {stats.openCount} Waiting
        </span>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        {([
          ["all", `All (${tickets.length})`],
          ["open", `Open (${stats.openCount})`],
          ["mine", `Mine (${stats.mineCount})`],
          ["claimed", `Claimed (${stats.claimedCount})`],
          ["resolved", `Resolved (${stats.resolvedCount})`],
        ] as [FilterKey, string][]).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            style={{
              padding: "4px 9px",
              borderRadius: 999,
              border: `1px solid ${filter === k ? "rgba(52,211,153,0.55)" : "rgba(255,255,255,0.12)"}`,
              background: filter === k ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.04)",
              color: filter === k ? "#6ee7b7" : "#cbd5e1",
              fontSize: 10,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search player, #code, subject, or admin..."
        style={{ padding: "8px 11px", fontSize: 11.5, borderRadius: 10 }}
      />

      {notice && (
        <div style={{ color: "#6ee7b7", fontSize: 11, fontWeight: 700, padding: "6px 10px", borderRadius: 10, background: "rgba(16,185,129,0.12)", border: "1px solid rgba(52,211,153,0.3)" }}>
          {notice}
        </div>
      )}

      {/* Ticket List */}
      <div style={{ display: "grid", gap: 7, maxHeight: 340, overflowY: "auto" }}>
        {visibleTickets.length === 0 ? (
          <div style={{ color: "#94a3b8", fontSize: 11.5, textAlign: "center", padding: 14 }}>
            No support requests found
          </div>
        ) : (
          visibleTickets.map((ticket) => {
            const pStyle = PRIORITY_STYLE[ticket.priority || "normal"];
            const claimedByMe = ticket.status === "claimed" && norm(ticket.assignedTo) === myEmail;
            const lockedToOther = ticket.status !== "open" && Boolean(ticket.assignedTo) && norm(ticket.assignedTo) !== myEmail;
            const canOpenThis = isOwner || claimedByMe;

            return (
              <div
                key={ticket.id}
                style={{
                  display: "grid",
                  gap: 6,
                  padding: "9px 11px",
                  borderRadius: 12,
                  background: claimedByMe
                    ? "rgba(16,185,129,0.1)"
                    : ticket.status === "open"
                      ? "rgba(245,158,11,0.08)"
                      : "rgba(255,255,255,0.04)",
                  border: `1px solid ${
                    claimedByMe
                      ? "rgba(52,211,153,0.38)"
                      : ticket.status === "open"
                        ? "rgba(245,158,11,0.32)"
                        : "rgba(255,255,255,0.09)"
                  }`,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                      <b style={{ fontSize: 12, color: "#f8fafc" }}>{ticket.userName || "Player"}</b>
                      <span style={{ fontSize: 9, color: "#94a3b8" }}>{ticket.shortCode || formatShortCode(ticket.id)}</span>
                      <span style={{ fontSize: 8.5, fontWeight: 900, padding: "1px 5px", borderRadius: 999, background: pStyle.bg, color: pStyle.color, border: `1px solid ${pStyle.border}` }}>
                        {pStyle.label}
                      </span>
                    </div>
                    <div style={{ color: "#cbd5e1", fontSize: 10.5, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {ticket.subject || "Support request"}
                    </div>
                    <div style={{ color: "#94a3b8", fontSize: 9.5, marginTop: 2 }}>
                      {ticket.category || "General"} · {ticket.status.toUpperCase()}
                      {ticket.assignedName ? ` · Claimed by ${ticket.assignedName}` : ""}
                      {ticket.at ? ` · ${formatSupportTime(ticket.at)}` : ""}
                      {ticket.rating ? ` · ★${ticket.rating}` : ""}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 5, flexShrink: 0, alignItems: "center" }}>
                    {ticket.status === "open" ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === ticket.id}
                          className="button-submit"
                          onClick={() => acceptTicket(ticket)}
                          style={{ padding: "6px 10px", fontSize: 10 }}
                        >
                          {busyId === ticket.id ? "..." : "Accept"}
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            className="logout-btn"
                            onClick={() => {
                              setSelectedId(ticket.id);
                              setOwnerReplyMode(false);
                            }}
                            style={{ padding: "6px 8px", fontSize: 10 }}
                          >
                            View
                          </button>
                        )}
                      </>
                    ) : canOpenThis ? (
                      <button
                        type="button"
                        className="logout-btn"
                        onClick={() => {
                          setSelectedId(ticket.id);
                          setOwnerReplyMode(false);
                        }}
                        style={{
                          padding: "6px 10px",
                          fontSize: 10,
                          borderColor: claimedByMe ? "rgba(52,211,153,0.5)" : "rgba(253,224,71,0.45)",
                          color: claimedByMe ? "#6ee7b7" : "#fde047",
                        }}
                      >
                        {claimedByMe ? "Open" : "Inspect"}
                      </button>
                    ) : lockedToOther ? (
                      <span
                        style={{
                          padding: "4px 8px",
                          borderRadius: 999,
                          background: "rgba(148,163,184,0.12)",
                          border: "1px solid rgba(148,163,184,0.28)",
                          color: "#cbd5e1",
                          fontSize: 9.5,
                          fontWeight: 800,
                        }}
                      >
                        🔒 {ticket.assignedName || "Locked"}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Full-Screen Live Ticket View */}
      {selected && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1650,
            display: "grid",
            gridTemplateRows: "auto auto auto 1fr",
            gap: 8,
            padding: 12,
            background: "radial-gradient(circle at top right, rgba(16,185,129,0.18), transparent 44%), #050a07",
            color: "#f8fafc",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <b style={{ color: "#6ee7b7", fontSize: 14 }}>{selected.userName || "Player"}</b>
                <span style={{ fontSize: 10, color: "#94a3b8" }}>{selected.shortCode || formatShortCode(selected.id)}</span>
                {isOwner && !isSelectedClaimedByMe && (
                  <span style={{ fontSize: 9, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: "rgba(253,224,71,0.16)", color: "#fde047", border: "1px solid rgba(253,224,71,0.4)" }}>
                    OWNER AUDIT
                  </span>
                )}
              </div>
              <div style={{ color: "#94a3b8", fontSize: 10 }}>
                {selected.userEmail} · {selected.category} · {selected.status.toUpperCase()}
                {selected.assignedName ? ` · Assigned: ${selected.assignedName}` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedId("");
                setOwnerReplyMode(false);
              }}
              style={{ width: 34, height: 34, borderRadius: 999, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.06)", color: "#fff", fontSize: 16, cursor: "pointer", flexShrink: 0 }}
            >
              ✕
            </button>
          </div>

          {/* Action Bar */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {selected.status === "open" && (
              <button
                type="button"
                className="button-submit"
                onClick={() => acceptTicket(selected)}
                style={{ padding: "5px 10px", fontSize: 10 }}
              >
                Accept & Claim
              </button>
            )}
            {isOwner && !isSelectedClaimedByMe && !isSelectedClosed && (
              <button
                type="button"
                className="logout-btn"
                onClick={() => setOwnerReplyMode((v) => !v)}
                style={{ padding: "5px 10px", fontSize: 10, color: ownerReplyMode ? "#6ee7b7" : "#fde047", borderColor: "rgba(253,224,71,0.45)" }}
              >
                {ownerReplyMode ? "Switch to Monitor Mode" : "Reply as Owner"}
              </button>
            )}
            {!isSelectedClosed && (isSelectedClaimedByMe || isOwner) && selected.status === "claimed" && (
              <>
                <button
                  type="button"
                  className="logout-btn"
                  onClick={() => resolveTicket(selected)}
                  style={{ padding: "5px 10px", fontSize: 10, color: "#6ee7b7", borderColor: "rgba(52,211,153,0.4)" }}
                >
                  Mark Resolved
                </button>
                <button
                  type="button"
                  className="logout-btn"
                  onClick={() => releaseTicket(selected)}
                  style={{ padding: "5px 10px", fontSize: 10, color: "#fcd34d", borderColor: "rgba(245,158,11,0.4)" }}
                >
                  Release Lock
                </button>
              </>
            )}
            {selected.rating && (
              <span style={{ fontSize: 10.5, color: "#fde047", fontWeight: 800 }}>
                Rating: {"★".repeat(selected.rating)} {selected.feedback ? `— "${selected.feedback}"` : ""}
              </span>
            )}
          </div>

          {canJoinCallInSelected ? (
            <CallBar
              scope={`support-${selected.id}`}
              peerId={myEmail}
              name={user.name}
              role={isOwner ? "owner" : role}
              compact
            />
          ) : (
            <div style={{ fontSize: 10.5, color: "#94a3b8" }}>Voice call closed for this ticket.</div>
          )}

          <div style={{ minHeight: 0, overflow: "hidden" }}>
            <RealtimeChatBox
              basePath={`supportChats/${selected.id}`}
              meKey={myEmail}
              meName={user.name}
              avatar={user.name.slice(0, 1).toUpperCase()}
              role={isOwner ? "owner" : role}
              isOwnerViewer={isOwner}
              canSend={canSendInSelected}
              isStaff={isOwner || isSelectedClaimedByMe}
              fullPage
              quickReplies={["Checking now", "Please send screenshot", "Solved!", "Wait 2 min"]}
              readOnlyNote={
                isSelectedClosed
                  ? "This ticket is resolved/closed."
                  : isOwner && !isSelectedClaimedByMe && !ownerReplyMode
                    ? `Owner Monitor Mode · Locked to ${selected.assignedName || "Unassigned"}. Click "Reply as Owner" above to message.`
                    : undefined
              }
              onAfterDelete={(m) => {
                writeActivityHistory(
                  actor,
                  "STAFF",
                  "SUPPORT_MSG_DELETE",
                  `${selected.shortCode || formatShortCode(selected.id)} · Deleted msg by ${m.sender}`
                ).catch(() => {});
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

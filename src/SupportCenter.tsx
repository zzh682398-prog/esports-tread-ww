import { useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type { UserAcc } from "./HomeView";
import { writeActivityHistory } from "./modService";
import CallBar from "./CallBar";
import RealtimeChatBox from "./RealtimeChatBox";
import {
  detectCategoryAndPriority,
  formatShortCode,
  PRIORITY_STYLE,
  QUICK_TOPICS,
  SUPPORT_RULES,
  type SupportTicket,
  type TicketCategory,
  type TicketPriority,
} from "./supportTypes";

type AIMessage = {
  id: string;
  from: "ai" | "user";
  text: string;
  showAdminLink?: boolean;
  adminLinkLabel?: string;
  category?: TicketCategory;
  priority?: TicketPriority;
  isError?: boolean;
};

const norm = (s?: string) => String(s || "").trim().toLowerCase();

export default function SupportCenter({
  user,
  onClose,
}: {
  user: UserAcc;
  onClose: () => void;
}) {
  const userKey = norm(user.email);
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: "welcome",
      from: "ai",
      text: "স্বাগতম! ESPORTS TREAD সম্পর্কিত যেকোনো প্রশ্ন লিখুন — Tournament, Room ID/Pass, Coin & Redeem, Team, Trading, Login, Call অথবা Admin contact সম্পর্কে আমি সাথে সাথে সাহায্য করব।",
      showAdminLink: false,
    },
  ]);
  const [text, setText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [ticketId, setTicketId] = useState("");
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [existingOpen, setExistingOpen] = useState<SupportTicket | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [notice, setNotice] = useState("");
  const [ratingVal, setRatingVal] = useState(5);
  const [feedback, setFeedback] = useState("");
  const [ratingSaved, setRatingSaved] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userKey) return;
    const q = query(collection(db, "supportTickets"), where("userKey", "==", userKey));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, "id">) }))
          .sort((a, b) => (b.at || 0) - (a.at || 0));
        const live = list.find((t) => t.status === "open" || t.status === "claimed") || null;
        setExistingOpen(live);
      },
      () => {}
    );
  }, [userKey]);

  useEffect(() => {
    if (!ticketId) {
      setActiveTicket(null);
      return;
    }
    return onSnapshot(
      doc(db, "supportTickets", ticketId),
      (snap) => {
        if (!snap.exists()) return;
        const data = { id: snap.id, ...(snap.data() as Omit<SupportTicket, "id">) };
        setActiveTicket(data);
        if (data.rating) setRatingSaved(true);
      },
      () => {}
    );
  }, [ticketId]);

  useEffect(() => {
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  }, [messages, aiBusy]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const sendToAI = async (customText?: string) => {
    const clean = (customText ?? text).trim();
    if (!clean || aiBusy) return;
    const userMsg: AIMessage = { id: `u_${Date.now()}`, from: "user", text: clean };
    const nextHistory = [...messages.slice(-7), userMsg].map((m) => ({
      from: m.from,
      text: m.text,
    }));
    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setText("");
    setAiBusy(true);

    const detected = detectCategoryAndPriority(clean);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const resp = await fetch("/api/support-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: clean,
          history: nextHistory,
          userName: user.name,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            from: "ai",
            isError: true,
            text: data?.error || "এই মুহূর্তে AI রেসপন্স পাওয়া যায়নি। নিচের লিংকে ক্লিক করে সরাসরি অ্যাডমিনের সাথে যোগাযোগ করতে পারেন।",
            showAdminLink: true,
            adminLinkLabel: "অ্যাডমিনের সাথে সরাসরি যোগাযোগ করতে এই লিংকে ক্লিক করুন ↗",
            category: detected.category,
            priority: detected.priority,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          from: "ai",
          text: String(data.reply || "").trim() || "আপনার সাহায্যের জন্য অ্যাডমিনের সাথে যোগাযোগ করতে নিচের লিংকে ক্লিক করুন।",
          showAdminLink: Boolean(data.showAdminLink),
          adminLinkLabel:
            String(data.adminLinkLabel || "").trim() ||
            "অ্যাডমিনের সাথে সরাসরি যোগাযোগ করতে এই লিংকে ক্লিক করুন ↗",
          category: (data.category as TicketCategory) || detected.category,
          priority: (data.priority as TicketPriority) || detected.priority,
        },
      ]);
    } catch (err: unknown) {
      const aborted = err instanceof Error && err.name === "AbortError";
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          from: "ai",
          isError: true,
          text: aborted
            ? "AI রেসপন্স দিতে দেরি হচ্ছে। আবার চেষ্টা করুন অথবা নিচের লিংকে ক্লিক করে সরাসরি অ্যাডমিনের সাথে যোগাযোগ করুন।"
            : "নেটওয়ার্ক সমস্যার কারণে AI-তে কানেক্ট করা যায়নি। নিচের লিংকে ক্লিক করে সরাসরি অ্যাডমিনের সাথে যোগাযোগ করুন।",
          showAdminLink: true,
          adminLinkLabel: "অ্যাডমিনের সাথে সরাসরি যোগাযোগ করতে এই লিংকে ক্লিক করুন ↗",
          category: detected.category,
          priority: detected.priority,
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      setAiBusy(false);
    }
  };

  const connectLiveAdmin = async (meta?: {
    category?: TicketCategory;
    priority?: TicketPriority;
  }) => {
    if (connecting) return;
    setConnecting(true);
    try {
      // Rate-limit / one active ticket per user rule
      const q = query(collection(db, "supportTickets"), where("userKey", "==", userKey));
      const snap = await getDocs(q).catch(() => null);
      const liveExisting = snap
        ? snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, "id">) }))
            .find((t) => t.status === "open" || t.status === "claimed")
        : existingOpen;

      if (liveExisting) {
        setTicketId(liveExisting.id);
        setNotice(`আপনার চলমান টিকিট (${formatShortCode(liveExisting.id)}) খোলা হয়েছে।`);
        return;
      }

      const lastUserMsg = [...messages].reverse().find((m) => m.from === "user");
      const subject = (lastUserMsg?.text || "Direct admin contact").slice(0, 72);
      const fallback = detectCategoryAndPriority(lastUserMsg?.text || "admin");
      const category = meta?.category || fallback.category;
      const priority = meta?.priority || fallback.priority;
      const aiSummary = messages
        .filter((m) => m.id !== "welcome")
        .slice(-6)
        .map((m) => `${m.from === "user" ? "User" : "AI"}: ${m.text.slice(0, 200)}`)
        .join("\n");

      const now = Date.now();
      const ticketRef = await addDoc(collection(db, "supportTickets"), {
        userKey,
        userName: user.name,
        userEmail: user.email,
        subject,
        category,
        priority,
        status: "open",
        assignedTo: "",
        assignedName: "",
        assignedRole: "",
        aiSummary,
        at: now,
        updatedAt: now,
        unreadForStaff: true,
      });

      const shortCode = formatShortCode(ticketRef.id);
      await updateDoc(ticketRef, { shortCode }).catch(() => {});

      // Notify ALL admins/mods/owner instantly
      await addDoc(collection(db, "supportNotifications"), {
        ticketId: ticketRef.id,
        shortCode,
        userKey,
        userName: user.name,
        userEmail: user.email,
        subject,
        category,
        priority,
        status: "open",
        at: now,
      }).catch(() => {});

      // Seed initial context message for the accepting admin
      if (aiSummary) {
        await addDoc(collection(db, "supportChats", ticketRef.id, "messages"), {
          sender: "SYSTEM",
          senderKey: "system",
          role: "system",
          text: `Ticket ${shortCode} · ${category} (${priority.toUpperCase()})\n\n${aiSummary}`,
          mediaKind: "none",
          at: now,
          seenBy: ["system"],
          seenDetails: {},
          reactions: {},
        }).catch(() => {});
      }

      await writeActivityHistory(
        { email: user.email, name: user.name, role: "user" },
        "STAFF",
        "SUPPORT_OPEN",
        `${shortCode} · ${category} (${priority.toUpperCase()}) · ${subject}`
      ).catch(() => {});

      setTicketId(ticketRef.id);
      setRatingSaved(false);
      setNotice(`সব অ্যাডমিনের কাছে নোটিফিকেশন পাঠানো হয়েছে (${shortCode})।`);
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      setNotice(`সাপোর্ট রিকোয়েস্ট পাঠানো যায়নি (${e?.code || "error"})। আবার চেষ্টা করুন।`);
    } finally {
      setConnecting(false);
    }
  };

  const markMyTicketResolved = async () => {
    if (!ticketId || !activeTicket) return;
    try {
      await updateDoc(doc(db, "supportTickets", ticketId), {
        status: "resolved",
        resolvedAt: Date.now(),
        resolvedBy: user.name,
        updatedAt: Date.now(),
      });
      await addDoc(collection(db, "supportChats", ticketId, "messages"), {
        sender: "SYSTEM",
        senderKey: "system",
        role: "system",
        text: `${user.name} marked this ticket as resolved.`,
        mediaKind: "none",
        at: Date.now(),
        seenBy: ["system"],
        seenDetails: {},
        reactions: {},
      }).catch(() => {});
      setNotice("টিকিট Resolved হিসেবে চিহ্নিত হয়েছে।");
    } catch {
      setNotice("স্ট্যাটাস আপডেট করা যায়নি।");
    }
  };

  const submitRating = async () => {
    if (!ticketId) return;
    try {
      await updateDoc(doc(db, "supportTickets", ticketId), {
        rating: ratingVal,
        feedback: feedback.trim().slice(0, 300),
        updatedAt: Date.now(),
      });
      setRatingSaved(true);
      setNotice("ধন্যবাদ! আপনার রেটিং সেভ হয়েছে।");
    } catch {
      setNotice("রেটিং সেভ করা যায়নি।");
    }
  };

  const pStyle = PRIORITY_STYLE[activeTicket?.priority || "normal"];
  const ticketClosed = activeTicket?.status === "resolved" || activeTicket?.status === "closed";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1500,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(2,6,4,0.72)",
        backdropFilter: "blur(6px)",
      }}
      onClick={onClose}
    >
      <style>{`
        @keyframes etPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.92); } }
        @keyframes etDot { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }
      `}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "min(500px, 100%)",
          height: "min(86vh, 720px)",
          display: "grid",
          gridTemplateRows: "auto 1fr auto",
          borderRadius: "22px 22px 0 0",
          background:
            "radial-gradient(circle at top right, rgba(16,185,129,0.22), transparent 44%), radial-gradient(circle at top left, rgba(56,189,248,0.14), transparent 38%), linear-gradient(180deg, #09130e 0%, #050a07 100%)",
          borderTop: "1.5px solid rgba(52,211,153,0.55)",
          borderLeft: "1px solid rgba(52,211,153,0.22)",
          borderRight: "1px solid rgba(52,211,153,0.22)",
          boxShadow: "0 -14px 48px rgba(0,0,0,0.72), 0 0 32px rgba(16,185,129,0.16)",
          color: "#f8fafc",
          overflow: "hidden",
        }}
      >
        {/* Header — ONLY SUPPORT 📁 with premium coloring */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "13px 14px 11px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(6,16,11,0.75)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontSize: 17,
                fontWeight: 900,
                letterSpacing: "0.06em",
                background: "linear-gradient(90deg, #6ee7b7 0%, #38bdf8 55%, #fde047 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              SUPPORT
            </span>
            <span style={{ fontSize: 16, lineHeight: 1 }} aria-hidden="true">
              📁
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {ticketId && (
              <button
                type="button"
                onClick={() => setTicketId("")}
                style={{
                  padding: "5px 9px",
                  borderRadius: 999,
                  border: "1px solid rgba(56,189,248,0.34)",
                  background: "rgba(56,189,248,0.12)",
                  color: "#bae6fd",
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                ← Chat
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              style={{
                padding: "5px 9px",
                borderRadius: 999,
                border: `1px solid ${showRules ? "rgba(253,224,71,0.55)" : "rgba(255,255,255,0.18)"}`,
                background: showRules ? "rgba(253,224,71,0.16)" : "rgba(255,255,255,0.06)",
                color: showRules ? "#fde047" : "#cbd5e1",
                fontSize: 10,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Rules
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close support"
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.18)",
                background: "rgba(255,255,255,0.07)",
                color: "#f8fafc",
                fontSize: 16,
                fontWeight: 700,
                cursor: "pointer",
                display: "grid",
                placeItems: "center",
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        {showRules ? (
          <div style={{ overflowY: "auto", padding: 14, display: "grid", alignContent: "start", gap: 9 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: "#fde047" }}>Support Rules & Security</div>
            {SUPPORT_RULES.map((rule) => (
              <div
                key={rule.title}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "grid",
                  gap: 3,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: "#6ee7b7" }}>{rule.title}</div>
                <div style={{ fontSize: 11, color: "#cbd5e1", lineHeight: 1.5 }}>{rule.detail}</div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowRules(false)}
              style={{
                marginTop: 4,
                padding: "9px 14px",
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(135deg,#10b981,#06b6d4)",
                color: "#03110c",
                fontWeight: 900,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Back to Support
            </button>
          </div>
        ) : ticketId ? (
          <div
            style={{
              minHeight: 0,
              padding: "10px 12px",
              display: "grid",
              gridTemplateRows: "auto auto 1fr",
              gap: 8,
              overflow: "hidden",
            }}
          >
            {/* Ticket Live Status Strip */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "8px 11px",
                borderRadius: 12,
                background: "rgba(255,255,255,0.05)",
                border: `1px solid ${activeTicket?.status === "claimed" ? "rgba(52,211,153,0.42)" : activeTicket?.status === "open" ? "rgba(245,158,11,0.38)" : "rgba(148,163,184,0.3)"}`,
              }}
            >
              <div style={{ minWidth: 0, display: "grid", gap: 2 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      background:
                        activeTicket?.status === "claimed"
                          ? "#34d399"
                          : activeTicket?.status === "open"
                            ? "#fbbf24"
                            : "#94a3b8",
                      animation: activeTicket?.status === "open" ? "etPulse 1.3s infinite" : undefined,
                    }}
                  />
                  <b style={{ fontSize: 11.5, color: "#f8fafc" }}>
                    {activeTicket?.status === "claimed"
                      ? `Live with ${activeTicket.assignedName || "Admin"}`
                      : activeTicket?.status === "resolved"
                        ? "Ticket Resolved"
                        : activeTicket?.status === "closed"
                          ? "Ticket Closed"
                          : "Waiting for an admin to accept..."}
                  </b>
                  <span style={{ fontSize: 9.5, fontWeight: 900, padding: "1px 6px", borderRadius: 999, background: pStyle.bg, color: pStyle.color, border: `1px solid ${pStyle.border}` }}>
                    {pStyle.label}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: "#94a3b8" }}>
                  {activeTicket?.shortCode || formatShortCode(ticketId)} · {activeTicket?.category || "Support"}
                </div>
              </div>

              {!ticketClosed && (
                <button
                  type="button"
                  onClick={markMyTicketResolved}
                  style={{
                    padding: "5px 9px",
                    borderRadius: 999,
                    border: "1px solid rgba(52,211,153,0.4)",
                    background: "rgba(16,185,129,0.14)",
                    color: "#6ee7b7",
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  Solved
                </button>
              )}
            </div>

            {!ticketClosed ? (
              <CallBar scope={`support-${ticketId}`} peerId={userKey} name={user.name} role="user" compact />
            ) : (
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: "rgba(16,185,129,0.09)",
                  border: "1px solid rgba(52,211,153,0.28)",
                  display: "grid",
                  gap: 7,
                }}
              >
                {ratingSaved ? (
                  <div style={{ fontSize: 11.5, color: "#6ee7b7", fontWeight: 700, textAlign: "center" }}>
                    ধন্যবাদ! আপনার সাপোর্ট রেটিং: {"★".repeat(activeTicket?.rating || ratingVal)}
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#f8fafc" }}>
                      সাপোর্ট কেমন লেগেছে? রেটিং দিন:
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRatingVal(n)}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            border: "1px solid rgba(253,224,71,0.4)",
                            background: n <= ratingVal ? "rgba(253,224,71,0.22)" : "rgba(255,255,255,0.04)",
                            color: n <= ratingVal ? "#fde047" : "#64748b",
                            fontSize: 15,
                            cursor: "pointer",
                          }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="Short feedback (optional)..."
                        style={{ flex: 1, padding: "7px 10px", fontSize: 11, borderRadius: 10 }}
                      />
                      <button
                        type="button"
                        onClick={submitRating}
                        style={{
                          padding: "7px 12px",
                          borderRadius: 10,
                          border: "none",
                          background: "linear-gradient(135deg,#10b981,#06b6d4)",
                          color: "#03110c",
                          fontSize: 11,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        Send
                      </button>
                    </div>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setTicketId("")}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 10,
                    border: "1px solid rgba(255,255,255,0.18)",
                    background: "rgba(255,255,255,0.06)",
                    color: "#e2e8f0",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  Start New Support Chat
                </button>
              </div>
            )}

            <div style={{ minHeight: 0, overflow: "hidden" }}>
              <RealtimeChatBox
                basePath={`supportChats/${ticketId}`}
                meKey={userKey}
                meName={user.name}
                avatar={user.name.slice(0, 1).toUpperCase()}
                role="user"
                canSend={!ticketClosed}
                isStaff={false}
                fullPage
                quickReplies={["Hello", "Screenshot sent", "Checking", "Thank you"]}
                readOnlyNote={ticketClosed ? "This ticket is closed. Start a new chat if you need more help." : undefined}
              />
            </div>
          </div>
        ) : (
          <div
            ref={scrollRef}
            style={{
              minHeight: 0,
              overflowY: "auto",
              display: "grid",
              alignContent: "start",
              gap: 9,
              padding: "12px 12px 8px",
            }}
          >
            {existingOpen && (
              <button
                type="button"
                onClick={() => setTicketId(existingOpen.id)}
                style={{
                  textAlign: "left",
                  padding: "9px 12px",
                  borderRadius: 12,
                  border: "1px solid rgba(52,211,153,0.45)",
                  background: "linear-gradient(135deg, rgba(16,185,129,0.18), rgba(6,182,212,0.12))",
                  color: "#ecfdf5",
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>
                  ● Active ticket {existingOpen.shortCode || formatShortCode(existingOpen.id)}
                  {existingOpen.status === "claimed" ? ` · ${existingOpen.assignedName}` : " · Waiting"}
                </span>
                <span style={{ color: "#6ee7b7" }}>Open ↗</span>
              </button>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  justifySelf: m.from === "user" ? "end" : "start",
                  maxWidth: "88%",
                  padding: "10px 13px",
                  borderRadius: m.from === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  background:
                    m.from === "user"
                      ? "linear-gradient(135deg, rgba(16,185,129,0.28), rgba(6,182,212,0.18))"
                      : m.isError
                        ? "rgba(127,29,29,0.28)"
                        : "rgba(255,255,255,0.07)",
                  border: `1px solid ${
                    m.from === "user"
                      ? "rgba(52,211,153,0.45)"
                      : m.isError
                        ? "rgba(248,113,113,0.4)"
                        : "rgba(255,255,255,0.12)"
                  }`,
                  display: "grid",
                  gap: 7,
                }}
              >
                <div style={{ fontSize: 12.2, lineHeight: 1.55, color: "#f8fafc", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {m.text}
                </div>

                {m.from === "ai" && m.showAdminLink && (
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => connectLiveAdmin({ category: m.category, priority: m.priority })}
                    style={{
                      padding: 0,
                      border: "none",
                      background: "transparent",
                      textAlign: "left",
                      color: "#38bdf8",
                      fontSize: 11.8,
                      fontWeight: 800,
                      textDecoration: "underline",
                      textUnderlineOffset: 3,
                      cursor: connecting ? "wait" : "pointer",
                      lineHeight: 1.4,
                    }}
                  >
                    {connecting
                      ? "অ্যাডমিনদের নোটিফিকেশন পাঠানো হচ্ছে..."
                      : m.adminLinkLabel || "অ্যাডমিনের সাথে সরাসরি যোগাযোগ করতে এই লিংকে ক্লিক করুন ↗"}
                  </button>
                )}
              </div>
            ))}

            {aiBusy && (
              <div
                style={{
                  justifySelf: "start",
                  padding: "10px 14px",
                  borderRadius: "16px 16px 16px 4px",
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  display: "flex",
                  gap: 5,
                }}
              >
                {[0, 0.2, 0.4].map((delay) => (
                  <span
                    key={delay}
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 999,
                      background: "#6ee7b7",
                      animation: `etDot 1.1s ${delay}s infinite`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer input (only in AI chat mode) */}
        {!showRules && !ticketId ? (
          <div
            style={{
              padding: "8px 12px 14px",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              background: "rgba(6,13,9,0.92)",
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic.label}
                  type="button"
                  disabled={aiBusy}
                  onClick={() => sendToAI(topic.prompt)}
                  style={{
                    flexShrink: 0,
                    padding: "5px 10px",
                    borderRadius: 999,
                    border: "1px solid rgba(52,211,153,0.28)",
                    background: "rgba(16,185,129,0.09)",
                    color: "#a7f3d0",
                    fontSize: 10.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {topic.label}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendToAI()}
                placeholder="Write your question..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "10px 14px",
                  borderRadius: 999,
                  border: "1px solid rgba(52,211,153,0.38)",
                  background: "#07100b",
                  color: "#fff",
                  fontSize: 12.5,
                }}
              />
              <button
                type="button"
                disabled={aiBusy || !text.trim()}
                onClick={() => sendToAI()}
                style={{
                  padding: "10px 16px",
                  borderRadius: 999,
                  border: "none",
                  background: "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)",
                  color: "#03110c",
                  fontWeight: 900,
                  fontSize: 12,
                  cursor: aiBusy || !text.trim() ? "not-allowed" : "pointer",
                  opacity: aiBusy || !text.trim() ? 0.6 : 1,
                }}
              >
                Send
              </button>
            </div>
          </div>
        ) : (
          <div />
        )}

        {notice && (
          <div
            style={{
              position: "absolute",
              left: 14,
              right: 14,
              top: 58,
              zIndex: 20,
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(6,78,59,0.96)",
              border: "1px solid rgba(52,211,153,0.5)",
              color: "#ecfdf5",
              fontSize: 11,
              fontWeight: 800,
              textAlign: "center",
              boxShadow: "0 10px 26px rgba(0,0,0,0.5)",
            }}
          >
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}

export type TicketStatus = "open" | "claimed" | "resolved" | "closed";
export type TicketPriority = "normal" | "high" | "urgent";
export type TicketCategory =
  | "General"
  | "Tournament"
  | "Payment / Wallet"
  | "Team"
  | "Account"
  | "Bug / Report"
  | "Admin Contact";

export type SupportTicket = {
  id: string;
  shortCode?: string;
  userKey: string;
  userName: string;
  userEmail: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: string;
  assignedName: string;
  assignedRole?: string;
  aiSummary?: string;
  at: number;
  updatedAt?: number;
  acceptedAt?: number;
  resolvedAt?: number;
  resolvedBy?: string;
  rating?: number;
  feedback?: string;
  unreadForStaff?: boolean;
};

export type SupportNotification = {
  id: string;
  ticketId: string;
  shortCode?: string;
  userKey: string;
  userName: string;
  userEmail: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: "open" | "claimed" | "dismissed";
  claimedBy?: string;
  claimedByName?: string;
  at: number;
};

export const SUPPORT_RULES: { title: string; detail: string }[] = [
  {
    title: "১. ভদ্র ভাষা ব্যবহার করুন",
    detail: "অ্যাডমিন, মডারেটর বা কোনো প্লেয়ারের সাথে অশালীন ভাষা/গালিগালাজ করলে সাপোর্ট ব্লক ও অ্যাকাউন্ট সাসপেন্ড হতে পারে।",
  },
  {
    title: "২. পাসওয়ার্ড বা OTP শেয়ার করবেন না",
    detail: "ESPORTS TREAD-এর কোনো অ্যাডমিন বা মডারেটর কখনোই আপনার Gmail পাসওয়ার্ড বা OTP চাইবে না।",
  },
  {
    title: "৩. পেমেন্ট / ওয়ালেট প্রুফ প্রস্তুত রাখুন",
    detail: "ডিপোজিট, প্রাইজ মানি বা কয়েন রিডিম সংক্রান্ত সমস্যায় Transaction Time, Amount, TrxID এবং স্ক্রিনশট সাথে রাখুন।",
  },
  {
    title: "৪. একটি অ্যাক্টিভ টিকিট নিয়ম",
    detail: "একজন প্লেয়ারের একসাথে কেবল একটি লাইভ সাপোর্ট টিকিট খোলা থাকবে। ডুপ্লিকেট বা স্প্যাম রিকোয়েস্ট পাঠানো নিষেধ।",
  },
  {
    title: "৫. ওয়ান-অ্যাডমিন প্রাইভেসি লক",
    detail: "আপনার রিকোয়েস্ট যে অ্যাডমিন/মডারেটর অ্যাকসেপ্ট করবেন, কেবল তিনিই আপনার সাথে চ্যাট ও ভয়েস কল করতে পারবেন।",
  },
  {
    title: "৬. অডিট ও নিরাপত্তা",
    detail: "স্ক্যাম ও অপব্যবহার রোধে চ্যাট অ্যাক্টিভিটি ও ডিলিট করা মেসেজ শুধুমাত্র প্ল্যাটফর্ম Owner অডিট করতে পারবেন।",
  },
];

export const QUICK_TOPICS: { label: string; prompt: string }[] = [
  { label: "Tournament", prompt: "Tournament-e kivabe join korbo ebong Room ID/Pass kothay pabo?" },
  { label: "Coin & Redeem", prompt: "TREAD Coin kivabe earn ar redeem kora jay?" },
  { label: "Team & Call", prompt: "My Team kivabe banabo ar voice call problem hole ki korbo?" },
  { label: "Trading", prompt: "Trading ebong Prediction section kivabe kaj kore?" },
  { label: "Login / Reset", prompt: "Login ba password reset korte somossa hocche, ki korbo?" },
  { label: "Admin Contact", prompt: "Admin-er sate direct message ba call-e kivabe contact korbo?" },
];

export function formatShortCode(id: string): string {
  return `#${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase() || "SUP"}`;
}

export function formatSupportTime(ts?: number): string {
  if (!ts) return "";
  return new Date(ts).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function detectCategoryAndPriority(text: string): {
  category: TicketCategory;
  priority: TicketPriority;
} {
  const q = text.toLowerCase();
  if (/scam|hack|cheat|ban|stolen|fraud|সক্যাম|হ্যাক|ব্যান|চুরি/.test(q)) {
    return { category: "Bug / Report", priority: "urgent" };
  }
  if (/wallet|money|deposit|withdraw|bkash|nagad|rocket|trx|payment|redeem|coin|prize|টাকা|পেমেন্ট|রিডিম|কয়েন|প্রাইজ/.test(q)) {
    return { category: "Payment / Wallet", priority: "high" };
  }
  if (/room|id|pass|tourney|tournament|scrim|match|slot|টুর্ন|রুম|ম্যাচ/.test(q)) {
    return { category: "Tournament", priority: "high" };
  }
  if (/login|sign|password|reset|otp|verify|account|লগইন|পাসওয়ার্ড|অ্যাকাউন্ট/.test(q)) {
    return { category: "Account", priority: "high" };
  }
  if (/team|squad|roster|call|voice|mic|টিম|কল/.test(q)) {
    return { category: "Team", priority: "normal" };
  }
  if (/admin|mod|owner|help|contact|call|অ্যাডমিন|মড/.test(q)) {
    return { category: "Admin Contact", priority: "normal" };
  }
  return { category: "General", priority: "normal" };
}

export const PRIORITY_STYLE: Record<TicketPriority, { bg: string; color: string; border: string; label: string }> = {
  urgent: {
    bg: "rgba(239,68,68,0.18)",
    color: "#fca5a5",
    border: "rgba(239,68,68,0.45)",
    label: "URGENT",
  },
  high: {
    bg: "rgba(245,158,11,0.18)",
    color: "#fcd34d",
    border: "rgba(245,158,11,0.42)",
    label: "HIGH",
  },
  normal: {
    bg: "rgba(56,189,248,0.14)",
    color: "#7dd3fc",
    border: "rgba(56,189,248,0.34)",
    label: "NORMAL",
  },
};

export function playStaffAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.02);
    };
    playTone(660, 0, 0.14);
    playTone(880, 0.13, 0.18);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Autoplay or AudioContext blocked — fail silently.
  }
}

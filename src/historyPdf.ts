import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getSevenDayCutoff(now = Date.now()): number {
  return now - SEVEN_DAYS_MS;
}

export function isWithinLast7Days(ts?: number, now = Date.now()): boolean {
  const n = Number(ts) || 0;
  return n > 0 && n >= now - SEVEN_DAYS_MS && n <= now + 60_000;
}

export function filterLast7Days<T>(items: T[], getTs: (item: T) => number, now = Date.now()): T[] {
  return items.filter((item) => isWithinLast7Days(getTs(item), now));
}

export function fmtAuditDT(ts?: number): string {
  const n = Number(ts) || 0;
  if (!n) return "Date unavailable";
  return new Date(n).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function fmtShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export type AuditRow = {
  at: number;
  category: string;
  action: string;
  by: string;
  detail: string;
  amount?: string;
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_TOURNEY: "Tournament Created",
  DELETE_TOURNEY: "Tournament Deleted",
  MATCH_EDIT: "Match Updated",
  ROOM_EDIT: "Room ID/Pass Updated",
  TG_LINK_EDIT: "Telegram Link Updated",
  STATUS_CHANGE: "Match Status Changed",
  MATCH_CANCELLED: "Match Cancelled & Refunded",
  SLOT_REFUND: "Slot Refunded",
  JOIN_SLOT: "Joined Tournament Slot",
  PRIZE_SENT: "Prize Money Sent",
  PRIZE_ACTION: "Prize Distribution",
  CHAT_TOGGLE: "Match Chat Toggled",
  TOURNEY_ACTION: "Tournament Action",
  WALLET_ADD: "Wallet Balance Added",
  WALLET_DEDUCT: "Wallet Balance Deducted",
  WALLET_LOG: "Wallet Activity",
  WALLET_NUMBERS_EDIT: "Payment Numbers Updated",
  COIN_ADD: "TREAD Coins Added",
  COIN_DEDUCT: "TREAD Coins Deducted",
  DEPOSIT_SUBMIT: "Deposit Requested",
  DEPOSIT_APPROVED: "Deposit Approved",
  DEPOSIT_REJECTED: "Deposit Rejected",
  WITHDRAW_SUBMIT: "Withdraw Requested",
  WITHDRAW_APPROVED: "Withdraw Approved",
  WITHDRAW_REJECTED: "Withdraw Rejected",
  REDEEM_SUBMIT: "Coin Redeem Requested",
  REDEEM_APPROVED: "Coin Redeem Approved",
  REDEEM_REJECTED: "Coin Redeem Rejected",
  SUPPORT_OPEN: "Support Ticket Opened",
  SUPPORT_CLAIM: "Support Ticket Accepted",
  SUPPORT_RESOLVE: "Support Ticket Resolved",
  SUPPORT_RELEASE: "Support Ticket Released",
  SUPPORT_MSG_DELETE: "Support Message Deleted",
  MSG_DELETE: "Message Deleted",
  ROLE_GRANT: "Staff Role Assigned",
  ROLE_REVOKE: "Staff Role Removed",
  BROADCAST_NOTIFY: "Broadcast Notification Sent",
  TRADING_NOTE_EDIT: "Trading Note Updated",
  POLL_CREATE: "Prediction Poll Created",
  POLL_SETTLE: "Prediction Poll Settled",
};

export function humanizeAction(raw?: string): string {
  const key = String(raw || "").trim().toUpperCase().replace(/\s+/g, "_");
  if (ACTION_LABELS[key]) return ACTION_LABELS[key];
  if (!raw) return "Activity";
  return String(raw)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getCategoryStyle(raw?: string): { fg: string; bg: string; bd: string; label: string } {
  const k = String(raw || "").toUpperCase();
  if (k.includes("COIN")) {
    return { fg: "#fde047", bg: "rgba(250,204,21,0.14)", bd: "rgba(250,204,21,0.38)", label: "COIN" };
  }
  if (k.includes("MONEY") || k.includes("WALLET") || k.includes("DEPOSIT") || k.includes("WITHDRAW") || k.includes("PRIZE")) {
    return { fg: "#4ade80", bg: "rgba(34,197,94,0.14)", bd: "rgba(34,197,94,0.38)", label: "WALLET" };
  }
  if (k.includes("REDEEM")) {
    return { fg: "#fdba74", bg: "rgba(251,146,60,0.14)", bd: "rgba(251,146,60,0.38)", label: "REDEEM" };
  }
  if (k.includes("POLL") || k.includes("TRADING")) {
    return { fg: "#d8b4fe", bg: "rgba(192,132,252,0.14)", bd: "rgba(192,132,252,0.38)", label: "POLL" };
  }
  if (k.includes("SUPPORT")) {
    return { fg: "#67e8f9", bg: "rgba(34,211,238,0.14)", bd: "rgba(34,211,238,0.38)", label: "SUPPORT" };
  }
  if (k.includes("STAFF") || k.includes("ROLE") || k.includes("BROADCAST")) {
    return { fg: "#fcd34d", bg: "rgba(245,158,11,0.14)", bd: "rgba(245,158,11,0.38)", label: "STAFF" };
  }
  if (k.includes("DELETE") || k.includes("CANCEL") || k.includes("REJECT")) {
    return { fg: "#fca5a5", bg: "rgba(239,68,68,0.14)", bd: "rgba(239,68,68,0.38)", label: "ALERT" };
  }
  return { fg: "#7dd3fc", bg: "rgba(56,189,248,0.14)", bd: "rgba(56,189,248,0.38)", label: k.slice(0, 10) || "EVENT" };
}

/** jsPDF standard fonts only render Latin/ASCII glyphs reliably; replace Taka/emojis cleanly. */
function pdfSafe(input?: string): string {
  return String(input || "")
    .replace(/৳/g, "BDT ")
    .replace(/🪙/g, "Coins")
    .replace(/✅/g, "[OK]")
    .replace(/❌/g, "[X]")
    .replace(/→/g, "->")
    .replace(/•|·/g, " | ")
    .replace(/[^\x20-\x7E\n]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function exportSevenDayAuditPdf(opts: {
  title: string;
  subtitle?: string;
  fileName: string;
  rows: AuditRow[];
}): { ok: boolean; count: number; skippedOld: number; message: string } {
  const now = Date.now();
  const cutoff = getSevenDayCutoff(now);
  const recentRows = opts.rows
    .filter((r) => isWithinLast7Days(r.at, now))
    .sort((a, b) => (b.at || 0) - (a.at || 0));
  const skippedOld = Math.max(0, opts.rows.length - recentRows.length);

  if (recentRows.length === 0) {
    return {
      ok: false,
      count: 0,
      skippedOld,
      message: "Last 7 days-e kono record nei. Purano (7 days-er ager) record PDF kora jabe na.",
    };
  }

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  // Branded Top Banner
  doc.setFillColor(7, 20, 14);
  doc.rect(0, 0, pageW, 74, "F");
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 74, pageW, 3, "F");

  doc.setTextColor(110, 231, 183);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("ESPORTS TREAD  |  OFFICIAL 7-DAY AUDIT REPORT", 36, 28);

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(18);
  doc.text(pdfSafe(opts.title), 36, 52);

  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const rangeText = `Window: ${fmtShortDate(cutoff)} - ${fmtShortDate(now)} (Strictly Last 7 Days)`;
  doc.text(rangeText, pageW - 36, 30, { align: "right" });
  doc.text(`Generated: ${fmtAuditDT(now)}`, pageW - 36, 46, { align: "right" });
  doc.text(`Included: ${recentRows.length} records${skippedOld > 0 ? `  |  Excluded (>7d): ${skippedOld}` : ""}`, pageW - 36, 61, { align: "right" });

  if (opts.subtitle) {
    doc.setTextColor(51, 65, 85);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(pdfSafe(opts.subtitle), 36, 98);
  }

  autoTable(doc, {
    startY: opts.subtitle ? 110 : 94,
    margin: { left: 36, right: 36, bottom: 42 },
    head: [["#", "Date & Time", "Category", "Action", "By / Role", "Details", "Amount"]],
    body: recentRows.map((r, i) => [
      String(i + 1),
      fmtAuditDT(r.at),
      pdfSafe(r.category).toUpperCase(),
      pdfSafe(humanizeAction(r.action)),
      pdfSafe(r.by) || "System",
      pdfSafe(r.detail) || "-",
      pdfSafe(r.amount) || "-",
    ]),
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.4,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [236, 253, 245],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [241, 245, 249],
    },
    columnStyles: {
      0: { cellWidth: 28, halign: "center" },
      1: { cellWidth: 112 },
      2: { cellWidth: 68, halign: "center" },
      3: { cellWidth: 120 },
      4: { cellWidth: 110 },
      5: { cellWidth: "auto" },
      6: { cellWidth: 74, halign: "right" },
    },
    didDrawPage: (data) => {
      const pageH = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "ESPORTS TREAD - Only records from the latest 7 days are eligible for PDF export.",
        36,
        pageH - 18
      );
      doc.text(`Page ${data.pageNumber}`, pageW - 36, pageH - 18, { align: "right" });
    },
  });

  const stamp = new Date(now).toISOString().slice(0, 10);
  const safeFile = `${opts.fileName.replace(/[^a-zA-Z0-9_-]/g, "_")}_7days_${stamp}.pdf`;
  doc.save(safeFile);

  return {
    ok: true,
    count: recentRows.length,
    skippedOld,
    message: `PDF downloaded (${recentRows.length} records from last 7 days).`,
  };
}

import { FileDown, Lock } from "lucide-react";
import { useState } from "react";
import { exportSevenDayAuditPdf, isWithinLast7Days, type AuditRow } from "./historyPdf";

export default function AuditExportBar({
  title,
  subtitle,
  fileName,
  rows,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  fileName: string;
  rows: AuditRow[];
  compact?: boolean;
}) {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const recentCount = rows.filter((r) => isWithinLast7Days(r.at)).length;
  const olderCount = Math.max(0, rows.length - recentCount);

  const handleDownload = () => {
    const res = exportSevenDayAuditPdf({ title, subtitle, fileName, rows });
    setFeedback({ ok: res.ok, text: res.message });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  return (
    <div
      style={{
        display: "grid",
        gap: 6,
        padding: compact ? "8px 10px" : "10px 12px",
        borderRadius: 13,
        background: "linear-gradient(135deg, rgba(16,185,129,0.14) 0%, rgba(14,165,233,0.1) 100%)",
        border: "1px solid rgba(52,211,153,0.34)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "grid", gap: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <b style={{ fontSize: compact ? 11 : 12, color: "#ecfdf5" }}>
              Last 7 Days Report
            </b>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 900,
                padding: "2px 7px",
                borderRadius: 999,
                background: recentCount > 0 ? "rgba(57,255,20,0.18)" : "rgba(148,163,184,0.18)",
                border: `1px solid ${recentCount > 0 ? "rgba(57,255,20,0.45)" : "rgba(148,163,184,0.3)"}`,
                color: recentCount > 0 ? "#86efac" : "#cbd5e1",
              }}
            >
              {recentCount} Ready
            </span>
            {olderCount > 0 && (
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  padding: "2px 6px",
                  borderRadius: 999,
                  background: "rgba(239,68,68,0.12)",
                  border: "1px solid rgba(248,113,113,0.3)",
                  color: "#fca5a5",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                }}
              >
                <Lock size={9} /> {olderCount} Older (&gt;7d)
              </span>
            )}
          </div>
          <div style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 600 }}>
            Only latest 7 days can be exported to PDF
          </div>
        </div>

        <button
          type="button"
          disabled={recentCount === 0}
          onClick={handleDownload}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: compact ? "6px 10px" : "7px 12px",
            borderRadius: 10,
            border: "none",
            background:
              recentCount > 0
                ? "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)"
                : "rgba(148,163,184,0.22)",
            color: recentCount > 0 ? "#03110c" : "#94a3b8",
            fontSize: 10.5,
            fontWeight: 900,
            cursor: recentCount > 0 ? "pointer" : "not-allowed",
            flexShrink: 0,
          }}
        >
          <FileDown size={13} />
          PDF (7 Days)
        </button>
      </div>

      {feedback && (
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: feedback.ok ? "#6ee7b7" : "#fca5a5",
          }}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}

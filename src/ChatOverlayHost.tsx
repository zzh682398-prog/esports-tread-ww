import type { ReactNode } from "react";
import { ChevronLeft, Headphones, Shield, Swords, Users } from "lucide-react";
import type { ChatChannel, OverlayActive } from "./chatOverlayTypes";

type Props = {
  active: OverlayActive | null;
  unread: number;
  avatar: string;
  onClose: () => void;
  onSelectChannel: (ch: ChatChannel) => void;
  renderBody: (ch: ChatChannel, id: string) => ReactNode;
  renderCall?: (ch: ChatChannel, id: string) => ReactNode;
};

const CH_TABS: { key: ChatChannel; label: string; icon: typeof Swords }[] = [
  { key: "tourney", label: "Match", icon: Swords },
  { key: "team", label: "Team", icon: Users },
  { key: "support", label: "Support", icon: Headphones },
  { key: "mod", label: "Mod", icon: Shield },
];

export default function ChatOverlayHost({
  active,
  unread,
  avatar,
  onClose,
  onSelectChannel,
  renderBody,
  renderCall,
}: Props) {
  if (!active) return null;
  const isSupport = active.channel === "support";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1500,
        display: "grid",
        gridTemplateRows: isSupport ? "auto 1fr" : "auto auto auto 1fr",
        background:
          "radial-gradient(circle at top right, rgba(16,185,129,0.22), transparent 42%), radial-gradient(circle at top left, rgba(14,165,233,0.14), transparent 38%), #050a07",
        color: "#f8fafc",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "12px 14px 10px",
          borderBottom: "1px solid rgba(52,211,153,0.2)",
          background: "rgba(5,12,9,0.92)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.18)",
              background: "rgba(255,255,255,0.07)",
              color: "#f8fafc",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              background: "rgba(16,185,129,0.16)",
              border: "1px solid rgba(52,211,153,0.5)",
              color: "#6ee7b7",
              fontSize: 13,
              fontWeight: 900,
              flexShrink: 0,
            }}
          >
            {avatar?.startsWith("http") ? (
              <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              (avatar || "C").slice(0, 1).toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14.5, fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {active.title}
            </div>
            {active.roomInfo && (
              <div style={{ fontSize: 10, color: "#6ee7b7", fontWeight: 700 }}>{active.roomInfo}</div>
            )}
          </div>
        </div>
        {unread > 0 && (
          <div style={{ padding: "4px 9px", borderRadius: 999, background: "#10b981", color: "#03110c", fontSize: 10, fontWeight: 900 }}>
            {unread} new
          </div>
        )}
      </div>

      {!isSupport && (
        <div style={{ display: "flex", gap: 6, padding: "10px 12px 6px", overflowX: "auto" }}>
          {CH_TABS.map(({ key, label, icon: Icon }) => {
            const sel = active.channel === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectChannel(key)}
                style={{
                  flex: 1,
                  minWidth: 74,
                  padding: "8px 8px",
                  borderRadius: 999,
                  border: sel ? "1px solid rgba(52,211,153,0.75)" : "1px solid rgba(255,255,255,0.12)",
                  background: sel
                    ? "linear-gradient(135deg, rgba(16,185,129,0.28), rgba(6,182,212,0.18))"
                    : "rgba(255,255,255,0.04)",
                  color: sel ? "#6ee7b7" : "#cbd5e1",
                  fontWeight: 900,
                  fontSize: 11,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  cursor: "pointer",
                }}
              >
                <Icon size={13} />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {!isSupport && renderCall && (
        <div style={{ padding: "0 12px 8px" }}>{renderCall(active.channel, active.id)}</div>
      )}

      <div style={{ minHeight: 0, overflow: "hidden", padding: isSupport ? 0 : "0 12px 16px" }}>
        {renderBody(active.channel, active.id)}
      </div>
    </div>
  );
}

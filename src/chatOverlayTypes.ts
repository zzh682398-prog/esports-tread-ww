export type ChatChannel = "tourney" | "team" | "support" | "mod";
export type DockSide = "left" | "right";
export type MediaKind = "none" | "image" | "audio" | "file";

export type ChatReplyRef = { id: string; sender: string; text: string };
export type SeenEntry = { key: string; name: string; at: number };

export type ChatMsg = {
  id: string;
  sender: string;
  senderKey: string;
  avatar?: string;
  role?: string;
  slotNo?: number;
  text?: string;
  mediaKind?: MediaKind;
  imgUrl?: string;
  thumbUrl?: string;
  audioUrl?: string;
  audioSec?: number;
  fileName?: string;
  fileUrl?: string;
  sizeKb?: number;
  replyTo?: ChatReplyRef;
  reactions?: Record<string, string[]>;
  pinned?: boolean;
  edited?: boolean;
  deleted?: boolean;
  deletedAt?: number;
  deletedBy?: string;
  deletedByName?: string;
  status?: "sending" | "sent" | "delivered" | "seen";
  seenBy?: string[];
  seenDetails?: Record<string, SeenEntry>;
  chatTheme?: string;
  at: number;
  pending?: boolean;
  failed?: boolean;
};

export type DockPos = { side: DockSide; y: number };

export type OverlayActive = {
  channel: ChatChannel;
  id: string;
  title: string;
  roomInfo?: string;
  tourneyId?: number;
};

export const ROLE_RING: Record<string, string> = {
  owner: "#fde047",
  moderator: "#38bdf8",
  host: "#39ff14",
  user: "rgba(57,255,20,0.45)",
};

export const tgNorm = (v?: string) => {
  const r = (v || "").trim().replace(/\s+/g, "");
  if (!r || /^(javascript|data|vbscript):/i.test(r)) return "";
  if (/^tg:\/\/resolve\?domain=/i.test(r)) {
    const u = r.split("domain=")[1]?.split("&")[0]?.replace(/^@/, "");
    return u ? `https://t.me/${u}` : "";
  }
  const s = r.replace(/^@/, "").replace(/^(https?:\/\/)?(www\.)?(telegram\.(me|dog)|t\.me)\//i, "");
  return s ? `https://t.me/${s.replace(/^\/+/, "")}` : "";
};
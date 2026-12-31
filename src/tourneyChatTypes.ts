export type TourneyRole = "owner" | "mod" | "host" | "member";
export type Reactions = Record<string, string[]>;
export type ReplyRef = { id: string; sender: string; text?: string };

export type MsgRow = { id: string; sender: string; uid?: string; avatar?: string; role?: TourneyRole; text?: string; imgUrl?: string; at?: number; deleted?: boolean; pinned?: boolean; replyTo?: ReplyRef; reactions?: Reactions };

export const EMOJIS = ["🔥", "❤️", "💀", "🐸"] as const;
export const isStaffRole = (r?: TourneyRole) => r === "owner" || r === "mod" || r === "host";
export const isPic = (v?: string) => Boolean(v && (/^https?:\/\//i.test(v) || v.startsWith("data:image/") || v.startsWith("blob:") || v.startsWith("/")));

export function downloadPhoto(url: string, name = "tourney-photo.jpg") {
  const a = document.createElement("a");
    a.href = url;
      a.download = name;
        a.target = "_blank";
          a.rel = "noopener noreferrer";
            document.body.appendChild(a);
              a.click();
                a.remove();
                }
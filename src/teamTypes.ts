export type PlayerRole = "IGL" | "Rusher" | "Sniper" | "Nader" | "Supporter" | "Sub";
export type TeamType = "Squad" | "Roster";
export const ROLES: PlayerRole[] = ["IGL", "Rusher", "Sniper", "Nader", "Supporter", "Sub"];

export type Member = {
  name: string;
  username: string;
  ign: string;
  uid: string;
  email?: string;
  bio: string;
  role: PlayerRole;
  isLeader?: boolean;
};

export type Team = {
  id: number;
  name: string;
  tag?: string;
  logo: string;
  type: TeamType;
  maxMembers?: number;
  bio: string;
  leader: string;
  leaderUid?: string;
  leaderEmail?: string;
  members: Member[];
  reqs: Member[];
  invites: string[];
};

const normId = (v?: unknown) => String(v || "").trim().toLowerCase();
const isRealUid = (v?: unknown) => {
  const s = String(v || "").trim();
  return Boolean(s && s !== "10000000");
};

export function sameTeamPerson(a: any, b: any): boolean {
  if (!a || !b) return false;
  const aEmail = normId(a.email);
  const bEmail = normId(b.email);
  if (aEmail && bEmail) return aEmail === bEmail;

  const aUid = isRealUid(a.uid) ? String(a.uid).trim() : "";
  const bUid = isRealUid(b.uid) ? String(b.uid).trim() : "";
  if (aUid && bUid) return aUid === bUid;

  const aUser = normId(a.username);
  const bUser = normId(b.username);
  if (aUser && bUser) return aUser === bUser;

  // Avoid cross-account name collisions when either side has unique account identity
  if (aEmail || bEmail || aUid || bUid || aUser || bUser) return false;

  return Boolean(normId(a.name) && normId(a.name) === normId(b.name));
}
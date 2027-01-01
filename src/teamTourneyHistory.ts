import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { OWNER_EMAIL } from "./modService";
import type { Member, Team } from "./teamTypes";

export type TeamTourneyPointRow = {
  rank: number;
  slotNo: number;
  teamName: string;
  teamLogo?: string;
  booyahs: number;
  posPts: number;
  kills: number;
  total: number;
};

export type TeamTourneyRecord = {
  id: string;
  tourneyId: number;
  teamKey: string;
  teamName: string;
  teamLogo?: string;
  title: string;
  mode?: string;
  tier?: string;
  host?: string;
  time?: string;
  status: string;
  roomId: string;
  roomPass: string;
  slotNo: number;
  maxSlots?: number;
  totalSlots?: number;
  entryFee: number;
  prizePool: string;
  prizeWon: number;
  netProfit: number;
  rank?: number;
  booyahs?: number;
  posPts?: number;
  kills?: number;
  totalPts?: number;
  pointRows: TeamTourneyPointRow[];
  players?: string[];
  leader?: string;
  refunded?: boolean;
  deletedFromTourney?: boolean;
  recordedAt: number;
  updatedAt: number;
  completedAt?: number;
};

export type ViewerIdentity = Omit<Partial<Member>, "role"> & {
  uid?: string;
  email?: string;
  role?: string;
};

export const TEAM_TOURNEY_HISTORY_COL = "teamTourneyHistory";

const norm = (s?: string) => String(s || "").trim().toLowerCase();

export function safeTeamKey(name?: string): string {
  const base = norm(name)
    .replace(/[^a-z0-9\u0980-\u09ff]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || "unknown_team";
}

export function buildTeamTourneyDocId(tourneyId: number | string, teamName: string): string {
  return `${String(tourneyId)}_${safeTeamKey(teamName)}`;
}

export function sameTeamMember(a?: ViewerIdentity | null, b?: ViewerIdentity | null): boolean {
  if (!a || !b) return false;
  if (a.uid && b.uid && norm(a.uid) === norm(b.uid)) return true;
  if (a.email && b.email && norm(a.email) === norm(b.email)) return true;
  if (a.username && b.username && norm(a.username) === norm(b.username)) return true;
  return Boolean(norm(a.name) && norm(a.name) === norm(b.name));
}

/**
 * Strictly allows ONLY joined members of this team and the Owner.
 * Mods, Admins, Hosts (unless joined in this team), and outsiders are denied.
 */
export function canViewTeamStatus(
  team: Team,
  viewer?: ViewerIdentity | null,
  isOwnerFlag?: boolean
): boolean {
  if (!viewer && !isOwnerFlag) return false;
  if (isOwnerFlag) return true;
  if (norm(viewer?.role) === "owner") return true;
  if (viewer?.email && norm(viewer.email) === norm(OWNER_EMAIL)) return true;
  const members = Array.isArray(team.members) ? team.members : [];
  return members.some((m) => sameTeamMember(m as ViewerIdentity, viewer));
}

type RawPoint = {
  slotNo?: number;
  teamName?: string;
  name?: string;
  teamLogo?: string;
  booyahs?: number;
  posPts?: number;
  placePts?: number;
  kills?: number;
  killPts?: number;
  totalOverride?: number | null;
  totalPts?: number;
  total?: number;
};

type TourneyLike = {
  id: number | string;
  title?: string;
  mode?: string;
  tier?: string;
  fee?: number;
  entryFee?: number | string;
  prize?: string | number;
  prizePool?: string | number;
  maxSlots?: number;
  totalSlots?: number;
  time?: string;
  roomId?: string;
  idRoom?: string;
  roomPass?: string;
  password?: string;
  pass?: string;
  host?: string;
  status?: string;
  completedAt?: number;
  slots?: Array<{
    slotNo?: number;
    teamName?: string;
    teamLogo?: string;
    leader?: string;
    paidFee?: number;
    players?: string[];
    prizeWon?: number;
  }>;
  pointRows?: RawPoint[];
  pointTable?: RawPoint[];
  points?: RawPoint[];
  pointConfig?: Record<string, any>;
};

function calcPointTotal(r: RawPoint): number {
  if (r.totalOverride !== null && r.totalOverride !== undefined && !Number.isNaN(Number(r.totalOverride))) {
    return Math.max(0, Number(r.totalOverride));
  }
  if (r.totalPts !== undefined || r.total !== undefined) {
    return Math.max(0, Number(r.totalPts ?? r.total ?? 0));
  }
  return Math.max(0, (Number(r.posPts ?? r.placePts) || 0) + (Number(r.kills ?? r.killPts) || 0));
}

export function buildSortedPointSnapshot(t: TourneyLike): TeamTourneyPointRow[] {
  const raw =
    Array.isArray(t.pointRows) && t.pointRows.length > 0
      ? t.pointRows
      : Array.isArray(t.pointTable) && t.pointTable.length > 0
        ? t.pointTable
        : Array.isArray(t.points) && t.points.length > 0
          ? t.points
          : [];

  return [...raw]
    .map((r) => ({
      slotNo: Number(r.slotNo) || 0,
      teamName: String(r.teamName || r.name || "Team").trim(),
      teamLogo: r.teamLogo || "",
      booyahs: Math.max(0, Number(r.booyahs) || 0),
      posPts: Math.max(0, Number(r.posPts ?? r.placePts) || 0),
      kills: Math.max(0, Number(r.kills ?? r.killPts) || 0),
      total: calcPointTotal(r),
    }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.booyahs - a.booyahs ||
        b.kills - a.kills ||
        (a.slotNo || 99) - (b.slotNo || 99)
    )
    .map((r, idx) => ({ ...r, rank: idx + 1 }));
}

function toNumFee(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, val);
  const digits = String(val ?? "").replace(/[^0-9.]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Permanently upserts lifetime tournament records for EVERY team in a tournament
 * (slots + point table). Never deletes previous records; preserves existing
 * roomId/roomPass/pointRows if the new payload has empty values.
 */
export async function syncTeamTourneySnapshot(
  t: TourneyLike,
  opts?: {
    statusOverride?: string;
    refunded?: boolean;
    deletedFromTourney?: boolean;
    completedAt?: number;
  }
): Promise<void> {
  const tourneyId = Number(t.id);
  if (!Number.isFinite(tourneyId) || tourneyId <= 0) return;

  const now = Date.now();
  const slots = Array.isArray(t.slots) ? t.slots : [];
  const pointSnapshot = buildSortedPointSnapshot(t);

  // Collect every unique team appearing in slots OR point table
  const teamKeys = new Map<string, string>(); // teamKey -> display teamName
  for (const s of slots) {
    const nm = String(s.teamName || "").trim();
    if (!nm) continue;
    const k = safeTeamKey(nm);
    if (!teamKeys.has(k)) teamKeys.set(k, nm);
  }
  for (const p of pointSnapshot) {
    const nm = String(p.teamName || "").trim();
    if (!nm) continue;
    const k = safeTeamKey(nm);
    if (!teamKeys.has(k)) teamKeys.set(k, nm);
  }

  if (teamKeys.size === 0) return;

  const rawRoomId = String(t.roomId || t.idRoom || "").trim();
  const rawRoomPass = String(t.roomPass || t.password || t.pass || "").trim();
  const rawPrizePool = String(t.prizePool ?? t.prize ?? "TBA");
  const status = opts?.statusOverride || t.status || "Open";

  await Promise.all(
    Array.from(teamKeys.entries()).map(async ([tKey, displayName]) => {
      const docId = `${tourneyId}_${tKey}`;
      const ref = doc(db, TEAM_TOURNEY_HISTORY_COL, docId);
      const prevSnap = await getDoc(ref).catch(() => null);
      const prev = prevSnap && prevSnap.exists() ? (prevSnap.data() as Partial<TeamTourneyRecord>) : null;

      const slot =
        slots.find((s) => safeTeamKey(s.teamName) === tKey) ||
        undefined;
      const ptRow =
        pointSnapshot.find((p) => safeTeamKey(p.teamName) === tKey) ||
        (slot?.slotNo ? pointSnapshot.find((p) => p.slotNo === slot.slotNo) : undefined);

      const finalEntryFee =
        slot && slot.paidFee !== undefined
          ? Math.max(0, Number(slot.paidFee) || 0)
          : prev?.entryFee !== undefined
            ? Math.max(0, Number(prev.entryFee) || 0)
            : toNumFee(t.fee ?? t.entryFee);

      const finalPrizeWon = Math.max(
        Number(slot?.prizeWon) || 0,
        Number(prev?.prizeWon) || 0
      );
      const isRefunded = Boolean(opts?.refunded || prev?.refunded);
      const netProfit = isRefunded ? finalPrizeWon : finalPrizeWon - finalEntryFee;

      const preservedRoomId = rawRoomId || prev?.roomId || "";
      const preservedRoomPass = rawRoomPass || prev?.roomPass || "";
      const preservedPoints =
        pointSnapshot.length > 0
          ? pointSnapshot
          : Array.isArray(prev?.pointRows)
            ? prev.pointRows
            : [];

      const record: TeamTourneyRecord = {
        id: docId,
        tourneyId,
        teamKey: tKey,
        teamName: slot?.teamName?.trim() || prev?.teamName || displayName,
        teamLogo: slot?.teamLogo || ptRow?.teamLogo || prev?.teamLogo || "",
        title: String(t.title || prev?.title || "Tournament"),
        mode: String(t.mode || prev?.mode || "Squad"),
        tier: String(t.tier || prev?.tier || "C"),
        host: String(t.host || prev?.host || ""),
        time: String(t.time || prev?.time || ""),
        status: opts?.statusOverride || (prev?.status === "Cancelled" && !opts?.deletedFromTourney ? "Cancelled" : status),
        roomId: preservedRoomId,
        roomPass: preservedRoomPass,
        slotNo: Number(slot?.slotNo || ptRow?.slotNo || prev?.slotNo || 0),
        maxSlots: Number(t.maxSlots || t.totalSlots || prev?.maxSlots || 0) || undefined,
        totalSlots: slots.length || Number(prev?.totalSlots || 0),
        entryFee: finalEntryFee,
        prizePool: rawPrizePool !== "TBA" ? rawPrizePool : prev?.prizePool || rawPrizePool,
        prizeWon: finalPrizeWon,
        netProfit,
        rank: ptRow?.rank ?? prev?.rank,
        booyahs: ptRow?.booyahs ?? prev?.booyahs,
        posPts: ptRow?.posPts ?? prev?.posPts,
        kills: ptRow?.kills ?? prev?.kills,
        totalPts: ptRow?.total ?? prev?.totalPts,
        pointRows: preservedPoints,
        players: Array.isArray(slot?.players) && slot.players.length > 0 ? slot.players : prev?.players || [],
        leader: slot?.leader || prev?.leader || "",
        refunded: isRefunded,
        deletedFromTourney: Boolean(opts?.deletedFromTourney || prev?.deletedFromTourney),
        recordedAt: prev?.recordedAt || now,
        updatedAt: now,
        completedAt:
          opts?.completedAt ||
          t.completedAt ||
          prev?.completedAt ||
          (status === "Completed" || status === "Cancelled" ? now : undefined),
      };

      // Strip undefined values for Firestore compatibility
      const cleanPayload = Object.fromEntries(
        Object.entries(record).filter(([, v]) => v !== undefined)
      );

      await setDoc(ref, cleanPayload, { merge: true }).catch(() => {});
    })
  );
}

/**
 * Fast single-team write right after joining a tournament slot.
 */
export async function syncSingleTeamRecordOnJoin(
  t: TourneyLike,
  slot: {
    slotNo: number;
    teamName: string;
    teamLogo?: string;
    leader: string;
    paidFee: number;
    players: string[];
  }
): Promise<void> {
  await syncTeamTourneySnapshot({
    ...t,
    slots: [...(Array.isArray(t.slots) ? t.slots : []), slot],
  });
}

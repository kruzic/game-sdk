/**
 * The postMessage protocol between a game (this SDK) and the Kružić host
 * (@kruzic/sdk-host on web and in the app). Both sides import it from here,
 * so a message one side sends and the other doesn't know fails to compile.
 */

/** Every request a game can send; the host answers each with a RESPONSE. */
export const MESSAGE_TYPES = [
  "GAME_READY",
  "IS_USER_SIGNED_IN",
  "GET_USER_DETAILS",
  "GET_USER_ID",
  "GET_ID_TOKEN",
  "GET_FRIENDS",
  "GET_FRIENDS_PRESENCE",
  "SET_RICH_PRESENCE",
  "GET_CAPABILITIES",
  "SET_JOINABLE",
  "OPEN_INVITE_DIALOG",
  "GET_PENDING_JOIN",
  "SET_GAMEPLAY_ACTIVE",
  "GET_ROOM",
  "REQUEST_SIGN_IN",
  "GET_USER_DATA",
  "SET_USER_DATA",
  "LIST_USER_DATA",
  "DELETE_USER_DATA",
  "GET_DATA_SCHEMA",
  "GET_LEADERBOARD",
  "GET_MY_RANK",
  "INCREMENT_DATA",
  "GET_THEME",
  "SHARE",
] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

export interface SDKMessage {
  type: MessageType;
  requestId: number;
  payload?: unknown;
}

/** Poruka koju platforma šalje igri bez zahteva (npr. JOIN, PAUSE). */
export interface SDKEvent {
  type: "EVENT";
  event: HostEventName;
  data?: unknown;
}

export type HostEventName = "JOIN" | "PAUSE" | "RESUME" | "FRIENDS_PRESENCE_CHANGED" | "ROOM_CHANGED";

/** Razlog pauze: otvoren meni, aplikacija u pozadini ili poziv preko igre. */
export type PauseReason = "menu" | "background" | "invite";

/** Mogućnosti platforme, za `supports()`. */
export type Capability = "friends" | "presence" | "presence-events" | "invites" | "events" | "room" | "theme" | "share";

/** Tema platforme (svetla ili tamna), za `getTheme()`. */
export type Theme = "light" | "dark";

/** Grupa (soba, lobi) u koju prijatelji mogu da uđu. */
export interface JoinableParty {
  /** ID sobe u vašoj igri, 1-64 znaka; niko ga ne vidi. */
  partyId: string;
  /** Broj igrača sada (najmanje 1). */
  size: number;
  /** Kapacitet, od `size` do 100. Kada je puna, platforma ne nudi poziv. */
  maxSize: number;
  /** Tajna koju dobija igra prijatelja kroz `onJoin`; 1-256 znakova, bez razmaka. */
  joinSecret: string;
  /** "invite" (podrazumevano): samo pozvani. "friends": i prijatelji bez poziva. */
  joinable?: "invite" | "friends";
}

/**
 * Soba: ljudi koji su zajedno na istom mestu van igre, npr. u istom Discord
 * glasovnom kanalu. Svi u sobi dobijaju isti `id`; koristite ga kao ključ
 * lobija na svom serveru i svi iz poziva su odmah zajedno.
 */
export interface Room {
  /** Isti za sve u sobi, dok soba traje. */
  id: string;
  /** Gde je soba: za sada samo Discord aktivnost. */
  platform: "discord";
  /** `id` ovog igrača u `players`. */
  you: string;
  /** Svi u sobi, i oni koji još nisu otvorili ovu igru. */
  players: RoomPlayer[];
}

export interface RoomPlayer {
  /** ID na platformi sobe (Discord ID), ne Kružić ID. */
  id: string;
  name: string;
  /** Adresa koju igra može da učita i unutar Discorda. */
  avatarUrl: string | null;
}

export interface SDKResponse {
  type: "RESPONSE";
  requestId: number;
  success: boolean;
  data?: unknown;
  error?: string;
}

export interface UserDetails {
  id: string;
  name: string | null;
  image: string | null;
}

/** Prijatelj igrača; `id` je isti ID igrača kao u getUserId() i `sub` tokena. */
export interface Friend {
  id: string;
  username: string | null;
  avatarUrl: string | null;
}

/** Status prijatelja; `details` je opis koji je igra postavila (setRichPresence). */
export interface FriendPresence {
  id: string;
  state: "online" | "in_game" | "away" | "offline";
  gameId: string | null;
  details: string | null;
}

export type SchemaFieldType = "string" | "number" | "json";

export interface SchemaField {
  apiName: string;
  type: SchemaFieldType;
  clientRead: boolean;
  clientWrite: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  publicId: number;
  username: string | null;
  tag: string | null;
  name: string;
  image: string | null;
  value: number;
  formattedValue: string;
}

export interface LeaderboardResult {
  entries: LeaderboardEntry[];
  total: number;
  userRank?: { rank: number; value: number; formattedValue: string } | null;
  fieldInfo: {
    apiName: string;
    displayName: string;
    displayTemplate: string | null;
    leaderboardSort: "asc" | "desc";
  };
}

export interface UserRankResult {
  rank: number;
  value: number;
  formattedValue: string;
}

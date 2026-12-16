export interface SDKMessage {
  type: string;
  requestId: number;
  payload?: unknown;
}

/** Poruka koju platforma šalje igri bez zahteva (npr. JOIN, PAUSE). */
export interface SDKEvent {
  type: "EVENT";
  event: HostEventName;
  data?: unknown;
}

export type HostEventName = "JOIN" | "PAUSE" | "RESUME" | "FRIENDS_PRESENCE_CHANGED";

/** Razlog pauze: otvoren meni, aplikacija u pozadini ili poziv preko igre. */
export type PauseReason = "menu" | "background" | "invite";

/** Mogućnosti platforme, za `supports()`. */
export type Capability = "friends" | "presence" | "presence-events" | "invites" | "events";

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

export type MessageType =
  | "GAME_READY"
  | "IS_USER_SIGNED_IN"
  | "GET_USER_DETAILS"
  | "GET_USER_ID"
  | "GET_ID_TOKEN"
  | "GET_FRIENDS"
  | "GET_FRIENDS_PRESENCE"
  | "SET_RICH_PRESENCE"
  | "GET_CAPABILITIES"
  | "SET_JOINABLE"
  | "OPEN_INVITE_DIALOG"
  | "GET_PENDING_JOIN"
  | "SET_GAMEPLAY_ACTIVE"
  | "GET_USER_DATA"
  | "SET_USER_DATA"
  | "LIST_USER_DATA"
  | "DELETE_USER_DATA"
  | "GET_DATA_SCHEMA"
  | "GET_LEADERBOARD"
  | "GET_MY_RANK"
  | "INCREMENT_DATA";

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

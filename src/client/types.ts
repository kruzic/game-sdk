export interface SDKMessage {
  type: string;
  requestId: number;
  payload?: unknown;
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

export interface KruzicServerOptions {
  apiKey: string;
  gameId: string;
  baseUrl?: string;
}

export interface UserDataResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ApiKeyValidation {
  valid: boolean;
  gameId?: string;
  developerId?: string;
  error?: string;
}

/**
 * Which player a request is about: `{ token }` from the client SDK's
 * `getIdToken()`, verified by Kružić. A bare user ID string still works but
 * is deprecated, because a player can send someone else's ID.
 */
export type Player = { token: string } | string;

export interface VerifyKruzicTokenOptions {
  /** Your game's Client ID (game settings, "Prijava preko Kružića"). */
  clientId: string;
  /** Defaults to https://www.kruzic.rs */
  issuer?: string;
}

export interface KruzicTokenClaims {
  /** The player's Kružić user ID. */
  sub: string;
  aud: string | string[];
  iss: string;
  exp: number;
  iat?: number;
  name?: string;
  picture?: string;
  /** Present on tokens from getIdToken(). */
  game_id?: string;
  [claim: string]: unknown;
}

import { createRemoteJWKSet, jwtVerify } from "jose";
import type {
  KruzicServerOptions,
  UserDataResponse,
  ApiKeyValidation,
  Player,
  KruzicTokenClaims,
  VerifyKruzicTokenOptions,
} from "./types";

export type {
  KruzicServerOptions,
  UserDataResponse,
  ApiKeyValidation,
  Player,
  KruzicTokenClaims,
  VerifyKruzicTokenOptions,
} from "./types";

const DEFAULT_BASE_URL = "https://www.kruzic.rs";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * Verify a token from the client SDK's `getIdToken()` (or an OAuth id_token
 * from "Sign in with Kružić"). Throws if the signature, issuer, audience or
 * expiry is wrong. No call to Kružić per request: the signing keys are
 * fetched once and cached.
 */
export async function verifyKruzicToken(
  token: string,
  options: VerifyKruzicTokenOptions
): Promise<KruzicTokenClaims> {
  const issuer = options.issuer ?? DEFAULT_BASE_URL;
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/api/auth/jwks`));
    jwksCache.set(issuer, jwks);
  }
  const { payload } = await jwtVerify(token, jwks, {
    issuer,
    audience: options.clientId,
  });
  if (!payload.sub) throw new Error("Token has no subject");
  return payload as KruzicTokenClaims;
}

/** The player's token goes in a header, keeping it out of URLs and logs. */
function playerHeaders(player: Player): Record<string, string> {
  return { "X-Player-Token": player.token };
}

export class KruzicServer {
  private apiKey: string;
  private gameId: string;
  private baseUrl: string;

  constructor(options: KruzicServerOptions) {
    this.apiKey = options.apiKey;
    this.gameId = options.gameId;
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}/api/v1/sdk${endpoint}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "X-Game-ID": this.gameId,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  /**
   * Validate the API key
   */
  async validateKey(): Promise<ApiKeyValidation> {
    return this.request<ApiKeyValidation>("/auth");
  }

  /**
   * Get a stored value for a player
   */
  async getUserData<T = unknown>(player: Player, key: string): Promise<T | null> {
    const query = new URLSearchParams({ key });
    const result = await this.request<UserDataResponse<T>>(`/data?${query}`, {
      headers: playerHeaders(player),
    });
    return result.data ?? null;
  }

  /**
   * Store a value for a player
   */
  async setUserData<T = unknown>(
    player: Player,
    key: string,
    value: T
  ): Promise<void> {
    await this.request<UserDataResponse>("/data", {
      method: "POST",
      headers: playerHeaders(player),
      body: JSON.stringify({ key, value }),
    });
  }

  /**
   * Delete a stored value for a player
   */
  async deleteUserData(player: Player, key: string): Promise<void> {
    const query = new URLSearchParams({ key });
    await this.request<UserDataResponse>(`/data?${query}`, {
      method: "DELETE",
      headers: playerHeaders(player),
    });
  }

  /**
   * List all stored keys for a player
   */
  async listUserData(player: Player): Promise<string[]> {
    const result = await this.request<UserDataResponse<string[]>>("/data/list", {
      headers: playerHeaders(player),
    });
    return result.data ?? [];
  }
}

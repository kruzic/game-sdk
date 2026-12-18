import type {
  SDKMessage,
  SDKResponse,
  UserDetails,
  Friend,
  FriendPresence,
  MessageType,
  SchemaField,
  LeaderboardResult,
  UserRankResult,
  SDKEvent,
  HostEventName,
  PauseReason,
  Capability,
  JoinableParty,
  Room,
  Theme,
} from "../protocol";

export type {
  PauseReason,
  Capability,
  JoinableParty,
  Room,
  RoomPlayer,
  UserDetails,
  Friend,
  FriendPresence,
  SchemaField,
  SchemaFieldType,
  LeaderboardEntry,
  LeaderboardResult,
  UserRankResult,
  Theme,
} from "../protocol";

export interface KruzicClientOptions {
  /** Uključuje dev mode - koristi localStorage umesto postMessage kada nije u iframe-u */
  devMode?: boolean;
  /** ID igre za localStorage ključeve u dev mode-u */
  gameId?: string;
}

export class KruzicClient {
  private requestId = 0;
  private pendingRequests = new Map<
    number,
    { resolve: (data: unknown) => void; reject: (error: Error) => void }
  >();
  private parentOrigin: string;
  private isIframe: boolean;
  private isWebView: boolean;
  private isEmbedded: boolean;
  private devMode: boolean;
  private presenceTimers = new Set<ReturnType<typeof setInterval>>();
  private gameId: string;
  private onWindowMessage = this.handleMessage.bind(this);
  private eventListeners = new Map<HostEventName, Set<(data: unknown) => void>>();
  private capabilities: Promise<Capability[]> | null = null;

  constructor(options: KruzicClientOptions = {}) {
    this.isIframe = typeof window !== "undefined" && window.parent !== window;
    this.isWebView = typeof window !== "undefined" && !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;
    this.isEmbedded = this.isIframe || this.isWebView;
    this.parentOrigin = "*"; // Host će ograničiti origin
    this.devMode = options.devMode ?? !this.isEmbedded;
    this.gameId = options.gameId ?? "dev-game";

    if (this.isEmbedded) {
      window.addEventListener("message", this.onWindowMessage);
    }

    if (this.devMode && !this.isEmbedded) {
      console.log("[Kružić SDK] Running in dev mode - using localStorage");
    }

    if (this.isWebView) {
      console.log("[Kružić SDK] Running in React Native WebView");
    }
  }

  private getStorageKey(key: string): string {
    return `kruzic_${this.gameId}_dev_${key}`;
  }

  private handleMessage(event: MessageEvent) {
    const msg = event.data as SDKResponse | SDKEvent | null;
    if (msg?.type === "EVENT") {
      this.emit(msg.event, msg.data);
      return;
    }
    const response = msg as SDKResponse;

    if (response.type !== "RESPONSE") return;

    const pending = this.pendingRequests.get(response.requestId);
    if (!pending) return;

    this.pendingRequests.delete(response.requestId);

    if (response.success) {
      pending.resolve(response.data);
    } else {
      pending.reject(new Error(response.error || "Unknown error"));
    }
  }

  private postToHost(message: SDKMessage): void {
    if (this.isWebView) {
      // React Native WebView
      (window as unknown as { ReactNativeWebView: { postMessage: (msg: string) => void } }).ReactNativeWebView.postMessage(JSON.stringify(message));
    } else if (this.isIframe) {
      // Browser iframe
      window.parent.postMessage(message, this.parentOrigin);
    }
  }

  private send<T = unknown>(type: MessageType, payload?: unknown, timeoutMs = 10_000): Promise<T> {
    // Bez embedding-a i dev mode-a, ne šaljemo poruke
    if (!this.isEmbedded && !this.devMode) {
      return Promise.reject(new Error("SDK must be used within Kružić iframe or WebView"));
    }

    // Dev mode - obrađuje se lokalno, poruka nije potrebna
    if (this.devMode && !this.isEmbedded) {
      return Promise.reject(new Error("Use dev mode methods directly"));
    }

    return new Promise((resolve, reject) => {
      const id = ++this.requestId;

      // The timer is cleared on reply, so a long timeout (SHARE) never holds the page or a test open
      const timer = setTimeout(() => {
        if (this.pendingRequests.delete(id)) reject(new Error(`Request timeout: ${type}`));
      }, timeoutMs);
      this.pendingRequests.set(id, {
        resolve: (data: unknown) => { clearTimeout(timer); (resolve as (data: unknown) => void)(data); },
        reject: (err: Error) => { clearTimeout(timer); reject(err); },
      });

      const message: SDKMessage = {
        type,
        requestId: id,
        payload,
      };

      this.postToHost(message);
    });
  }

  /**
   * Obaveštava platformu da je igra učitana i spremna.
   */
  ready(): void {
    if (!this.isEmbedded) {
      if (this.devMode) {
        console.log("[Kružić SDK] Game ready (dev mode)");
      }
      return;
    }

    const message: SDKMessage = {
      type: "GAME_READY",
      requestId: ++this.requestId,
    };

    this.postToHost(message);
  }

  /**
   * Proverava da li je korisnik prijavljen.
   */
  async isSignedIn(): Promise<boolean> {
    if (this.devMode && !this.isEmbedded) {
      // U dev mode-u uvek vraća true za testiranje
      return true;
    }
    const result = await this.send<{ signedIn: boolean }>("IS_USER_SIGNED_IN");
    return result.signedIn;
  }

  /**
   * Vraća detalje o trenutnom korisniku (ako je prijavljen).
   */
  async getUserDetails(): Promise<UserDetails | null> {
    if (this.devMode && !this.isEmbedded) {
      return {
        id: "dev-user",
        name: "Dev User",
        image: null,
      };
    }
    return this.send<UserDetails | null>("GET_USER_DETAILS");
  }

  /**
   * Vraća ID trenutnog korisnika. Ovo je identifikator, ne dokaz identiteta:
   * za server vaše igre koristite getIdToken().
   */
  async getUserId(): Promise<string | null> {
    if (this.devMode && !this.isEmbedded) {
      return "dev-user";
    }
    const result = await this.send<{ userId: string | null }>("GET_USER_ID");
    return result.userId;
  }

  /**
   * Vraća potpisan token (JWT) prijavljenog igrača za server vaše igre,
   * ili null za goste. Token važi 10 minuta; server ga proverava sa
   * `verifyKruzicToken` iz `@kruzic/game-sdk/server`.
   */
  async getIdToken(): Promise<string | null> {
    if (this.devMode && !this.isEmbedded) {
      // Nema potpisanog tokena van platforme; koristite `kruzic dev`.
      return null;
    }
    const result = await this.send<{ token: string | null }>("GET_ID_TOKEN");
    return result.token;
  }

  /**
   * Vraća prijatelje prijavljenog igrača, ili praznu listu za goste.
   * Igre ne mogu slati zahteve za prijateljstvo; to ostaje na platformi.
   */
  async getFriends(): Promise<Friend[]> {
    if (this.devMode && !this.isEmbedded) {
      return [];
    }
    return this.send<Friend[]>("GET_FRIENDS");
  }

  /**
   * Opis statusa koji prijatelji vide pored naziva igre ("Dan 12 · Niš").
   * Najviše 64 znaka; `null` briše opis. Briše se i kada igrač zatvori igru.
   */
  async setRichPresence(text: string | null): Promise<void> {
    if (this.devMode && !this.isEmbedded) {
      return;
    }
    await this.send("SET_RICH_PRESENCE", { text });
  }

  /** Status svih prijatelja prijavljenog igrača; prazna lista za goste. */
  async getFriendsPresence(): Promise<FriendPresence[]> {
    if (this.devMode && !this.isEmbedded) {
      return [];
    }
    return this.send<FriendPresence[]>("GET_FRIENDS_PRESENCE");
  }

  /** Prijatelji koji upravo igraju ovu igru. */
  async getFriendsInThisGame(): Promise<FriendPresence[]> {
    if (this.devMode && !this.isEmbedded) {
      return [];
    }
    return this.send<FriendPresence[]>("GET_FRIENDS_PRESENCE", {
      thisGame: true,
    });
  }

  /**
   * Poziva `callback` sa celom listom kada se status nekog prijatelja promeni.
   * Kada platforma sama javlja promene, igra ih samo sluša; inače se
   * proverava na 30 sekundi. Vraća funkciju koja prekida praćenje.
   */
  onFriendsPresenceChange(
    callback: (friends: FriendPresence[]) => void,
  ): () => void {
    let stopped = false;
    let stop = () => {
      stopped = true;
    };
    this.supports("presence-events").then((pushed) => {
      if (stopped) return;
      stop = pushed
        ? this.watchPresenceEvents(callback)
        : this.pollPresence(callback);
    });
    return () => stop();
  }

  private watchPresenceEvents(callback: (friends: FriendPresence[]) => void) {
    this.getFriendsPresence().then(callback).catch(() => {});
    return this.listen("FRIENDS_PRESENCE_CHANGED", (data) =>
      callback(data as FriendPresence[]),
    );
  }

  private pollPresence(callback: (friends: FriendPresence[]) => void) {
    let last: string | null = null;
    const check = () =>
      this.getFriendsPresence()
        .then((list) => {
          const key = JSON.stringify(list);
          if (key !== last) {
            last = key;
            callback(list);
          }
        })
        .catch(() => {});
    check();
    const timer = setInterval(check, 30_000);
    this.presenceTimers.add(timer);
    return () => {
      clearInterval(timer);
      this.presenceTimers.delete(timer);
    };
  }

  private emit(event: HostEventName, data?: unknown) {
    for (const cb of this.eventListeners.get(event) ?? []) {
      try {
        cb(data);
      } catch (error) {
        console.error(`[Kružić SDK] ${event} handler failed:`, error);
      }
    }
  }

  private listen(event: HostEventName, cb: (data: unknown) => void): () => void {
    let set = this.eventListeners.get(event);
    if (!set) this.eventListeners.set(event, (set = new Set()));
    set.add(cb);
    return () => set.delete(cb);
  }

  /**
   * Da li platforma na kojoj igra radi podržava funkciju. Starije verzije
   * aplikacije ne znaju za pozive; sakrijte svoje dugme kada vrati false.
   */
  async supports(feature: Capability): Promise<boolean> {
    if (this.devMode && !this.isEmbedded) return true;
    this.capabilities ??= this.send<Capability[]>("GET_CAPABILITIES").catch(() => []);
    return (await this.capabilities).includes(feature);
  }

  /**
   * Objavljuje da je igrač u grupi u koju prijatelji mogu da uđu. Pozovite
   * ponovo kada se promeni broj igrača ili tajna; `null` zatvara grupu.
   * Za goste ne radi ništa.
   */
  async setJoinable(party: JoinableParty | null): Promise<void> {
    if (this.devMode && !this.isEmbedded) {
      console.log("[Kružić SDK] setJoinable (dev mode)", party);
      return;
    }
    await this.send("SET_JOINABLE", { party });
  }

  /**
   * Otvara listu prijatelja platforme za slanje poziva. Vraća samo koliko
   * je prijatelja pozvano. Igra nikada ne šalje pozive sama.
   */
  async openInviteDialog(): Promise<{ invited: number }> {
    if (this.devMode && !this.isEmbedded) return { invited: 0 };
    // Igrač bira prijatelje koliko god mu treba
    return this.send<{ invited: number }>("OPEN_INVITE_DIALOG", undefined, 10 * 60_000);
  }

  /**
   * Poziva `callback` sa tajnom grupe kada igrač prihvati poziv ili uđe kod
   * prijatelja, uključujući poziv kojim je igra pokrenuta. Vraća funkciju
   * koja prekida praćenje.
   */
  onJoin(callback: (joinSecret: string) => void): () => void {
    const off = this.listen("JOIN", (data) => callback((data as { joinSecret: string }).joinSecret));
    if (this.isEmbedded) {
      // Poziv koji je pokrenuo igru čeka dok igra ne počne da sluša
      this.send<{ joinSecret: string } | null>("GET_PENDING_JOIN")
        .then((pending) => pending && this.emit("JOIN", pending))
        .catch(() => {});
    }
    return off;
  }

  /** Platforma je prekrila igru (meni, pozadina, poziv): pauzirajte i utišajte. */
  onPause(callback: (reason: PauseReason) => void): () => void {
    return this.listen("PAUSE", (data) => callback((data as { reason: PauseReason }).reason));
  }

  /** Igra je ponovo vidljiva. */
  onResume(callback: () => void): () => void {
    return this.listen("RESUME", () => callback());
  }

  /**
   * Javite kada runda traje (true) i kada je gotova (false). Dok traje,
   * platforma ne prekriva igru pozivima i obaveštenjima; čuva ih za kraj.
   */
  async setGameplayActive(active: boolean): Promise<void> {
    if (this.devMode && !this.isEmbedded) return;
    await this.send("SET_GAMEPLAY_ACTIVE", { active }).catch(() => {});
  }

  /**
   * Soba u kojoj je igrač (npr. Discord glasovni kanal), ili null kada nije
   * u sobi. Svi u sobi dobijaju isti `room.id`: koristite ga kao lobi.
   */
  async getRoom(): Promise<Room | null> {
    if (!this.isEmbedded) return null;
    return this.send<Room | null>("GET_ROOM").catch(() => null);
  }

  /** Poziva `callback` kada neko uđe u sobu ili izađe iz nje. */
  onRoomChange(callback: (room: Room | null) => void): () => void {
    return this.listen("ROOM_CHANGED", (data) => callback((data as Room | null) ?? null));
  }

  /** Samo za dev mode: ponaša se kao da je igrač prihvatio poziv. */
  simulateJoin(joinSecret: string): void {
    if (this.isEmbedded) return;
    this.emit("JOIN", { joinSecret });
  }

  /**
   * Vraća sačuvanu vrednost za trenutnog korisnika.
   */
  async getData<T = unknown>(key: string): Promise<T | null> {
    if (this.devMode && !this.isEmbedded) {
      const storageKey = this.getStorageKey(key);
      const value = localStorage.getItem(storageKey);
      if (!value) return null;
      try {
        return JSON.parse(value) as T;
      } catch {
        return value as T;
      }
    }
    return this.send<T | null>("GET_USER_DATA", { key });
  }

  /**
   * Čuva vrednost za trenutnog korisnika.
   */
  async setData<T = unknown>(key: string, value: T): Promise<void> {
    if (this.devMode && !this.isEmbedded) {
      const storageKey = this.getStorageKey(key);
      localStorage.setItem(storageKey, JSON.stringify(value));
      return;
    }
    await this.send("SET_USER_DATA", { key, value });
  }

  /**
   * Briše sačuvanu vrednost za trenutnog korisnika.
   */
  async deleteData(key: string): Promise<void> {
    if (this.devMode && !this.isEmbedded) {
      const storageKey = this.getStorageKey(key);
      localStorage.removeItem(storageKey);
      return;
    }
    await this.send("DELETE_USER_DATA", { key });
  }

  /**
   * Vraća listu svih sačuvanih ključeva za trenutnog korisnika.
   */
  async listData(): Promise<string[]> {
    if (this.devMode && !this.isEmbedded) {
      const prefix = this.getStorageKey("");
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix)) {
          keys.push(key.slice(prefix.length));
        }
      }
      return keys;
    }
    return this.send<string[]>("LIST_USER_DATA");
  }

  /**
   * Vraća data schema za ovu igru.
   * Vraća null ako schema nije definisana.
   */
  async getDataSchema(): Promise<SchemaField[] | null> {
    if (this.devMode && !this.isEmbedded) {
      this.devWarn("schema", "šema postoji samo na platformi; u dev mode-u getDataSchema() vraća null.");
      return null;
    }
    return this.send<SchemaField[] | null>("GET_DATA_SCHEMA");
  }

  /**
   * Vraća leaderboard unose za dato polje.
   * @param field API naziv polja
   * @param options Opcije za paginaciju
   */
  async getLeaderboard(
    field: string,
    options?: { limit?: number; offset?: number }
  ): Promise<LeaderboardResult | null> {
    if (this.devMode && !this.isEmbedded) return this.devLeaderboard(field);
    return this.send<LeaderboardResult | null>("GET_LEADERBOARD", {
      field,
      limit: options?.limit,
      offset: options?.offset,
    });
  }

  /**
   * Vraća rang trenutnog korisnika za dato leaderboard polje.
   * @param field API naziv polja
   */
  async getMyRank(field: string): Promise<UserRankResult | null> {
    if (this.devMode && !this.isEmbedded) return this.devLeaderboard(field).userRank ?? null;
    return this.send<UserRankResult | null>("GET_MY_RANK", { field });
  }

  /**
   * Atomski inkrementira numeričku vrednost za trenutnog korisnika.
   * @param key Ključ podatka za increment
   * @param delta Vrednost za dodavanje (može biti negativna)
   */
  async increment(key: string, delta: number = 1): Promise<void> {
    if (this.devMode && !this.isEmbedded) {
      const storageKey = this.getStorageKey(key);
      const current = localStorage.getItem(storageKey);
      const currentValue = current ? JSON.parse(current) : 0;
      const newValue = (typeof currentValue === "number" ? currentValue : 0) + delta;
      localStorage.setItem(storageKey, JSON.stringify(newValue));
      return;
    }
    await this.send("INCREMENT_DATA", { key, delta });
  }

  /**
   * Tema platforme ("light" ili "dark"), da igra izgleda kao sajt ili aplikacija oko nje.
   * Na starijim verzijama platforme i u dev mode-u vraća temu sistema.
   */
  async getTheme(): Promise<Theme> {
    const system: Theme =
      typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    if ((this.devMode && !this.isEmbedded) || !(await this.supports("theme"))) return system;
    return (await this.send<Theme | null>("GET_THEME").catch(() => null)) ?? system;
  }

  /**
   * Deli tekst (npr. rezultat dana) preko menija za deljenje na telefonu, ili ga kopira.
   * Vraća false ako ni deljenje ni kopiranje nije bilo moguće, da igra prikaže tekst za ručno kopiranje.
   */
  async share(text: string): Promise<boolean> {
    if (this.isEmbedded && (await this.supports("share"))) {
      return (await this.send<boolean>("SHARE", { text }, 120_000).catch(() => false)) === true;
    }
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ text });
        return true;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return true;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  // Dev mode: a board with only the dev player, from the value saved under `field`
  private devLeaderboard(field: string): LeaderboardResult {
    this.devWarn("leaderboard", "rang lista u dev mode-u sadrži samo vas; pravu vidite na platformi.");
    const raw = localStorage.getItem(this.getStorageKey(field));
    const value = raw === null ? NaN : Number(JSON.parse(raw));
    const fieldInfo = { apiName: field, displayName: field, displayTemplate: null, leaderboardSort: "desc" as const };
    if (!Number.isFinite(value)) return { entries: [], total: 0, userRank: null, fieldInfo };
    const formattedValue = value.toLocaleString("sr-Latn-RS");
    return {
      entries: [{ rank: 1, publicId: 0, username: "dev-user", tag: null, name: "Dev korisnik", image: null, value, formattedValue }],
      total: 1,
      userRank: { rank: 1, value, formattedValue },
      fieldInfo,
    };
  }

  private devWarned = new Set<string>();
  private devWarn(key: string, message: string): void {
    if (this.devWarned.has(key)) return;
    this.devWarned.add(key);
    console.warn(`[Kružić SDK] Dev mode: ${message}`);
  }

  /**
   * Čisti event listener-e.
   */
  destroy(): void {
    for (const timer of this.presenceTimers) clearInterval(timer);
    this.presenceTimers.clear();
    window.removeEventListener("message", this.onWindowMessage);
    this.eventListeners.clear();
    this.pendingRequests.clear();
  }
}

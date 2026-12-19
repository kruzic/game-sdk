# @kruzic/game-sdk

> **Ovaj repozitorijum se više ne održava.** SDK se od decembra 2026. razvija zajedno sa platformom, pa ovde više nema novih verzija i odavde se ništa ne objavljuje. Najnovija verzija je na npm-u ([`@kruzic/game-sdk`](https://www.npmjs.com/package/@kruzic/game-sdk)), a dokumentacija na [support.kruzic.rs](https://support.kruzic.rs). Ovaj tekst ispod opisuje staru verziju.

[![npm version](https://img.shields.io/npm/v/@kruzic/game-sdk.svg)](https://www.npmjs.com/package/@kruzic/game-sdk)

SDK za pravljenje igara na [Kružić](https://kruzic.rs) platformi.

> **Demo projekat:** Pogledaj [sdk-demo](https://github.com/kruzic/sdk-demo) za kompletan primer korišćenja SDK-a.

## Instalacija

```bash
npm install @kruzic/game-sdk
```

## Brzi početak

```typescript
import { KruzicClient } from "@kruzic/game-sdk/client";

const sdk = new KruzicClient();

// Obavesti platformu da je igra spremna
sdk.ready();

// Proveri da li je korisnik prijavljen
const prijavljen = await sdk.isSignedIn();

// Dobij podatke o korisniku
const korisnik = await sdk.getUserDetails();
console.log(korisnik?.name);

// Sačuvaj podatke
await sdk.setData("highscore", 1000);

// Učitaj podatke
const highscore = await sdk.getData("highscore");
```

## Client API

Klijentski SDK se koristi u igrama koje se pokreću unutar Kružić iframe-a.

### `new KruzicClient(options?)`

Kreiraj novi SDK klijent.

```typescript
const sdk = new KruzicClient({
  devMode: true,  // Koristi localStorage za lokalni razvoj
  gameId: "moja-igra"  // Koristi se za localStorage ključeve u dev modu
});
```

### `sdk.ready()`

Obaveštava platformu da je igra učitana i spremna. Pozovi ovu funkciju kada se igra inicijalizuje.

### `sdk.isSignedIn(): Promise<boolean>`

Proverava da li je korisnik prijavljen.

### `sdk.getUserId(): Promise<string | null>`

Vraća ID korisnika. Vraća `null` za goste.

### `sdk.getUserDetails(): Promise<UserDetails | null>`

Vraća detalje o korisniku uključujući ime i sliku profila.

```typescript
interface UserDetails {
  id: string;
  name: string | null;
  image: string | null;
}
```

### `sdk.getData<T>(key: string): Promise<T | null>`

Učitava sačuvanu vrednost za trenutnog korisnika.

### `sdk.setData<T>(key: string, value: T): Promise<void>`

Čuva vrednost za trenutnog korisnika. Vrednost može biti bilo koji JSON-serializabilan tip.

### `sdk.deleteData(key: string): Promise<void>`

Briše sačuvanu vrednost.

### `sdk.listData(): Promise<string[]>`

Vraća listu svih sačuvanih ključeva za trenutnog korisnika.

### `sdk.destroy()`

Čisti event listenere. Pozovi kada uništavaš igru.

## Pozivi prijatelja

Igra objavljuje da je igrač u grupi; platforma crta listu prijatelja, šalje
poziv (push i baner, važi 5 minuta) i igri prijatelja predaje tajnu grupe.
Igra nikada ne šalje pozive sama i ne saznaje ko je odbio.

```ts
if (await sdk.supports("invites")) showInviteButton();

await sdk.setJoinable({ partyId: room.id, size: 1, maxSize: 4, joinSecret: room.code });
inviteButton.onclick = () => sdk.openInviteDialog();

// Radi i kada je igra pokrenuta iz poziva: platforma čuva poziv dok ne počnete da slušate
sdk.onJoin((joinSecret) => joinRoom(joinSecret));

sdk.onPause(() => game.pause());   // meni, pozadina ili poziv preko igre
sdk.onResume(() => game.resume());
```

- `joinable: "friends"` dozvoljava prijateljima da uđu i bez poziva ("Pridružite se").
- Tajnu vidi svako koga pozovete: neka bude kod sobe, ne ključ. Neka server
  igre proveri i `getIdToken()` igrača koji ulazi.
- Pozovite `setJoinable` ponovo kada se promeni broj igrača; `null` zatvara grupu.
- U dev mode-u `sdk.simulateJoin("kod")` poziva vaš `onJoin`.
- `sdk.setGameplayActive(true)` dok runda traje: platforma čuva pozive i
  obaveštenja za kraj runde (`false`).

## Dev Mode

Kada razvijaš lokalno (van Kružić iframe-a), SDK automatski prelazi u dev mode:

- Koristi `localStorage` umesto postMessage komunikacije
- Simulira prijavljenog korisnika sa ID-jem "dev-user"
- Sve metode rade normalno za testiranje

Možeš i eksplicitno uključiti dev mode:

```typescript
const sdk = new KruzicClient({ devMode: true });
```

## Server API

Za igre sa backend serverom, koristi server SDK za pristup podacima preko REST API-ja.

```typescript
import { KruzicServer } from "@kruzic/game-sdk/server";

const sdk = new KruzicServer({
  apiKey: process.env.KRUZIC_API_KEY,
  gameId: "id-tvoje-igre"
});

// token šalje klijent: await kruzic.getIdToken()
const player = { token };

// Dobij podatke korisnika
const data = await sdk.getUserData(player, "highscore");

// Sačuvaj podatke korisnika
await sdk.setUserData(player, "highscore", 1000);
```

Server igre može i sam da proveri ko je igrač, bez poziva Kružiću:

```typescript
import { verifyKruzicToken } from "@kruzic/game-sdk/server";

const claims = await verifyKruzicToken(token, { clientId: process.env.KRUZIC_CLIENT_ID });
// claims.sub je ID igrača; baca grešku ako token nije važeći
```

## Primer: Čuvanje napretka

```typescript
import { KruzicClient } from "@kruzic/game-sdk/client";

const sdk = new KruzicClient();

interface GameProgress {
  level: number;
  coins: number;
  achievements: string[];
}

async function ucitajNapredak(): Promise<GameProgress> {
  const sacuvano = await sdk.getData<GameProgress>("progress");
  return sacuvano ?? { level: 1, coins: 0, achievements: [] };
}

async function sacuvajNapredak(napredak: GameProgress) {
  await sdk.setData("progress", napredak);
}

// Na početku igre
sdk.ready();
const napredak = await ucitajNapredak();

// Posle završenog nivoa
napredak.level++;
napredak.coins += 100;
await sacuvajNapredak(napredak);
```

## Čuvanje podataka

- **Prijavljeni korisnici**: Podaci se čuvaju na Kružić serverima i sinhronizuju između uređaja
- **Gosti**: Podaci se čuvaju u localStorage browsera

## TypeScript podrška

Ovaj paket uključuje TypeScript definicije. Sve metode su potpuno tipizirane.

## Licenca

MIT

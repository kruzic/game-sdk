# @kruzic/game-sdk

[![npm version](https://img.shields.io/npm/v/@kruzic/game-sdk.svg)](https://www.npmjs.com/package/@kruzic/game-sdk)

SDK za igre na [Kružiću](https://www.kruzic.rs): prijava igrača, čuvanje napretka, rang liste,
prijatelji, pozivi i deljenje rezultata. Igra radi u iframe-u na sajtu i u WebView-u u aplikaciji;
SDK razgovara sa platformom preko `postMessage`.

- Cela dokumentacija: [support.kruzic.rs/developeri/sdk/klijent](https://support.kruzic.rs/developeri/sdk/klijent/)
- Za AI agente, sve na jednom mestu: [support.kruzic.rs/llms.txt](https://support.kruzic.rs/llms.txt)
- Primer igre: [kruzic/sdk-demo](https://github.com/kruzic/sdk-demo)

## Od nule do objavljene igre

```bash
npx @kruzic/cli init moja-igra     # šablon: Vite + SDK + kruzic.json
cd moja-igra && npm install
npm run dev                         # SDK u dev mode-u (localStorage, "dev-user")
npx @kruzic/cli login               # ili KRUZIC_TOKEN iz Podešavanja na kruzic.rs
npx @kruzic/cli create "Moja igra"  # pravi igru na platformi i upisuje njen ID u kruzic.json
npm run build && npx @kruzic/cli deploy
```

## Brzi početak

```ts
import { KruzicClient } from "@kruzic/game-sdk/client";

const sdk = new KruzicClient({ gameId: "moja-igra" }); // gameId služi samo za ključeve u dev mode-u

const napredak = (await sdk.getData<{ nivo: number }>("napredak")) ?? { nivo: 1 };
sdk.ready(); // posle učitavanja: platforma skida ekran za učitavanje

await sdk.setData("napredak", { nivo: 2 });
await sdk.setData("najboljiRezultat", 1200); // broj: može na rang listu i u „Vaš napredak“
```

## API (`@kruzic/game-sdk/client`)

Sve metode su asinhrone osim `ready`, `on*` i `destroy`. Za goste (neprijavljene igrače) metode za
prijatelje vraćaju prazne liste, a podaci se čuvaju lokalno i prenose na nalog kada se igrač prijavi.

| Metoda | Vraća | Napomena |
|---|---|---|
| `ready()` | `void` | Pozovite kada je igra spremna za igranje. |
| `isSignedIn()` | `boolean` | |
| `getUserId()` | `string \| null` | Identifikator, ne dokaz identiteta. |
| `getUserDetails()` | `{ id, name, image } \| null` | |
| `getIdToken()` | `string \| null` | Potpisan JWT za vaš server, važi 10 minuta. |
| `getData<T>(key)` | `T \| null` | Do 1 KB po vrednosti, JSON. |
| `setData(key, value)` | `void` | |
| `increment(key, delta = 1)` | `void` | Atomski, za brojače. |
| `deleteData(key)` / `listData()` | `void` / `string[]` | |
| `getDataSchema()` | `SchemaField[] \| null` | Polja koja ste definisali za igru. |
| `getLeaderboard(field, { limit, offset })` | `LeaderboardResult \| null` | Samo za polja sa uključenom rang listom. |
| `getMyRank(field)` | `{ rank, value, formattedValue } \| null` | |
| `share(text)` | `boolean` | Meni za deljenje na telefonu, inače kopira. `false` = prikažite tekst za ručno kopiranje. |
| `getTheme()` | `"light" \| "dark"` | Tema platforme; na starijim verzijama tema sistema. |
| `getRoom()` / `onRoomChange(cb)` | `Room \| null` | Ljudi u istom Discord pozivu (`null` van Discorda). |
| `supports(feature)` | `boolean` | `"friends"`, `"presence"`, `"invites"`, `"events"`, `"room"`, `"theme"`, `"share"`. |
| `getFriends()` | `Friend[]` | |
| `getFriendsPresence()` / `getFriendsInThisGame()` | `FriendPresence[]` | |
| `onFriendsPresenceChange(cb)` | funkcija za odjavu | |
| `setRichPresence(text \| null)` | `void` | Do 64 znaka, npr. „Nivo 12“. |
| `setJoinable(party \| null)` / `openInviteDialog()` | `void` / `{ invited }` | Pozivi prijatelja, ispod. |
| `onJoin(cb)` / `onPause(cb)` / `onResume(cb)` | funkcija za odjavu | |
| `setGameplayActive(active)` | `void` | Dok traje runda, platforma odlaže obaveštenja. |
| `destroy()` | `void` | Uklanja listenere. |

### Šta se vidi na stranici igre i na rang listi

Platforma ne zna šta znače vaši ključevi dok ih ne opišete u šemi igre. Polje tipa `number`
označeno kao javno (`isPublic`) pojavljuje se igraču u „Vaš napredak“ na stranici igre; uz
uključenu rang listu dobija i mesto („#12 od 340“). Šemu podesite u kontrolnoj tabli ili iz terminala:

```bash
npx @kruzic/cli sdk schema add najboljiRezultat number --name "Najbolji rezultat" --public --leaderboard desc
```

### Pozivi prijatelja

Igra objavljuje da je igrač u grupi; platforma crta listu prijatelja, šalje poziv (push i baner,
važi 5 minuta) i igri prijatelja predaje tajnu grupe. Igra nikada ne šalje pozive sama.

```ts
if (await sdk.supports("invites")) showInviteButton();

await sdk.setJoinable({ partyId: room.id, size: 1, maxSize: 4, joinSecret: room.code });
inviteButton.onclick = () => sdk.openInviteDialog();

// Radi i kada je igra pokrenuta iz poziva: platforma čuva poziv dok ne počnete da slušate
sdk.onJoin((joinSecret) => joinRoom(joinSecret));
sdk.onPause(() => game.pause()); // meni, pozadina ili poziv preko igre
sdk.onResume(() => game.resume());
```

- `joinable: "friends"` dozvoljava prijateljima da uđu i bez poziva.
- Tajnu vidi svako koga pozovete: neka bude kod sobe, ne ključ. Server igre neka proveri i
  `getIdToken()` igrača koji ulazi.
- Pozovite `setJoinable` ponovo kada se promeni broj igrača; `null` zatvara grupu.

## Discord poziv

U Kružić Discord aktivnosti svi u glasovnom kanalu su u istoj sobi:

```ts
const room = await sdk.getRoom(); // null van Discorda
if (room) joinLobby(room.id);     // isti id za sve u pozivu
sdk.onRoomChange((room) => showPlayers(room?.players ?? []));
```

Serveri navedeni u podešavanjima igre rade i u Discordu, bez izmena u igri.

## Dev mode

Van Kružića (npr. `npm run dev` u pretraživaču) SDK sam prelazi u dev mode:

- podaci idu u `localStorage`, igrač je prijavljen kao `dev-user`;
- rang lista sadrži samo vas, sa vrednošću sačuvanom pod tim ključem;
- `getDataSchema()` vraća `null`, `supports()` vraća `true`, `simulateJoin("kod")` poziva vaš `onJoin`;
- sve što dev mode samo glumi, SDK jednom napiše u konzoli.

Za proveru u okruženju nalik platformi, sa logom svih poruka: `npm run build && npx @kruzic/cli dev`.

## Server API (`@kruzic/game-sdk/server`)

```ts
import { KruzicServer, verifyKruzicToken } from "@kruzic/game-sdk/server";

const sdk = new KruzicServer({ apiKey: process.env.KRUZIC_API_KEY, gameId: "moja-igra" });
const player = { token }; // token šalje igra: await sdk.getIdToken()
await sdk.setUserData(player, "najboljiRezultat", 1000);

// Ili proverite igrača bez poziva Kružiću:
const claims = await verifyKruzicToken(token, { clientId: process.env.KRUZIC_CLIENT_ID });
```

## Za AI agente

- Uvezite iz `@kruzic/game-sdk/client` u igri, iz `@kruzic/game-sdk/server` samo na serveru.
- Tipovi u `dist/client/index.d.ts` imaju opis svake metode.
- Igru na platformi pravi i objavljuje `@kruzic/cli` (`create`, `deploy`), sa `KRUZIC_TOKEN` u okruženju,
  bez pretraživača. `npx @kruzic/cli --help` izlistava sve komande.
- Build mora da radi iz bilo kog foldera (Vite: `base: "./"`).

## Licenca

MIT

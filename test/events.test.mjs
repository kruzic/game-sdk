import assert from "node:assert/strict";

// Minimal iframe: the game's window with a parent that answers requests.
const listeners = [];
const sent = [];
let reply = () => undefined;
const parent = {
  postMessage(msg) {
    sent.push(msg);
    const r = reply(msg);
    if (r !== undefined) queueMicrotask(() => deliver(r));
  },
};
globalThis.window = { parent, addEventListener: (_t, cb) => listeners.push(cb), removeEventListener() {} };
const deliver = (data) => listeners.forEach((cb) => cb({ data }));

const { KruzicClient } = await import("../dist/client/index.js");
const sdk = new KruzicClient();
const tick = () => new Promise((r) => setTimeout(r, 0));

// A join held by the host is pulled when the game starts listening
reply = (m) => m.type === "GET_PENDING_JOIN" ? { type: "RESPONSE", requestId: m.requestId, success: true, data: { joinSecret: "room-1" } } : undefined;
const joins = [];
sdk.onJoin((s) => joins.push(s));
await tick();
assert.deepEqual(joins, ["room-1"]);

// Later joins and pauses arrive as host events
deliver({ type: "EVENT", event: "JOIN", data: { joinSecret: "room-2" } });
const pauses = [];
const off = sdk.onPause((r) => pauses.push(r));
deliver({ type: "EVENT", event: "PAUSE", data: { reason: "menu" } });
off();
deliver({ type: "EVENT", event: "PAUSE", data: { reason: "background" } });
assert.deepEqual(joins, ["room-1", "room-2"]);
assert.deepEqual(pauses, ["menu"]);

// An old host rejects GET_CAPABILITIES: every feature reads as unsupported
reply = (m) => ({ type: "RESPONSE", requestId: m.requestId, success: false, error: `Unknown message type: ${m.type}` });
assert.equal(await sdk.supports("invites"), false);
// A host that pushes presence: the game listens instead of polling
const sdk2 = new KruzicClient();
reply = (m) => ({ type: "RESPONSE", requestId: m.requestId, success: true,
  data: m.type === "GET_CAPABILITIES" ? ["presence-events"] : [] });
const seen = [];
const stop = sdk2.onFriendsPresenceChange((list) => seen.push(list.length));
await tick(); await tick();
deliver({ type: "EVENT", event: "FRIENDS_PRESENCE_CHANGED", data: [{ id: "a" }, { id: "b" }] });
stop();
deliver({ type: "EVENT", event: "FRIENDS_PRESENCE_CHANGED", data: [{ id: "a" }] });
assert.deepEqual(seen, [0, 2]);
console.log("event checks OK");

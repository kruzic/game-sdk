import assert from "node:assert/strict";
import { KruzicClient } from "../dist/client/index.js";

// Outside any host: dev mode answers locally, without it calls fail
assert.equal(await new KruzicClient().isSignedIn(), true);
await assert.rejects(new KruzicClient({ devMode: false }).getUserId(), /must be used within/);

// In an iframe: messages go to the parent page, even with devMode on
const toParent = [];
globalThis.window = { addEventListener() {}, parent: { postMessage: (m) => toParent.push(m) } };
new KruzicClient({ devMode: true }).ready();
assert.equal(toParent[0]?.type, "GAME_READY");

// In the app's WebView: messages go to ReactNativeWebView as JSON
const toApp = [];
globalThis.window = { addEventListener() {}, ReactNativeWebView: { postMessage: (m) => toApp.push(JSON.parse(m)) } };
globalThis.window.parent = globalThis.window;
new KruzicClient().ready();
assert.equal(toApp[0]?.type, "GAME_READY");

console.log("host checks OK");

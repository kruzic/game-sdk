import http from "node:http";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { verifyKruzicToken } from "../dist/server/index.js";

const { publicKey, privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519" });
const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "EdDSA" };
const srv = http.createServer((_, res) => { res.setHeader("content-type","application/json"); res.end(JSON.stringify({ keys: [jwk] })); });
await new Promise(r => srv.listen(0, r));
const issuer = `http://localhost:${srv.address().port}`;
const sign = (aud, exp = "10m") => new SignJWT({ name: "Marko", game_id: "g" }).setProtectedHeader({ alg: "EdDSA", kid: "k1" }).setSubject("u1").setIssuer(issuer).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(privateKey);

const claims = await verifyKruzicToken(await sign("client1"), { clientId: "client1", issuer });
assert.equal(claims.sub, "u1");
await assert.rejects(verifyKruzicToken(await sign("other"), { clientId: "client1", issuer }));
await assert.rejects(verifyKruzicToken(await sign("client1", Math.floor(Date.now()/1000) - 10), { clientId: "client1", issuer }));
await assert.rejects(verifyKruzicToken("eyJhbGciOiJub25lIn0.eyJzdWIiOiJ1MSJ9.", { clientId: "client1", issuer }));
console.log("verify checks OK"); srv.close();

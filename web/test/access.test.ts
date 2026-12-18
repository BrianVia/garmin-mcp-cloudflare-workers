import { afterAll, expect, test } from "bun:test";
import { sign } from "hono/jwt";
import { accessLogin } from "../src/auth";

const team = "team.cloudflareaccess.com", aud = "app-aud";
const keys = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const priv = { ...(await crypto.subtle.exportKey("jwk", keys.privateKey)), kid: "k1" };
const pub = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "k1", alg: "RS256" };

const original = globalThis.fetch;
globalThis.fetch = (async (url: string) =>
  url === "https://" + team + "/cdn-cgi/access/certs" ? Response.json({ keys: [pub] }) : new Response("", { status: 404 })) as typeof fetch;
afterAll(() => { globalThis.fetch = original; });

const now = () => Math.floor(Date.now() / 1000);
const token = (claims: Record<string, unknown> = {}) =>
  sign({ aud: [aud], iss: "https://" + team, exp: now() + 60, email: "owner@example.com", ...claims }, priv, "RS256");

test("accepts a login signed by the team for this app", async () => {
  expect(await accessLogin(await token(), team, aud)).toBe(true);
});

test("rejects other apps, other issuers, expired, forged and missing logins", async () => {
  expect(await accessLogin(await token({ aud: ["other"] }), team, aud)).toBe(false);
  expect(await accessLogin(await token({ iss: "https://evil.cloudflareaccess.com" }), team, aud)).toBe(false);
  expect(await accessLogin(await token({ exp: now() - 60 }), team, aud)).toBe(false);
  const forged = await sign({ aud: [aud], iss: "https://" + team, exp: now() + 60 }, "secret", "HS256");
  expect(await accessLogin(forged, team, aud)).toBe(false);
  expect(await accessLogin(undefined, team, aud)).toBe(false);
  expect(await accessLogin(await token(), undefined, aud)).toBe(false);
});

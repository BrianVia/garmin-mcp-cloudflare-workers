import { verifyWithJwks } from "hono/jwt";

/** Constant-time check of an `Authorization: Bearer <token>` header. */
export async function authorized(header: string | undefined, expected: string | undefined): Promise<boolean> {
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(header.slice(7));
  const b = encoder.encode(expected);
  const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual(a: ArrayBufferView, b: ArrayBufferView): boolean };
  return a.byteLength === b.byteLength && subtle.timingSafeEqual(a, b);
}

/** True for a valid Cloudflare Access login on this app: signed by the team's keys, for this app's audience. */
export async function accessLogin(token: string | undefined, team: string | undefined, aud: string | undefined): Promise<boolean> {
  if (!token || !team || !aud) return false;
  try {
    await verifyWithJwks(token, {
      jwks_uri: `https://${team}/cdn-cgi/access/certs`,
      allowedAlgorithms: ["RS256"],
      verification: { aud, iss: `https://${team}` },
    });
    return true;
  } catch {
    return false;
  }
}

/** The owner: a Cloudflare Access login in the browser, or the MCP bearer for scripts. */
export async function owner(headers: { header(name: string): string | undefined }, env: { MCP_BEARER: string; ACCESS_TEAM?: string; ACCESS_AUD?: string }) {
  return (await authorized(headers.header("Authorization"), env.MCP_BEARER))
    || (await accessLogin(headers.header("Cf-Access-Jwt-Assertion"), env.ACCESS_TEAM, env.ACCESS_AUD));
}

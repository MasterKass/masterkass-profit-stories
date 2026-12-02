import type { Role } from "./login";

/** Ключ устройства: данные сессии + подпись HMAC-SHA256 серверным секретом. Подделать или продлить его без секрета нельзя. */
export type SessionClaims = { sid: string; phone: string; role: Role; iat: number; exp: number; reg: boolean };

const enc = new TextEncoder();
const b64url = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(`mk-session|${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signSession(secret: string, c: SessionClaims) {
  const body = b64url(JSON.stringify(c));
  return `${body}.${await hmac(secret, body)}`;
}

export async function verifySession(secret: string, token: string | undefined, now = Date.now()): Promise<SessionClaims | null> {
  if (!secret || !token || token.length > 1000) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const good = await hmac(secret, body);
  if (good.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const c = JSON.parse(unb64url(body)) as SessionClaims;
    if (typeof c.phone !== "string" || typeof c.sid !== "string" || typeof c.exp !== "number" || c.exp < now) return null;
    return c;
  } catch {
    return null;
  }
}

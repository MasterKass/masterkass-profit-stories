import { getCookie, setCookie, deleteCookie, getRequestHeader, getRequest } from "@tanstack/react-start/server";
import { isDemoPhone, isPreviewHost } from "./preview-host";
import { PREVIEW_SESSION_HEADER } from "./preview-session";

/** Демо-номера действуют только в предпросмотре Lovable; на мастеркасс.рф они не входят. */
export function demoAllowed(): boolean {
  try { return isPreviewHost(new URL(getRequest().url).host); } catch { return false; }
}
import { isPreviewOwnerDemo, type Role } from "./login";
import { signSession, verifySession, type SessionClaims } from "./session-token";

/**
 * Постоянная сессия на 365 дней: подписанный ключ в HttpOnly-куке, продлевается при каждом визите.
 * Подпись проверяется без базы, поэтому вход работает, даже если база недоступна с сервера.
 * Список сеансов в mk_sessions ведётся «по возможности»: через него работают выход и «завершить другие сеансы».
 */
export const SESSION_COOKIE = "mk_session";
export const SESSION_DAYS = 365;
const MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
const DB_WAIT_MS = 2500;

/** Тот же секрет, что подписывает коды входа: LOGIN_CODE_SECRET, иначе выводится из SMS_RU_API_ID. */
export const loginSecret = () =>
  process.env["LOGIN_CODE_SECRET"] || (process.env["SMS_RU_API_ID"] ? `mk-login|${process.env["SMS_RU_API_ID"]}` : "");

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Lax — первая сторона на нашем домене: Safari (iPhone), Chrome (Android) и компьютеры сохраняют такую куку надёжно.
// В предпросмотре Lovable (фрейм) Lax-куку браузер отбрасывает, поэтому там SameSite=None.
const cookieOpts = () => ({ httpOnly: true, secure: true, sameSite: demoAllowed() ? ("none" as const) : ("lax" as const), path: "/" });
const putCookie = (token: string) => setCookie(SESSION_COOKIE, token, { ...cookieOpts(), maxAge: MAX_AGE });
const dropCookie = () => deleteCookie(SESSION_COOKIE, cookieOpts());

/**
 * Ключи сессии по порядку проверки. На мастеркасс.рф — только кука.
 * В предпросмотре сначала заголовок (его браузер держит сам), потом кука:
 * старая или отозванная кука во фрейме не должна закрывать действующий вход.
 */
function sessionTokens(): string[] {
  const cookie = getCookie(SESSION_COOKIE) || "";
  if (!demoAllowed()) return cookie ? [cookie] : [];
  const header = getRequestHeader(PREVIEW_SESSION_HEADER) || "";
  return [header, cookie].filter((t, i, all) => t && all.indexOf(t) === i);
}

/** Запрос к базе с ограничением по времени; при любой ошибке — undefined (база недоступна). */
async function db<T>(run: (admin: typeof import("@/integrations/supabase/client.server").supabaseAdmin) => PromiseLike<T>): Promise<T | undefined> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return await Promise.race([run(supabaseAdmin), new Promise<undefined>((r) => setTimeout(() => r(undefined), DB_WAIT_MS))]);
  } catch (e) {
    console.error("mk_sessions недоступна:", e instanceof Error ? e.message : e);
    return undefined;
  }
}

/** Вызывать только после того, как сервер сам подтвердил номер (звонок или код). Возвращает подписанный ключ. */
export async function startSession(phone: string, role: Role): Promise<string> {
  const secret = loginSecret();
  if (!secret) throw new Error("Нет секрета для подписи сессии");
  const sid = crypto.randomUUID();
  const now = Date.now();
  const tokenHash = await sha256(sid);
  const res = await db((a) =>
    a.from("mk_sessions").insert({
      phone, role, token_hash: tokenHash,
      user_agent: (getRequestHeader("user-agent") ?? "").slice(0, 300),
      expires_at: new Date(now + MAX_AGE * 1000).toISOString(),
    }),
  );
  const reg = !!res && !res.error;
  if (res?.error) console.error("mk_sessions insert:", res.error.message);
  const token = await signSession(secret, { sid, phone, role, iat: now, exp: now + MAX_AGE * 1000, reg });
  putCookie(token);
  return token;
}

/** Проверяет один ключ: подпись, демо-ограничения и не завершён ли сеанс. */
async function claimsFor(secret: string, token: string): Promise<SessionClaims | null> {
  const c = await verifySession(secret, token);
  if (!c) return null;
  if (isDemoPhone(c.phone) && !demoAllowed()) return null;
  // Старый демо-сеанс «Хозяина» больше не выдаётся: кнопка входит под настоящим номером.
  if (isPreviewOwnerDemo(c.phone)) return null;
  if (c.reg) {
    const tokenHash = await sha256(c.sid);
    const exp = Date.now() + MAX_AGE * 1000;
    const r = await db((a) => a.from("mk_sessions").update({ last_active_at: new Date().toISOString(), expires_at: new Date(exp).toISOString() }).eq("token_hash", tokenHash).select("id"));
    // База ответила, что такого сеанса больше нет — значит, его завершили. Если база молчит, доверяем подписи.
    if (r && !r.error && (r.data?.length ?? 0) === 0) return null;
  }
  return c;
}

/** Действующая сессия и её обновлённый ключ (ключ нужен предпросмотру, чтобы браузер его перезаписал). */
export async function readSessionWithToken(): Promise<{ claims: SessionClaims; token: string } | null> {
  const tokens = sessionTokens();
  if (tokens.length === 0) return null;
  const secret = loginSecret();
  for (const token of tokens) {
    const c = await claimsFor(secret, token);
    if (!c) continue;
    const claims = { ...c, exp: Date.now() + MAX_AGE * 1000 };
    const fresh = await signSession(secret, claims);
    putCookie(fresh);
    return { claims, token: fresh };
  }
  dropCookie();
  return null;
}

export async function readSession(): Promise<SessionClaims | null> {
  return (await readSessionWithToken())?.claims ?? null;
}

export async function endSession() {
  for (const token of sessionTokens()) {
    const c = await verifySession(loginSecret(), token);
    if (c?.reg) { const tokenHash = await sha256(c.sid); await db((a) => a.from("mk_sessions").delete().eq("token_hash", tokenHash)); }
  }
  dropCookie();
}

/** Завершает сеансы этого номера на других устройствах. null — база недоступна, завершить не удалось. */
export async function endOtherSessions(): Promise<number | null> {
  const s = await readSession();
  if (!s) return 0;
  const keep = await sha256(s.sid);
  const r = await db((a) => a.from("mk_sessions").delete({ count: "exact" }).eq("phone", s.phone).neq("token_hash", keep));
  if (!r || r.error) return null;
  return r.count ?? 0;
}

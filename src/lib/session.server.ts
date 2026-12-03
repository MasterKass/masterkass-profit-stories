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

/** Ключ сессии: кука, а только в предпросмотре — ещё и заголовок (фрейм на телефоне куку не хранит). */
function sessionToken(): string | undefined {
  const cookie = getCookie(SESSION_COOKIE);
  if (cookie) return cookie;
  if (!demoAllowed()) return undefined;
  return getRequestHeader(PREVIEW_SESSION_HEADER) || undefined;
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

export async function readSession(): Promise<SessionClaims | null> {
  const token = sessionToken();
  if (!token) return null;
  const secret = loginSecret();
  const c = await verifySession(secret, token);
  if (!c) { dropCookie(); return null; }
  if (isDemoPhone(c.phone) && !demoAllowed()) { dropCookie(); return null; }
  // Старый демо-сеанс «Хозяина» больше не выдаётся: кнопка входит под настоящим номером, прежний ключ сбрасываем.
  if (isPreviewOwnerDemo(c.phone)) { dropCookie(); return null; }
  const exp = Date.now() + MAX_AGE * 1000;
  if (c.reg) {
    const tokenHash = await sha256(c.sid);
    const r = await db((a) => a.from("mk_sessions").update({ last_active_at: new Date().toISOString(), expires_at: new Date(exp).toISOString() }).eq("token_hash", tokenHash).select("id"));
    // База ответила, что такого сеанса больше нет — значит, его завершили. Если база молчит, доверяем подписи.
    if (r && !r.error && (r.data?.length ?? 0) === 0) { dropCookie(); return null; }
  }
  const next = { ...c, exp };
  putCookie(await signSession(secret, next));
  return next;
}

export async function endSession() {
  const c = await verifySession(loginSecret(), sessionToken());
  if (c?.reg) { const tokenHash = await sha256(c.sid); await db((a) => a.from("mk_sessions").delete().eq("token_hash", tokenHash)); }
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

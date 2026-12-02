import { getCookie, setCookie, deleteCookie, getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Role } from "./login";

/** Постоянная сессия: ключ устройства в HttpOnly-куке, в базе только его хеш. Срок 365 дней, продлевается при каждом визите. */
export const SESSION_COOKIE = "mk_session";
export const SESSION_DAYS = 365;
const MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function putCookie(token: string) {
  // sameSite none — чтобы вход работал и в окне предпросмотра; secure и httpOnly обязательны.
  setCookie(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: MAX_AGE });
}

const expiry = () => new Date(Date.now() + MAX_AGE * 1000).toISOString();

/** Вызывать только после того, как сервер сам подтвердил номер (звонок или код). */
export async function startSession(phone: string, role: Role) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await supabaseAdmin.from("mk_sessions").insert({
    phone, role, token_hash: await sha256(token),
    user_agent: (getRequestHeader("user-agent") ?? "").slice(0, 300), expires_at: expiry(),
  });
  if (error) { console.error("mk_sessions insert", error.message); return; }
  putCookie(token);
}

export async function readSession(): Promise<{ id: string; phone: string; role: Role } | null> {
  const token = getCookie(SESSION_COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const hash = await sha256(token);
  const { data } = await supabaseAdmin.from("mk_sessions").select("id, phone, role, expires_at").eq("token_hash", hash).maybeSingle();
  if (!data || new Date(data.expires_at).getTime() < Date.now()) { deleteCookie(SESSION_COOKIE, { path: "/" }); return null; }
  await supabaseAdmin.from("mk_sessions").update({ last_active_at: new Date().toISOString(), expires_at: expiry() }).eq("id", data.id);
  putCookie(token);
  return { id: data.id, phone: data.phone, role: data.role as Role };
}

export async function endSession() {
  const token = getCookie(SESSION_COOKIE);
  if (token) await supabaseAdmin.from("mk_sessions").delete().eq("token_hash", await sha256(token));
  deleteCookie(SESSION_COOKIE, { path: "/", secure: true, sameSite: "none" });
}

export async function endOtherSessions() {
  const s = await readSession();
  if (!s) return 0;
  const { count } = await supabaseAdmin.from("mk_sessions").delete({ count: "exact" }).eq("phone", s.phone).neq("id", s.id);
  return count ?? 0;
}

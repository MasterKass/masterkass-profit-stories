import { isPreviewHost } from "./preview-host";

/**
 * Предпросмотр Lovable открыт во фрейме, и телефон (Safari, приложение Lovable) не хранит там куку входа.
 * Поэтому только в предпросмотре подписанный ключ сессии хранится в браузере и уходит заголовком X-MK-Session.
 * На мастеркасс.рф этого нет: там работает только HttpOnly-кука.
 */
export const PREVIEW_SESSION_HEADER = "x-mk-session";
const KEY = "mk_preview_session";

const onPreview = () => typeof window !== "undefined" && isPreviewHost(window.location.host);

export function savePreviewSession(token: string | undefined | null) {
  if (!onPreview() || !token) return;
  try { localStorage.setItem(KEY, token); } catch { /* приватный режим */ }
}

export function readPreviewSession(): string | null {
  if (!onPreview()) return null;
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function clearPreviewSession() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(KEY); } catch { /* приватный режим */ }
}

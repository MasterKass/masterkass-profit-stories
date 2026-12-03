import { isPreviewHost } from "./preview-host";

/**
 * Предпросмотр Lovable открыт во фрейме, и телефон (Safari, приложение Lovable) не хранит там куку входа.
 * Поэтому только в предпросмотре подписанный ключ сессии хранится в браузере и уходит заголовком X-MK-Session.
 * На мастеркасс.рф этого нет: там работает только HttpOnly-кука.
 */
export const PREVIEW_SESSION_HEADER = "x-mk-session";
const KEY = "mk_preview_session";

const onPreview = () => typeof window !== "undefined" && isPreviewHost(window.location.host);
/** Копия в памяти страницы: встроенный браузер на iPhone может не дать фрейму localStorage. */
let memory: string | null = null;

export function savePreviewSession(token: string | undefined | null) {
  if (!onPreview() || !token) return;
  memory = token;
  try { localStorage.setItem(KEY, token); } catch { /* приватный режим */ }
}

export function readPreviewSession(): string | null {
  if (!onPreview()) return null;
  try { return localStorage.getItem(KEY) || memory; } catch { return memory; }
}

export function clearPreviewSession() {
  memory = null;
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(KEY); } catch { /* приватный режим */ }
}

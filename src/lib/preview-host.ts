/**
 * Отличает предпросмотр Lovable от боевого сайта (мастеркасс.рф).
 * Демо-вход работает только в предпросмотре. Хост берётся из адреса запроса, никогда из заголовков клиента.
 * Это выбор поведения, а не проверка прав.
 */
const SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

export function isPreviewHost(host: string | null | undefined): boolean {
  const h = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  if (!h) return false;
  if (h.endsWith(".lovableproject.com") || h.endsWith(".lovableproject-dev.com")) return true;
  const suffix = SUFFIXES.find((s) => h.endsWith(s));
  if (!suffix) return false;
  const labels = h.slice(0, -suffix.length).split(".");
  const first = labels[0] ?? "";
  if (labels.length <= 2 && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
  if (labels.length === 2 && /^live--[0-9a-f-]{36}(?:-thr_[a-z0-9]+)?$/.test(first)) return true;
  if (labels.length === 1 && /^project--[0-9a-f-]{36}-dev$/.test(first)) return true;
  return false;
}

export const isDemoPhone = (phone: string) => /^\+7900000000\d$/.test(phone);

// Мастер подключения: контакты (сразу заявка в очередь сервиса) → тариф → касса → готово. Карта на старте не нужна.
import { SERVICE_TARIFFS, type ServiceTariff, type TariffTone } from "@/lib/tariffs";

export const ONBOARDING_STEPS = ["Контакты", "Тариф", "Касса", "Готово"] as const;
export const TRIAL_STAGES = {
  contacts: "1. Контакты получены",
  tariff: "2. Тариф выбран",
  cash: "3. Касса подключена",
  started: "4. Бесплатный период активен",
} as const;
export const TRIAL_KEY = "mk-trial";
export const REFERRAL_BONUS_UNITS = 300;
export const TRIAL_DAYS = 30;

export function findTariff(tone: string | undefined) {
  return (SERVICE_TARIFFS.find((t) => t.tone === tone) ?? SERVICE_TARIFFS[0]) as ServiceTariff;
}

/** Дата первого списания: через 30 дней после привязки карты */
export function firstChargeDate(from: Date) {
  const d = new Date(from);
  d.setDate(d.getDate() + TRIAL_DAYS);
  return d;
}

export function startingUnits(tone: TariffTone, hasReferral: boolean) {
  return findTariff(tone).units + (hasReferral ? REFERRAL_BONUS_UNITS : 0);
}

export function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

export function isValidCard(number: string, exp: string, cvc: string) {
  const n = number.replace(/\D/g, "");
  return n.length === 16 && /^(0[1-9]|1[0-2])\/\d{2}$/.test(exp) && /^\d{3}$/.test(cvc);
}

/** Телефон директора: российский номер, 11 цифр с 7 или 8 в начале */
export function isValidPhone(v: string) {
  return /^[78]\d{10}$/.test(v.replace(/\D/g, ""));
}

/** Старые заявки без телефона возвращаем к контактам, а не к проверке кассы. */
export function resumeTrialStep(trial: { phone?: string }, tariff?: string) {
  if (typeof trial.phone !== "string" || !isValidPhone(trial.phone)) return 0;
  return tariff ? 2 : 1;
}

/** Окно, в котором свежая установка приложения Эвотора привязывается к заявке (вариант А) */
export const LINK_WINDOW_MIN = 15;
export type InstallRow = { evotor_user_id: string; installed: boolean; installed_at: string | null; phone: string | null };
/** Своя касса (уже привязана к этому телефону) или самая свежая непривязанная установка в окне */
export function pickInstall(rows: InstallRow[], phone: string, now: Date): InstallRow | null {
  const own = rows.find((r) => r.installed && r.phone === phone);
  if (own) return own;
  const from = now.getTime() - LINK_WINDOW_MIN * 60000;
  return rows
    .filter((r) => r.installed && !r.phone && r.installed_at && Date.parse(r.installed_at) >= from)
    .sort((a, b) => Date.parse(b.installed_at!) - Date.parse(a.installed_at!))[0] ?? null;
}
export const normPhone = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 11 ? "7" + d.slice(1) : d; };

/** A cabinet handoff must not resume another client's saved setup on the same device. */
export function trialMatchesPhone(trial: { phone?: string }, phone?: string): boolean {
  return !phone || !!trial.phone && isValidPhone(trial.phone) && normPhone(trial.phone) === normPhone(phone);
}

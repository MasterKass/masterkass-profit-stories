// Этап 1: внутренний учёт клиентов и подписок. Чистая логика — проверяется тестами.
import type { TariffTone } from "./tariffs";
import { TRIAL_DAYS } from "./onboarding";

export type SubStatus = "pending" | "trial" | "active";
export type SubRow = { tariff: string; status: string; trial_ends_at: string | null };

/** Даты бесплатного периода: старт в момент связки кассы, конец через 30 дней. */
export function trialWindow(from: Date) {
  const end = new Date(from);
  end.setDate(end.getDate() + TRIAL_DAYS);
  return { trial_started_at: from.toISOString(), trial_ends_at: end.toISOString() };
}

/** Счётчик «На бесплатном периоде» по тарифам: только активные, не истёкшие периоды. */
export function trialCounts(rows: SubRow[], now: Date): Record<TariffTone, number> {
  const out: Record<TariffTone, number> = { cyan: 0, lime: 0, amber: 0 };
  for (const r of rows) {
    if (r.status !== "trial" || !r.trial_ends_at || Date.parse(r.trial_ends_at) <= now.getTime()) continue;
    if (r.tariff in out) out[r.tariff as TariffTone] += 1;
  }
  return out;
}

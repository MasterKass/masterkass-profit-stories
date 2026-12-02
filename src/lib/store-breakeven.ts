// Точка безубыточности точки клиента: постоянные расходы ÷ доля маржи.
export type StoreCosts = { rent: number; payroll: number; other: number; marginPct: number };
export const DEFAULT_COSTS: StoreCosts = { rent: 80000, payroll: 120000, other: 30000, marginPct: 65 };

export function storeBreakeven(c: StoreCosts, daysInMonth: number) {
  const fixed = (c.rent || 0) + (c.payroll || 0) + (c.other || 0);
  const m = Math.min(Math.max(c.marginPct || 0, 0), 100) / 100;
  if (m === 0 || daysInMonth <= 0) return { fixed, month: null, day: null };
  const month = Math.ceil(fixed / m);
  return { fixed, month, day: Math.ceil(month / daysInMonth) };
}

/** День месяца, когда накопленная выручка пройдёт порог при текущем дневном темпе. */
export function breakevenDay(monthRevenue: number, dayOfMonth: number, threshold: number, daysInMonth: number) {
  if (monthRevenue >= threshold) return { reached: true, day: null as number | null };
  const pace = dayOfMonth > 0 ? monthRevenue / dayOfMonth : 0;
  if (pace <= 0) return { reached: false, day: null };
  const day = Math.ceil(threshold / pace);
  return { reached: false, day: day <= daysInMonth ? day : null };
}

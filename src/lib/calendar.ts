import { z } from "zod";

/** Событие календаря: день и время — «настенные» значения без часовых поясов, как их ввёл человек. */
export type CalendarEvent = { id: string; day: string; time: string | null; title: string; note: string | null; completed: boolean };
export type EventInput = Omit<CalendarEvent, "id" | "completed">;

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const realDay = (v: string) => { const ms = Date.parse(`${v}T00:00:00Z`); return !Number.isNaN(ms) && isoDay(ms) === v; };

export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Неверная дата").refine(realDay, "Неверная дата");
export const eventSchema = z.object({
  day: daySchema,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Неверное время").nullish().transform((v) => v ?? null),
  title: z.string().trim().min(1, "Укажите название").max(200, "Название длиннее 200 знаков"),
  note: z.string().trim().max(2000, "Описание длиннее 2000 знаков").nullish().transform((v) => v || null),
});
export const rangeSchema = z.object({ from: daySchema, to: daySchema }).refine((r) => r.from <= r.to, "Неверный период");
export const eventIdSchema = z.object({ id: z.string().uuid() });

/** Дни месяца целыми неделями с понедельника (month: 0–11), вместе с хвостами соседних месяцев. */
export function monthGrid(year: number, month: number): string[] {
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = Math.ceil((offset + days) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => isoDay(Date.UTC(year, month, 1 - offset + i)));
}

/** События дня по порядку: сначала без времени, затем по времени, при равенстве — по названию. */
export function sortEvents<T extends Pick<CalendarEvent, "day" | "time" | "title">>(list: T[]): T[] {
  return [...list].sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "ru"));
}

export const completionSchema = eventIdSchema.extend({ completed: z.boolean() });

/** Счётчик дел на сегодня исключает только явно выполненные события. */
export function pendingEventCount(events: Pick<CalendarEvent, "completed">[]): number {
  return events.filter((e) => !e.completed).length;
}

/** An empty day has no dot; any unfinished item takes precedence. */
export function calendarDayStates(events: Pick<CalendarEvent, "day" | "completed">[]): Map<string, "pending" | "completed"> {
  const states = new Map<string, "pending" | "completed">();
  for (const event of events) {
    if (!event.completed) states.set(event.day, "pending");
    else if (!states.has(event.day)) states.set(event.day, "completed");
  }
  return states;
}

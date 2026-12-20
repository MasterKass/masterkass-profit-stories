import { z } from "zod";
import { daySchema, rangeSchema, sortEvents, type CalendarEvent } from "./calendar";
import { FIRST_LEAD_ACTION, PIPELINES, taskNumber, type PipelineId } from "./task-board";

export type CalendarTask = {
  id: string; title: string; name: string | null; address: string | null;
  status: string; pipeline: PipelineId; stage: string; assigneePhone: string | null;
  nextAction: string | null; nextAt: string | null; deadline: string | null;
  createdAt?: string;
};
export type TaskCalendarEvent = CalendarEvent & { taskId: string; kind: "intake" | "step" | "deadline" };
export const taskCalendarRange = rangeSchema.and(z.object({
  timeZone: z.string().max(100).refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }),
})).refine((r) => Date.parse(r.to) - Date.parse(r.from) <= 62 * 86400000, "Слишком большой период");

/** Uses the viewer's timezone for instants; date-only deadlines remain unchanged. */
export function calendarClock(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const value = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: `${value("year")}-${value("month")}-${value("day")}`, time: `${value("hour")}:${value("minute")}` };
}

export function taskCalendarEvents(tasks: CalendarTask[], phone: string, from: string, to: string, timeZone: string, now = new Date()): TaskCalendarEvent[] {
  const today = calendarClock(now, timeZone).day;
  const result: TaskCalendarEvent[] = [];
  const inRange = (day: string) => daySchema.safeParse(day).success && day >= from && day <= to;
  for (const t of tasks) {
    if (t.status === "done" || !t.assigneePhone || t.assigneePhone.replace(/\D/g, "") !== phone.replace(/\D/g, "")) continue;
    const initial = t.status === "new" && t.stage === PIPELINES[t.pipeline].stages[0][0];
    // Intake's automatic first-contact step is not a master's explicit appointment.
    const defaultAction = t.nextAction === FIRST_LEAD_ACTION || t.nextAction === "Связаться с клиентом";
    const defaultTime = !t.createdAt || (t.nextAt && Math.abs(Date.parse(t.nextAt) - Date.parse(t.createdAt) - 30 * 60000) < 2000);
    const hasStep = !!t.nextAction && !!t.nextAt && !(initial && defaultAction && defaultTime);
    const note = [t.title, t.name, t.address].filter(Boolean).join(" · ");
    const add = (kind: TaskCalendarEvent["kind"], day: string, time: string | null, title: string) => {
      if (inRange(day)) result.push({ id: `task-${t.id}-${kind}`, taskId: t.id, kind, day, time, title, note, completed: false });
    };
    if (initial && !hasStep) add("intake", today, null, `Взять в работу заявку №${taskNumber(t.id)}`);
    if (hasStep && t.nextAt && !Number.isNaN(Date.parse(t.nextAt))) {
      const clock = calendarClock(new Date(t.nextAt), timeZone);
      add("step", clock.day, clock.time, `${t.nextAction} · заявка №${taskNumber(t.id)}`);
    } else if (!initial && t.deadline) add("deadline", t.deadline, null, `Срок заявки №${taskNumber(t.id)}`);
  }
  return sortEvents(result);
}
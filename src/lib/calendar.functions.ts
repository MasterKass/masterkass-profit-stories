import { createServerFn } from "@tanstack/react-start";
import { completionSchema, eventIdSchema, eventSchema, rangeSchema } from "./calendar";
import { taskCalendarRange } from "./calendar-tasks";

/** Календарь привязан к номеру из сессии, а не из запроса: у человека он один во всех его кабинетах. */
async function me() {
  const { readSession } = await import("./session.server");
  const s = await readSession();
  const cabinet = s?.role === "owner" || s?.role === "director" || s?.role === "accountant" || s?.role === "engineer" ? s.role : null;
  if (!s || !cabinet) throw new Error("Нет доступа");
  return { cabinet, phone: s.phone.replace(/\D/g, "") };
}

export const calendarEvents = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    const { phone } = await me();
    const { listEvents } = await import("./calendar.server");
    return listEvents(phone, data.from, data.to);
  });

export const calendarTaskEvents = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => taskCalendarRange.parse(d))
  .handler(async ({ data }) => {
    const { cabinet, phone } = await me();
    if (cabinet !== "owner" && cabinet !== "engineer") return [];
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const { listTaskCalendar } = await import("./calendar-tasks.server");
    return listTaskCalendar(phone, data.from, data.to, data.timeZone);
  });

export const addCalendarEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => eventSchema.parse(d))
  .handler(async ({ data }) => {
    const { cabinet, phone } = await me();
    const { addEvent } = await import("./calendar.server");
    return addEvent(cabinet, phone, data);
  });

export const updateCalendarEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => eventSchema.and(eventIdSchema).parse(d))
  .handler(async ({ data }) => {
    const { phone } = await me();
    const { updateEvent } = await import("./calendar.server");
    const { id, ...event } = data;
    return { ok: await updateEvent(phone, id, event) };
  });

export const deleteCalendarEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => eventIdSchema.parse(d))
  .handler(async ({ data }) => {
    const { phone } = await me();
    const { deleteEvent } = await import("./calendar.server");
    return { ok: await deleteEvent(phone, data.id) };
  });

export const completeCalendarEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => completionSchema.parse(d))
  .handler(async ({ data }) => {
    const { phone } = await me();
    const { setEventCompleted } = await import("./calendar.server");
    return { ok: await setEventCompleted(phone, data.id, data.completed) };
  });

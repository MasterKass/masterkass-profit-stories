import { createServerFn } from "@tanstack/react-start";
import { eventIdSchema, eventSchema, rangeSchema } from "./calendar";

/** Личные календари разделены по кабинету и номеру из сессии, а не из запроса. */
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
    const { cabinet, phone } = await me();
    const { listEvents } = await import("./calendar.server");
    return listEvents(cabinet, phone, data.from, data.to);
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
    const { cabinet, phone } = await me();
    const { updateEvent } = await import("./calendar.server");
    const { id, ...event } = data;
    return { ok: await updateEvent(cabinet, phone, id, event) };
  });

export const deleteCalendarEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => eventIdSchema.parse(d))
  .handler(async ({ data }) => {
    const { cabinet, phone } = await me();
    const { deleteEvent } = await import("./calendar.server");
    return { ok: await deleteEvent(cabinet, phone, data.id) };
  });

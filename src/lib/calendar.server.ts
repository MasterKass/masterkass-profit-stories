import { local, usesLocalDb } from "./staff-db.server";
import { sortEvents, type CalendarEvent, type EventInput } from "./calendar";

/** Календарь личный и общий для всех кабинетов человека: чтение и изменение ограничены только номером из сессии.
 *  Кабинет сохраняется лишь как место создания события и в выборке не участвует. */
type Row = { id: string; day: string; time_at: string | null; title: string; note: string | null; completed: boolean };
const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const COLS = "id, day, time_at, title, note, completed";
const toEvent = (r: Row): CalendarEvent => ({ id: r.id, day: String(r.day).slice(0, 10), time: r.time_at, title: r.title, note: r.note, completed: r.completed });

export async function listEvents(phone: string, from: string, to: string): Promise<CalendarEvent[]> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_calendar_events").select(COLS)
      .eq("created_by_phone", phone).gte("day", from).lte("day", to).order("day").order("id").limit(1000);
    if (error) throw new Error(error.message);
    return sortEvents((data ?? []).map(toEvent));
  }
  const sql = await local();
  const rows = await sql<Row[]>`SELECT id, day::text AS day, time_at, title, note, completed FROM mk_calendar_events
    WHERE created_by_phone = ${phone} AND day BETWEEN ${from} AND ${to} ORDER BY day, id LIMIT 1000`;
  return sortEvents(rows.map(toEvent));
}

export async function addEvent(cabinet: string, phone: string, e: EventInput): Promise<CalendarEvent> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_calendar_events")
      .insert({ cabinet, created_by_phone: phone, day: e.day, time_at: e.time, title: e.title, note: e.note }).select(COLS).single();
    if (error) throw new Error(error.message);
    return toEvent(data);
  }
  const sql = await local();
  const [r] = await sql<Row[]>`INSERT INTO mk_calendar_events (cabinet, created_by_phone, day, time_at, title, note)
    VALUES (${cabinet}, ${phone}, ${e.day}, ${e.time}, ${e.title}, ${e.note}) RETURNING id, day::text AS day, time_at, title, note, completed`;
  if (!r) throw new Error("Calendar event insert returned no row");
  return toEvent(r);
}

/** false — события нет или оно чужое. */
export async function updateEvent(phone: string, id: string, e: EventInput): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_calendar_events")
      .update({ day: e.day, time_at: e.time, title: e.title, note: e.note, updated_at: new Date().toISOString() })
      .eq("id", id).eq("created_by_phone", phone).select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  const rows = await sql`UPDATE mk_calendar_events SET day = ${e.day}, time_at = ${e.time}, title = ${e.title}, note = ${e.note}, updated_at = now()
    WHERE id = ${id} AND created_by_phone = ${phone} RETURNING id`;
  return rows.length > 0;
}

export async function deleteEvent(phone: string, id: string): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_calendar_events").delete()
      .eq("id", id).eq("created_by_phone", phone).select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  const rows = await sql`DELETE FROM mk_calendar_events WHERE id = ${id} AND created_by_phone = ${phone} RETURNING id`;
  return rows.length > 0;
}

/** Изменяет только отметку, не перезаписывая дату, название или описание. */
export async function setEventCompleted(phone: string, id: string, completed: boolean): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_calendar_events")
      .update({ completed, updated_at: new Date().toISOString() })
      .eq("id", id).eq("created_by_phone", phone).select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  const rows = await sql`UPDATE mk_calendar_events SET completed = ${completed}, updated_at = now()
    WHERE id = ${id} AND created_by_phone = ${phone} RETURNING id`;
  return rows.length > 0;
}

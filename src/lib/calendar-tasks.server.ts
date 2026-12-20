import { local, usesLocalDb } from "./staff-db.server";
import { defaultPipeline, hasStage, isPipeline, stageFromStatus } from "./task-board";
import { calendarClock, taskCalendarEvents, type CalendarTask } from "./calendar-tasks";

/** A narrow, session-owned projection; no writes, copied events, or CRM history. */
export async function listTaskCalendar(phone: string, from: string, to: string, timeZone: string) {
  const canonical = `+${phone.replace(/\D/g, "")}`;
  const today = calendarClock(new Date(), timeZone).day;
  const includeNew = today >= from && today <= to;
  // Extra UTC day at either end covers all timezones; projection applies exact local bounds.
  const lower = new Date(Date.parse(`${from}T00:00:00Z`) - 86400000).toISOString();
  const upper = new Date(Date.parse(`${to}T00:00:00Z`) + 2 * 86400000).toISOString();
  let rows: Record<string, unknown>[];
  if (!usesLocalDb()) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const filters = [`and(next_at.gte.${lower},next_at.lt.${upper})`, `and(deadline.gte.${from},deadline.lte.${to})`];
    if (includeNew) filters.push("status.eq.new");
    const { data, error } = await supabaseAdmin.from("mk_tasks")
      .select("id,title,name,address,status,pipeline,stage,assignee_phone,next_action,next_at,deadline,kind,source,created_at")
      .eq("assignee_phone", canonical).neq("status", "done").or(filters.join(",")).order("id").limit(501);
    if (error) throw new Error(error.message);
    rows = data ?? [];
  } else {
    const sql = await local();
    rows = await sql`SELECT id, title, name, address, status, pipeline, stage, assignee_phone, next_action, next_at, deadline::text, kind, source, created_at
      FROM mk_tasks WHERE assignee_phone = ${canonical} AND status <> 'done'
      AND ((${includeNew} AND status = 'new') OR (next_at >= ${lower}::timestamptz AND next_at < ${upper}::timestamptz)
        OR deadline BETWEEN ${from}::date AND ${to}::date) ORDER BY id LIMIT 501`;
  }
  if (rows.length > 500) throw new Error("Слишком много заявок для календаря; выберите меньший период");
  const tasks: CalendarTask[] = rows.map((r) => {
    const raw = String(r["pipeline"] ?? "");
    const pipeline = isPipeline(raw) ? raw : defaultPipeline({ kind: String(r["kind"]), source: String(r["source"]) });
    const stage = String(r["stage"] ?? "");
    return {
      id: String(r["id"]), title: String(r["title"]), name: r["name"] as string | null, address: r["address"] as string | null,
      status: String(r["status"]), pipeline, stage: hasStage(pipeline, stage) ? stage : stageFromStatus(pipeline, String(r["status"])),
      assigneePhone: r["assignee_phone"] as string | null, nextAction: r["next_action"] as string | null,
      nextAt: r["next_at"] ? new Date(r["next_at"] as string).toISOString() : null, deadline: r["deadline"] ? String(r["deadline"]).slice(0, 10) : null,
      createdAt: new Date(r["created_at"] as string).toISOString(),
    };
  });
  return taskCalendarEvents(tasks, phone, from, to, timeZone);
}
import { local, usesLocalDb } from "./staff-db.server";

/**
 * Внутренняя очередь заявок и задач сервиса (вместо сторонней CRM).
 * На мастеркасс.рф пишет в PostgreSQL Selectel (таблица mk_tasks), в предпросмотре без DATABASE_URL — только журнал сервера.
 */
export type NewTask = {
  kind: "lead" | "task";
  title: string;
  description?: string;
  source: string;
  phone?: string;
  email?: string;
  name?: string;
  deadline?: string;
};

export async function addTask(t: NewTask): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!usesLocalDb()) {
    console.info("[preview] service task", t.kind, t.title);
    return { ok: true, id: "preview" };
  }
  try {
    const sql = await local();
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO mk_tasks (kind, title, description, source, phone, email, name, deadline)
      VALUES (${t.kind}, ${t.title}, ${t.description ?? null}, ${t.source}, ${t.phone ?? null}, ${t.email ?? null}, ${t.name ?? null}, ${t.deadline ?? null})
      RETURNING id`;
    return { ok: true, id: String(row?.id ?? "") };
  } catch (e) {
    console.error("service task save failed", e);
    return { ok: false, error: "save_error" };
  }
}

/** Есть ли задача с таким началом названия за последние сутки — защита от повторов между запусками. */
export async function recentTaskExists(marker: string): Promise<boolean> {
  if (!usesLocalDb()) return false;
  const sql = await local();
  const rows = await sql`SELECT 1 FROM mk_tasks WHERE title LIKE ${marker.replace(/[%_\\]/g, "\\$&") + "%"} AND created_at > now() - interval '24 hours' LIMIT 1`;
  return rows.length > 0;
}

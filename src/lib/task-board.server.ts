import { local, usesLocalDb } from "./staff-db.server";
import type { BoardTask, TaskStatus } from "./task-board";

const map = (r: Record<string, unknown>): BoardTask => ({
  id: String(r["id"]), kind: String(r["kind"]), status: String(r["status"]), title: String(r["title"]),
  description: (r["description"] as string) ?? null, source: String(r["source"]), phone: (r["phone"] as string) ?? null,
  name: (r["name"] as string) ?? null, address: (r["address"] as string) ?? null,
  inn: (r["inn"] as string) ?? null,
  deadline: r["deadline"] ? new Date(r["deadline"] as string).toISOString().slice(0, 10) : null,
  assigneePhone: (r["assignee_phone"] as string) ?? null, doneNote: (r["done_note"] as string) ?? null,
  doneAt: r["done_at"] ? new Date(r["done_at"] as string).toISOString() : null,
  createdAt: new Date(r["created_at"] as string).toISOString(),
});

/** Владелец видит все задачи; мастер — свои и общие (не взятые никем). */
export async function listBoard(phone: string, all: boolean): Promise<BoardTask[] | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const rows = all
    ? await sql`SELECT * FROM mk_tasks WHERE created_at > now() - interval '120 days' ORDER BY created_at DESC LIMIT 300`
    : await sql`SELECT * FROM mk_tasks WHERE (assignee_phone IS NULL OR assignee_phone = ${phone}) AND created_at > now() - interval '120 days' ORDER BY created_at DESC LIMIT 300`;
  return rows.map((r) => map(r as Record<string, unknown>));
}

export async function createOwnTask(t: { title: string; description?: string | undefined; phone?: string | undefined; name?: string | undefined; inn?: string | undefined; address?: string | undefined; deadline?: string | undefined }, by: string): Promise<string | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO mk_tasks (kind, title, description, source, phone, name, inn, address, deadline, assignee_phone, created_by_phone)
    VALUES ('task', ${t.title}, ${t.description || null}, 'engineer', ${t.phone || null}, ${t.name || null}, ${t.inn || null}, ${t.address || null}, ${t.deadline || null}, ${by}, ${by})
    RETURNING id`;
  return row ? String(row.id) : null;
}

export async function getTask(id: string): Promise<BoardTask | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const [r] = await sql`SELECT * FROM mk_tasks WHERE id = ${id}`;
  return r ? map(r as Record<string, unknown>) : null;
}

export async function setStatus(id: string, to: TaskStatus, by: string, note?: string | undefined): Promise<boolean> {
  const sql = await local();
  const rows = await sql`
    UPDATE mk_tasks SET status = ${to}, updated_at = now(),
      assignee_phone = COALESCE(assignee_phone, ${by}),
      done_at = ${to === "done" ? sql`now()` : null},
      done_note = ${to === "done" ? note || null : sql`done_note`}
    WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

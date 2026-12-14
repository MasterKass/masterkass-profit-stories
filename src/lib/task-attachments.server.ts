import { Buffer } from "node:buffer";
import { local, usesLocalDb } from "./staff-db.server";
import { logEvent } from "./task-board.server";
import { MAX_TASK_ATTACHMENTS, type TaskAttachment } from "./task-attachments";

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

type Row = { id: string; name: string; mime: string; size: number; created_at: string; by_phone: string };
const map = (r: Row): TaskAttachment => ({ id: r.id, name: r.name, mime: r.mime, size: r.size, at: new Date(r.created_at).toISOString(), by: r.by_phone });

export async function listTaskFiles(taskId: string): Promise<TaskAttachment[]> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_task_attachments").select("id,name,mime,size,created_at,by_phone").eq("task_id", Number(taskId)).order("created_at", { ascending: false }).limit(20);
    if (error) throw new Error(error.message);
    return (data ?? []).map(map);
  }
  const sql = await local();
  const rows = await sql<Row[]>`SELECT id, name, mime, size, created_at, by_phone FROM mk_task_attachments WHERE task_id = ${taskId} ORDER BY created_at DESC, id LIMIT 20`;
  return rows.map(map);
}

export async function saveTaskFile(taskId: string, name: string, mime: string, bytes: Uint8Array, by: string): Promise<TaskAttachment | null> {
  const sql = await local();
  const row = await sql.begin(async (tx) => {
    // The task lock serializes simultaneous uploads and enforces the per-task cap.
    const tasks = await tx`SELECT id FROM mk_tasks WHERE id = ${taskId} FOR UPDATE`;
    if (!tasks.length) return null;
    const [count] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM mk_task_attachments WHERE task_id = ${taskId}`;
    if (!count || count.n >= MAX_TASK_ATTACHMENTS) return null;
    const [file] = await tx<Row[]>`INSERT INTO mk_task_attachments (task_id, name, mime, size, content, by_phone) VALUES (${taskId}, ${name}, ${mime}, ${bytes.length}, decode(${Buffer.from(bytes).toString("base64")}, 'base64'), ${by}) RETURNING id, name, mime, size, created_at, by_phone`;
    return file ?? null;
  });
  if (!row) return null;
  await logEvent(taskId, by, `Прикреплён файл: ${name}`);
  return map(row);
}

export async function readTaskFile(taskId: string, id: string) {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_task_attachments").select("*").eq("task_id", Number(taskId)).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { ...map(data), base64: Buffer.from(String(data.content).replace(/^\\x/, ""), "hex").toString("base64") } : null;
  }
  const sql = await local();
  const [row] = await sql<(Row & { base64: string })[]>`SELECT id, name, mime, size, created_at, by_phone, encode(content, 'base64') AS base64 FROM mk_task_attachments WHERE task_id = ${taskId} AND id = ${id}`;
  return row ? { ...map(row), base64: row.base64 } : null;
}

export async function deleteTaskFile(taskId: string, id: string, by: string): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_task_attachments").delete().eq("task_id", Number(taskId)).eq("id", id).select("name");
    if (error) throw new Error(error.message);
    if (data?.[0]) await logEvent(taskId, by, `Удалён файл: ${data[0].name}`);
    return !!data?.length;
  }
  const sql = await local();
  const [row] = await sql<{ name: string }[]>`DELETE FROM mk_task_attachments WHERE task_id = ${taskId} AND id = ${id} RETURNING name`;
  if (!row) return false;
  await logEvent(taskId, by, `Удалён файл: ${row.name}`);
  return true;
}
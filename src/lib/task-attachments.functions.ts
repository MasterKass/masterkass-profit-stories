import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readSession } from "./session.server";
import { getTask } from "./task-board.server";
import { attachmentError, attachmentMime, canAccessTaskFiles } from "./task-attachments";
import { deleteTaskFile, listTaskFiles, readTaskFile, saveTaskFile } from "./task-attachments.server";

const taskSchema = z.object({ taskId: z.string().regex(/^\d+$/) });
const fileSchema = taskSchema.extend({ id: z.string().uuid() });
async function access(taskId: string) {
  setResponseHeader("Cache-Control", "no-store");
  const session = await readSession();
  if (!session || !["owner", "engineer"].includes(session.role)) return null;
  const task = await getTask(taskId);
  return task && canAccessTaskFiles(session, task) ? session : null;
}
const denied = { ok: false as const, error: "Нет доступа к файлам этой задачи. Войдите под своим номером." };

export const taskFiles = createServerFn({ method: "POST" }).inputValidator((d) => taskSchema.parse(d)).handler(async ({ data }) => {
  if (!(await access(data.taskId))) return denied;
  return { ok: true as const, files: await listTaskFiles(data.taskId) };
});

export const uploadTaskFile = createServerFn({ method: "POST" }).inputValidator((d: FormData) => {
  if (!(d instanceof FormData)) throw new Error("Ожидается файл.");
  taskSchema.parse({ taskId: d.get("taskId") });
  const file = d.get("file");
  if (!(file instanceof File)) throw new Error("Выберите файл.");
  const error = attachmentError(file.name, file.size);
  if (error) throw new Error(error);
  return d;
}).handler(async ({ data }) => {
  const taskId = String(data.get("taskId"));
  const session = await access(taskId);
  if (!session) return denied;
  const file = data.get("file");
  if (!(file instanceof File)) return { ok: false as const, error: "Выберите файл." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = attachmentMime(file.name, bytes);
  if (!mime) return { ok: false as const, error: "Содержимое файла не соответствует формату. Выберите другой файл." };
  const saved = await saveTaskFile(taskId, file.name, mime, bytes, session.phone);
  return saved ? { ok: true as const, file: saved } : { ok: false as const, error: "В задаче можно хранить до 20 файлов. Удалите ненужный файл и повторите." };
});

export const downloadTaskFile = createServerFn({ method: "POST" }).inputValidator((d) => fileSchema.parse(d)).handler(async ({ data }) => {
  if (!(await access(data.taskId))) return denied;
  const file = await readTaskFile(data.taskId, data.id);
  return file ? { ok: true as const, file } : { ok: false as const, error: "Файл не найден." };
});

export const removeTaskFile = createServerFn({ method: "POST" }).inputValidator((d) => fileSchema.parse(d)).handler(async ({ data }) => {
  const session = await access(data.taskId);
  if (!session) return denied;
  return (await deleteTaskFile(data.taskId, data.id, session.phone)) ? { ok: true as const } : { ok: false as const, error: "Файл уже удалён." };
});
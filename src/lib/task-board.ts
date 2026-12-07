import { z } from "zod";

/** Статусы заявки и допустимые переходы — общая логика доски задач мастера. */
export const TASK_STATUSES = ["new", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const STATUS_LABEL: Record<TaskStatus, string> = { new: "Новая", in_progress: "В работе", done: "Выполнена" };

export function canMove(from: string, to: TaskStatus): boolean {
  if (from === to) return false;
  if (from === "new") return to === "in_progress" || to === "done";
  if (from === "in_progress") return to === "done" || to === "new";
  if (from === "done") return to === "in_progress";
  return false;
}

/** Работы мастера за текущий календарный месяц (по дате выполнения). */
export function doneThisMonth<T extends { status: string; doneAt: string | null }>(list: T[], now = new Date()): T[] {
  return list.filter((t) => {
    if (t.status !== "done" || !t.doneAt) return false;
    const d = new Date(t.doneAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
}

export const SOURCE_LABEL: Record<string, string> = {
  engineer: "Создал мастер", site: "С сайта", fn: "Замена ФН", silence: "Нет связи", ai: "ИИ-помощник",
};
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? (s.startsWith("site") ? "С сайта" : s);

export const newTaskSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(3000).optional(),
  phone: z.string().trim().max(30).optional(),
  name: z.string().trim().max(120).optional(),
  inn: z.string().trim().regex(/^(?:\d{10}|\d{12})$/, "ИНН должен содержать 10 или 12 цифр.").optional(),
  address: z.string().trim().max(300).optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type BoardTask = {
  id: string; kind: string; status: string; title: string; description: string | null; source: string;
  phone: string | null; name: string | null; inn: string | null; address: string | null; deadline: string | null;
  assigneePhone: string | null; doneNote: string | null; doneAt: string | null; createdAt: string;
};

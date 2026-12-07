import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readSession } from "./session.server";
import { canMove, newTaskSchema, TASK_STATUSES } from "./task-board";
import { createOwnTask, getTask, listBoard, setStatus } from "./task-board.server";

const staff = async () => {
  const s = await readSession();
  return s && (s.role === "engineer" || s.role === "owner") ? s : null;
};
const denied = { ok: false as const, error: "Задачи доступны только мастеру или «Хозяину». Войдите под своим номером." };
const noDb = { ok: false as const, error: "Задачи хранятся на сервере мастеркасс.рф. В предпросмотре их нет." };

export const myTasks = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await staff();
  if (!s) return denied;
  const tasks = await listBoard(s.phone, s.role === "owner");
  return tasks ? { ok: true as const, tasks, me: s.phone } : noDb;
});

export const addMyTask = createServerFn({ method: "POST" })
  .inputValidator((d) => newTaskSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const id = await createOwnTask(data, s.phone);
    return id ? { ok: true as const, id } : noDb;
  });

export const moveTask = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d+$/), to: z.enum(TASK_STATUSES), note: z.string().trim().max(2000).optional() }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (s.role !== "owner" && t.assigneePhone && t.assigneePhone !== s.phone) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    if (!canMove(t.status, data.to)) return { ok: false as const, error: "Такой переход статуса недоступен." };
    return (await setStatus(data.id, data.to, s.phone, data.note)) ? { ok: true as const } : { ok: false as const, error: "Не удалось сохранить." };
  });

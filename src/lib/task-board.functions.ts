import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readSession } from "./session.server";
import { assignSchema, canMove, hasStage, newTaskSchema, nextActionSchema, stageMoveSchema, TASK_STATUSES } from "./task-board";
import { attachClients, createOwnTask, getTask, listBoard, listEvents, listMasters, setAssignee, setNextAction, setStage, setStatus } from "./task-board.server";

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
  return tasks ? { ok: true as const, tasks: await attachClients(tasks), me: s.phone, owner: s.role === "owner", masters: await listMasters() } : noDb;
});

export const addMyTask = createServerFn({ method: "POST" })
  .inputValidator((d) => newTaskSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    if (data.assigneePhone && !(await listMasters()).some((m) => m.phone === data.assigneePhone)) return { ok: false as const, error: "Выберите мастера из списка." };
    const id = await createOwnTask(data, s.phone, s.role === "owner");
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

const own = (s: { role: string; phone: string }, t: { assigneePhone: string | null }) =>
  s.role === "owner" || !t.assigneePhone || t.assigneePhone === s.phone;

export const moveStage = createServerFn({ method: "POST" })
  .inputValidator((d) => stageMoveSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (!own(s, t)) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    if (!hasStage(t.pipeline, data.stage)) return { ok: false as const, error: "Такого этапа нет в воронке." };
    return (await setStage(data.id, t.pipeline, data.stage, s.phone, data.note, t.stage, s.role !== "owner")) ? { ok: true as const } : { ok: false as const, error: "Не удалось сохранить." };
  });

export const planNext = createServerFn({ method: "POST" })
  .inputValidator((d) => nextActionSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (!own(s, t)) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    return (await setNextAction(data.id, data.action, data.at)) ? { ok: true as const } : { ok: false as const, error: "Не удалось сохранить." };
  });

export const assignTask = createServerFn({ method: "POST" })
  .inputValidator((d) => assignSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    if (s.role !== "owner") return { ok: false as const, error: "Ответственного назначает «Хозяин»." };
    const masters = await listMasters();
    if (!masters.some((m) => m.phone === data.assigneePhone)) return { ok: false as const, error: "Выберите мастера из списка." };
    if (!(await getTask(data.id))) return { ok: false as const, error: "Задача не найдена." };
    return (await setAssignee(data.id, data.assigneePhone, s.phone, masters)) ? { ok: true as const } : { ok: false as const, error: "Не удалось сохранить." };
  });

export const taskHistory = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d+$/) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (!own(s, t)) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    return { ok: true as const, events: await listEvents(data.id) };
  });

/** Exact lookup also reaches older records outside the recent board window. */
export const findMyTask = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d{1,18}$/) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return { task: null };
    const task = await getTask(data.id);
    return { task: task && own(s, task) ? (await attachClients([task]))[0] ?? null : null };
  });

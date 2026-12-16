import { masterName, PIPELINES, TASK_MASTERS, type BoardTask } from "./task-board";

/** Only client-facing facts; never forward staff history, files or internal contact data. */
export type ClientWork = {
  id: string; title: string; result: string | null; status: string; stage: string;
  nextAction: string | null; nextAt: string | null; doneAt: string | null;
  createdAt: string; master: string | null;
};

export const isClientRole = (role: string) => ["director", "administrator", "accountant", "cashier"].includes(role);

/** Кабинет клиента открывают клиенты и владелец — каждый только по телефону своей сессии; мастер и партнёр — нет. */
export const canOpenClientCabinet = (role: string) => isClientRole(role) || role === "owner";

export function clientWork(t: BoardTask): ClientWork {
  return {
    id: t.id, title: t.title, result: t.status === "done" ? t.doneNote : null,
    status: t.status, stage: PIPELINES[t.pipeline].stages.find(([id]) => id === t.stage)?.[1] ?? "В работе",
    nextAction: t.status === "done" ? null : t.nextAction,
    nextAt: t.status === "done" ? null : t.nextAt,
    doneAt: t.doneAt, createdAt: t.createdAt,
    master: t.assigneePhone ? masterName(TASK_MASTERS, t.assigneePhone) : null,
  };
}
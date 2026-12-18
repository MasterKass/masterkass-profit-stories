// Чистые правила AI-помощника мастера: разбор ответа модели в проверенный план изменений задачи, без сети.
import { hasStage, isPipeline, taskNumber, type PipelineId } from "./task-board";

export const MAX_AI_TEXT = 4000;
export const MAX_AI_IMAGES = 3;
export const MAX_AI_IMAGE_BYTES = 4 * 1024 * 1024;

/** План, который помощник предлагает мастеру. Пустая строка — «не менять». */
export type AiPlan = {
  taskId: string | null;
  title: string;
  clientName: string;
  phone: string;
  pipeline: PipelineId;
  stage: string;
  note: string;
  nextAction: string;
  nextAt: string;
  assigneePhone: string;
  summary: string;
};

export type AiTaskRef = { id: string; pipeline: PipelineId; stage: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Проверяет ответ модели: задача должна существовать, этап — быть в воронке, мастер — из списка. */
export function parseAiPlan(raw: string, tasks: AiTaskRef[], masterPhones: string[]): AiPlan | null {
  let o: Record<string, unknown>;
  try { const v: unknown = JSON.parse(raw); if (!v || typeof v !== "object") return null; o = v as Record<string, unknown>; } catch { return null; }
  const id = str(o["taskId"], 20);
  // Модель видит и возвращает номер заявки (с 1001), а действия выполняются по ID записи.
  const task = tasks.find((t) => taskNumber(t.id) === id) ?? null;
  const p = str(o["pipeline"], 20);
  const pipeline: PipelineId = task ? task.pipeline : isPipeline(p) ? p : "service";
  const stageRaw = str(o["stage"], 40);
  const stage = stageRaw && hasStage(pipeline, stageRaw) && stageRaw !== task?.stage ? stageRaw : "";
  const title = str(o["title"], 200);
  const nextAction = str(o["nextAction"], 300);
  const at = str(o["nextAt"], 40);
  const nextAt = nextAction && at && !Number.isNaN(Date.parse(at)) ? new Date(at).toISOString() : "";
  const a = str(o["assigneePhone"], 20);
  const plan: AiPlan = {
    taskId: task?.id ?? null,
    title: task ? "" : title,
    clientName: str(o["clientName"], 120),
    phone: str(o["phone"], 30),
    pipeline,
    stage,
    note: str(o["note"], 2000),
    nextAction: nextAt ? nextAction : "",
    nextAt,
    assigneePhone: masterPhones.includes(a) ? a : "",
    summary: str(o["summary"], 300),
  };
  if (!plan.taskId && plan.title.length < 3) return null;
  if (plan.taskId && !plan.stage && !plan.note && !plan.nextAt && !plan.assigneePhone) return null;
  return plan;
}

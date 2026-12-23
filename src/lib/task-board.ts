import { z } from "zod";
import { DENIS_WORK_PHONE, DENIS_PERSONAL_PHONE, OWNER_NAMES } from "./login";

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

/** Рабочие разделы показывают только открытые задачи; завершённые живут в отдельной правой вкладке. */
export const activeTasks = <T extends { status: string }>(tasks: T[]): T[] => tasks.filter((t) => t.status !== "done");
/** Номер заявки для людей: первая заявка — № 1001. Сам ID записи не меняется, поэтому история, файлы и ссылки сохраняются. */
export const taskNumber = (id: string) => /^\d{1,18}$/.test(id) ? (BigInt(id) + 1000n).toString() : id;
/** Обратное преобразование для поиска: номера до 1001 не существует. */
export function taskIdFromNumber(number: string): string | null {
  const n = number.trim().replace(/^№\s*/, "");
  if (!/^\d{1,18}$/.test(n)) return null;
  const id = BigInt(n) - 1000n;
  return id > 0n ? id.toString() : null;
}
/** Exact lookup by the visible task number, text search otherwise. */
export function searchTasks<T extends { id: string; title: string; name: string | null }>(tasks: T[], query: string): T[] {
  const q = query.trim().toLocaleLowerCase("ru-RU");
  if (!q) return tasks;
  return tasks.filter((t) => /^\d+$/.test(q) ? taskNumber(t.id) === q : `${t.title} ${t.name ?? ""}`.toLocaleLowerCase("ru-RU").includes(q));
}
export const completedTasks = <T extends { status: string; doneAt: string | null; createdAt: string }>(tasks: T[]): T[] =>
  tasks
    .filter((t) => t.status === "done")
    .sort((a, b) => Date.parse(b.doneAt ?? b.createdAt) - Date.parse(a.doneAt ?? a.createdAt));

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
  pipeline: z.enum(["service", "sales", "fn", "ervk", "fn_ofd", "ofd", "marking", "store_prep", "connect"]).optional(),
  amount: z.number().int().min(0).max(10_000_000).optional(),
  contactId: z.string().regex(/^\d+$/).optional(),
  companyId: z.string().regex(/^\d+$/).optional(),
  companyName: z.string().trim().max(200).optional(),
  assigneePhone: z.string().regex(/^\+\d{11,15}$/).optional(),
});
export type BoardTask = {
  id: string; kind: string; status: string; title: string; description: string | null; source: string;
  phone: string | null; name: string | null; inn: string | null; address: string | null; deadline: string | null;
  assigneePhone: string | null; doneNote: string | null; doneAt: string | null; createdAt: string;
  pipeline: PipelineId; stage: string; nextAction: string | null; nextAt: string | null; amount: number | null;
  contactName: string | null; contactPhone: string | null; companyName: string | null; companyInn: string | null;
  /** Зарегистрированный клиент с тем же телефоном (карточка клиента), если он есть. */
  registerBrand?: string | null;
  client?: TaskClient | null;
};
export type TaskClient = {
  number: string; companyName: string; inn: string | null; address: string | null; contactName: string;
  registers: { model: string; serial?: string | undefined; place?: string | undefined }[];
};

/** Client identity for staff headings, without inventing an unnamed customer. */
export function taskClientName(t: Pick<BoardTask, "companyName" | "name" | "contactName" | "contactPhone" | "phone" | "client">): string {
  return [t.client?.companyName, t.companyName, t.client?.contactName, t.name, t.contactName, t.contactPhone, t.phone].find((value) => value?.trim())?.trim() ?? "Клиент не указан";
}

/** Данные клиента для карточки и окна задачи: зарегистрированная карточка дополняет то, что записано в самой задаче. */
export function taskClientInfo(t: Pick<BoardTask, "companyName" | "companyInn" | "name" | "inn" | "address" | "contactName" | "contactPhone" | "phone" | "client" | "registerBrand">) {
  const c = t.client ?? null;
  const clean = (v: string | null | undefined) => v?.trim() || null;
  const heading = taskClientName(t);
  const company = clean(c?.companyName) ?? clean(t.companyName);
  const person = clean(c?.contactName) ?? clean(t.contactName) ?? clean(t.name);
  const key = contactPhoneKey(t.contactPhone ?? t.phone);
  const phone = key ? `+7 ${key.slice(1, 4)} ${key.slice(4, 7)}-${key.slice(7, 9)}-${key.slice(9)}` : clean(t.phone);
  return {
    heading, number: c?.number ?? null, company, inn: clean(c?.inn) ?? clean(t.companyInn) ?? clean(t.inn),
    contact: person && person !== company ? person : null, phone, tel: key ? `+${key}` : clean(t.phone),
    address: clean(t.address) ?? clean(c?.address), registers: c?.registers.length ? c.registers : t.registerBrand ? [{ model: t.registerBrand }] : [],
  };
}
/** Короткая строка под заголовком карточки: без повтора того, что уже стоит в заголовке. */
export function taskClientLine(t: Parameters<typeof taskClientInfo>[0]): string {
  const c = taskClientInfo(t);
  return [c.contact, c.phone, [...new Set(c.registers.map((r) => r.model))].join(", ")].filter((v) => v && v !== c.heading).join(" · ");
}

/** Воронки CRM по образцу AmoCRM: у каждой — свои этапы, последний этап закрывает заявку. */
export const PIPELINES = {
  service: { label: "Выезды и сервис", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["visit", "Выезд / в работе"], ["works_done", "Работы выполнены"], ["closed", "Оценка и закрытие"]] },
  sales: { label: "Продажи касс", stages: [["lead", "Входящий лид"], ["consult", "Консультация"], ["trial_offer", "Предложить бесплатный период сервиса"], ["invoice", "Счёт выставлен"], ["paid", "Оплачено"], ["handed", "Фискализация"], ["service_connect", "Подключение к сервису"], ["handover_training", "Выдача и обучение"], ["review_request", "Запросить отзыв"], ["done", "Выполнено"]] },
  fn: { label: "Техобслуживание", stages: [["ok", "Касса работает"], ["signal", "30 дней до конца ФН"], ["agreed", "Согласована замена"], ["replaced", "ФН обновлён"]] },
  ervk: { label: "ЕРВК", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "Внесение данных"], ["done", "Выполнено"]] },
  fn_ofd: { label: "Замена ФН", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "Замена ФН"], ["done", "Выполнено"]] },
  ofd: { label: "Продление ОФД", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "Проверка / продление"], ["done", "Выполнено"]] },
  marking: { label: "Маркировка", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "Настройка маркировки"], ["done", "Выполнено"]] },
  store_prep: { label: "Подготовка магазина", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "В работе"], ["done", "Выполнено"]] },
  connect: { label: "Подключение к сервису", stages: [["new", "Новая заявка"], ["assigned", "Назначен мастер"], ["processing", "В работе"], ["done", "Подключён"]] },
} as const satisfies Record<string, { label: string; stages: readonly (readonly [string, string])[] }>;
export type PipelineId = keyof typeof PIPELINES;
/** Этапы, которые ведёт AI-помощник («ai») или AI вместе с человеком («mixed»). «Выполнено» всегда ставит человек. */
export const AI_STAGES: Partial<Record<PipelineId, Record<string, "ai" | "mixed">>> = {
  service: { new: "ai" },
  fn: { ok: "ai", signal: "ai" },
  sales: { lead: "ai", consult: "mixed", trial_offer: "ai", invoice: "ai", service_connect: "ai", handover_training: "mixed", review_request: "ai" },
};
export const aiRole = (p: PipelineId, stage: string) => AI_STAGES[p]?.[stage];
export const PIPELINE_IDS = Object.keys(PIPELINES) as PipelineId[];
export const isPipeline = (p: string): p is PipelineId => p in PIPELINES;

/** Воронка по умолчанию для старых заявок без воронки. */
export function defaultPipeline(t: { kind: string; source: string }): PipelineId {
  if (t.source === "fn") return "fn";
  return t.kind === "lead" ? "sales" : "service";
}
export const stageIds = (p: PipelineId): string[] => PIPELINES[p].stages.map((s) => s[0]);
export const hasStage = (p: PipelineId, s: string) => stageIds(p).includes(s);

/** Assignment is supervision; only a human working stage hands the task to its master. */
export function taskNeedsMaster(t: Pick<BoardTask, "status" | "pipeline" | "stage" | "assigneePhone">): boolean {
  return t.status !== "done" && !!t.assigneePhone && hasStage(t.pipeline, t.stage)
    && t.stage !== PIPELINES[t.pipeline].stages[0][0] && aiRole(t.pipeline, t.stage) !== "ai";
}
/** Цвет полоски задачи: оранжевая — новая заявка, синяя — работа началась, зелёная — выполнена. */
export function taskTone(t: Pick<BoardTask, "status" | "pipeline" | "stage">): "new" | "work" | "done" {
  if (t.status === "done") return "done";
  return t.stage === PIPELINES[t.pipeline].stages[0][0] ? "new" : "work";
}
export const MASTER_HANDOFF_STAGE: Record<PipelineId, string> = { service: "assigned", sales: "consult", fn: "agreed", ervk: "assigned", fn_ofd: "assigned", ofd: "assigned", marking: "assigned", store_prep: "assigned", connect: "assigned" };

/** Этап по старому статусу: новая — первый этап, выполнена — последний, в работе — второй. */
export function stageFromStatus(p: PipelineId, status: string): string {
  const ids = stageIds(p);
  if (status === "done") return ids[ids.length - 1] ?? "";
  if (status === "in_progress") return ids[1] ?? "";
  return ids[0] ?? "";
}
/** Статус для истории работ: первый этап — новая, последний — выполнена, иначе в работе. */
export function statusForStage(p: PipelineId, stage: string): TaskStatus {
  const ids = stageIds(p);
  if (stage === ids[0]) return "new";
  if (stage === ids[ids.length - 1]) return "done";
  return "in_progress";
}

/** Правило AmoCRM: у открытой заявки всегда есть следующий шаг; без него или с просрочкой — тревога. */
export function nextActionState(t: { status: string; nextAction: string | null; nextAt: string | null }, now = new Date()): "ok" | "missing" | "overdue" | "closed" {
  if (t.status === "done") return "closed";
  if (!t.nextAction || !t.nextAt) return "missing";
  return new Date(t.nextAt).getTime() < now.getTime() ? "overdue" : "ok";
}

/** Список: сначала самые свежие активные заявки; закрытые — в конце (от последних завершённых). */
export function sortTasksForList<T extends { status: string; nextAction: string | null; nextAt: string | null; createdAt: string; doneAt: string | null }>(tasks: T[], _now = new Date()): T[] {
  const ts = (iso: string | null) => {
    const n = iso ? Date.parse(iso) : Number.NaN;
    return Number.isFinite(n) ? n : 0;
  };
  return [...tasks].sort((a, b) => {
    const aDone = a.status === "done";
    const bDone = b.status === "done";
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone && bDone) {
      return ts(b.doneAt ?? b.createdAt) - ts(a.doneAt ?? a.createdAt);
    }
    return ts(b.createdAt) - ts(a.createdAt);
  });
}

/** Первый шаг по каждой заявке с сайта: выяснить потребности в течение 30 минут. */
export const FIRST_LEAD_ACTION = "Выяснение потребностей и продажа сервиса";
export const FIRST_LEAD_MINUTES = 30;
export function firstLeadStep(now = new Date()): { action: string; at: Date } {
  return { action: FIRST_LEAD_ACTION, at: new Date(now.getTime() + FIRST_LEAD_MINUTES * 60_000) };
}
/** Телефон контакта храним только цифрами с ведущей 7, чтобы одна и та же персона не задваивалась. */
export function contactPhoneKey(phone: string | null | undefined): string | null {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10) d = "7" + d;
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  return /^7\d{10}$/.test(d) ? d : null;
}

export const nextActionSchema = z.object({
  id: z.string().regex(/^\d+$/),
  action: z.string().trim().min(2).max(300),
  at: z.string().datetime({ offset: true }),
});
/** Одна запись мастера по заявке: с датой это запланированное действие, без даты — отметка о сделанном. */
export function taskEntry(text: string, at: string): { kind: "plan"; action: string; at: string } | { kind: "note"; note: string } | { kind: "error"; error: string } {
  const value = text.trim();
  if (value.length < 2) return { kind: "error", error: "Напишите, что сделано или что запланировано." };
  if (!at) return { kind: "note", note: value };
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return { kind: "error", error: "Проверьте дату и время." };
  if (value.length > 300) return { kind: "error", error: "Для запланированного действия нужен короткий текст: до 300 символов." };
  return { kind: "plan", action: value, at: when.toISOString() };
}
export const stageMoveSchema = z.object({ id: z.string().regex(/^\d+$/), stage: z.string().max(40), note: z.string().trim().max(2000).optional() });

/** Официальные мастера, которых можно назначить ответственными, кроме зарегистрированных мастеров. Анастасия — не мастер, она только смотрит и ставит задачи. */
export const TASK_MASTERS: Master[] = [{ phone: DENIS_WORK_PHONE, name: "Денис Иващенко" }];
export const initialTaskMaster = (phone?: string | null): string | null =>
  phone && canonPhone(phone) === DENIS_PERSONAL_PHONE ? DENIS_WORK_PHONE : phone || TASK_MASTERS[0]?.phone || null;
export type Master = { phone: string; name: string };
export const canonPhone = (p: string) => `+${p.replace(/\D/g, "")}`;
/** Список для выпадающего меню: официальные мастера и активные мастера из базы, без повторов. */
export function mergeMasters(extra: Master[]): Master[] {
  const out = new Map<string, Master>();
  for (const m of [...TASK_MASTERS, ...extra]) { const k = canonPhone(m.phone); if (k !== DENIS_PERSONAL_PHONE && !out.has(k)) out.set(k, { phone: k, name: m.name }); }
  return [...out.values()];
}
export const masterName = (masters: Master[], phone: string | null) =>
  phone ? masters.find((m) => m.phone === canonPhone(phone))?.name
    ?? (canonPhone(phone) === DENIS_PERSONAL_PHONE ? OWNER_NAMES[DENIS_PERSONAL_PHONE] : undefined) ?? phone : null;
export const stageName = (p: PipelineId, stage: string) => PIPELINES[p].stages.find((x) => x[0] === stage)?.[1] ?? stage;
/** Запись истории о переносе задачи между этапами. */
export const stageMoveText = (p: PipelineId, from: string, to: string) => `Этап: ${stageName(p, from)} → ${stageName(p, to)}`;
export type TaskEvent = { at: string; by: string | null; text: string };
export const assignSchema = z.object({ id: z.string().regex(/^\d+$/), assigneePhone: z.string().regex(/^\+\d{11,15}$/) });

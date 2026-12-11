import { initialTaskMaster, statusForStage, type BoardTask, type PipelineId } from "./task-board";

/** Примеры сделок только для предпросмотра, где нет базы мастеркасс.рф; ничего не сохраняют. */
export function demoTasks(now = Date.now()): BoardTask[] {
  const iso = (min: number) => new Date(now + min * 60_000).toISOString();
  const base = { kind: "lead", description: null, deadline: null, assigneePhone: initialTaskMaster(), doneNote: null, doneAt: null, address: null } as const;
  const mk = (id: string, pipeline: PipelineId, stage: string, t: Partial<BoardTask>): BoardTask => ({
    ...base, id, pipeline, stage, status: statusForStage(pipeline, stage), title: "", source: "site", phone: null, name: null, inn: null,
    nextAction: null, nextAt: null, amount: null, contactName: null, contactPhone: null, companyName: null, companyInn: null, createdAt: iso(-20), ...t,
  });
  return [
    mk("1048", "sales", "lead", {
      title: "Пример: заявка с сайта — подключить сервис", name: "Ольга Смирнова", phone: "+79185550101",
      contactName: "Ольга Смирнова", contactPhone: "79185550101", companyName: "ИП Смирнова (кофейня «Зерно»)", companyInn: "616512345678",
      description: "Хочет обслуживание двух касс Эвотор и МК Бонус.", nextAction: "Выяснение потребностей и продажа сервиса", nextAt: iso(10), amount: 3850,
    }),
    mk("1049", "service", "assigned", {
      title: "Пример: выезд — касса не печатает чек", name: "Магазин «Фермер»", phone: "+79185550202", kind: "task", source: "engineer",
      address: "Батайск, ул. Ленина, 8", nextAction: "Выезд на точку", nextAt: iso(-30),
    }),
    mk("1050", "fn", "signal", {
      title: "Пример: ФН заканчивается через 24 дня", name: "Кофейня «Утро», точка №2", phone: "+79185551234", kind: "task", source: "fn",
      nextAction: "Позвонить и согласовать замену", nextAt: iso(24 * 60),
    }),
  ];
}

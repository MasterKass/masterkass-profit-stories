import { initialTaskMaster, statusForStage, type BoardTask, type PipelineId, type TaskEvent } from "./task-board";

export function demoTaskHistory(id: string, now = Date.now()): TaskEvent[] {
  if (id !== "1051") return [];
  return [
    { at: new Date(now - 10 * 60_000).toISOString(), by: "AI-помощник (пример)", text: "Сделано: Поступил звонок, клиент наш, хочет установить ещё одну кассу. Выяснили, утвердили — подходит Эвотор 5i. Установку согласовали на 16 декабря. Счёт выставили, ждём оплаты." },
    { at: new Date(now - 15 * 60_000).toISOString(), by: "AI-помощник (пример)", text: "Согласовали модель Эвотор 5i и срок установки — 16 декабря." },
    { at: new Date(now - 20 * 60_000).toISOString(), by: "AI-помощник (пример)", text: "Поступил звонок. Действующий клиент хочет установить ещё одну кассу." },
  ];
}

/** Примеры сделок только для предпросмотра, где нет базы мастеркасс.рф; ничего не сохраняют. */
export function demoTasks(now = Date.now()): BoardTask[] {
  const iso = (min: number) => new Date(now + min * 60_000).toISOString();
  const base = { kind: "lead", description: null, deadline: null, assigneePhone: initialTaskMaster(), doneNote: null, doneAt: null, address: null } as const;
  const mk = (id: string, pipeline: PipelineId, stage: string, t: Partial<BoardTask>): BoardTask => ({
    ...base, id, pipeline, stage, status: statusForStage(pipeline, stage), title: "", source: "site", phone: null, name: null, inn: null,
    nextAction: null, nextAt: null, amount: null, contactName: null, contactPhone: null, companyName: null, companyInn: null, createdAt: iso(-20), ...t,
  });
  return [
    mk("1051", "sales", "invoice", {
      title: "Установка ещё одной кассы Эвотор 5i", name: "Кафе «Арабика»", source: "phone",
      description: "Поступил звонок, клиент наш, хочет установить ещё одну кассу. Выяснили, утвердили — подходит Эвотор 5i. Установку согласовали на 16 декабря. Счёт выставили, ждём оплаты.",
      nextAction: "Проверить оплату счёта", nextAt: iso(24 * 60),
    }),
    mk("1048", "sales", "lead", {
      title: "Пример: заявка с сайта — подключить сервис", name: "Ольга Смирнова", phone: "+79185550101",
      contactName: "Ольга Смирнова", contactPhone: "79185550101", companyName: "ИП Смирнова (кофейня «Зерно»)", companyInn: "616512345678",
      client: { number: "1007", companyName: "ИП Смирнова (кофейня «Зерно»)", inn: "616512345678", address: "Ростов-на-Дону, ул. Пушкинская, 104", contactName: "Ольга Смирнова", registers: [{ model: "Эвотор 7.2", place: "Зал" }, { model: "Эвотор 5i", place: "Вынос" }] },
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

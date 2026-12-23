import { describe, expect, it } from "vitest";
import { taskClientInfo, taskClientLine, taskTone } from "./task-board";
import { activeTasks, canMove, completedTasks, doneThisMonth, initialTaskMaster, MASTER_HANDOFF_STAGE, newTaskSchema, taskClientName, taskNeedsMaster } from "./task-board";

describe("первичная обработка и передача мастеру", () => {
  const initial = { pipeline: "service" as const, stage: "new", status: "new", assigneePhone: "+79034021777" };
  it("новая заявка закрепляется за Денисом без передачи в ручную работу", () => {
    expect(initialTaskMaster()).toBe("+79614223383");
    expect(taskNeedsMaster(initial)).toBe(false);
  });
  it("старое назначение Дениса переводится на рабочий номер, но не создаёт второго мастера", () => {
    expect(initialTaskMaster("+79034021777")).toBe("+79614223383");
    expect(initialTaskMaster("79034021777")).toBe("+79614223383");
    expect(mergeMasters([{ phone: "79034021777", name: "Денис" }])).toEqual([{ phone: "+79614223383", name: "Денис Иващенко" }]);
  });
  it("сохраняет выбранного ответственного вместо замены на мастера по умолчанию", () => {
    expect(initialTaskMaster("+79181234567")).toBe("+79181234567");
  });
  it("передача мастеру и выезд требуют его действия независимо от следующего шага", () => {
    expect(MASTER_HANDOFF_STAGE.service).toBe("assigned");
    expect(taskNeedsMaster({ ...initial, stage: "assigned", status: "in_progress" })).toBe(true);
    expect(taskNeedsMaster({ ...initial, stage: "visit", status: "in_progress" })).toBe(true);
  });
  it("этап обработки AI не передаёт заявку мастеру", () => {
    expect(taskNeedsMaster({ ...initial, pipeline: "sales", stage: "invoice", status: "in_progress" })).toBe(false);
    expect(taskNeedsMaster({ ...initial, pipeline: "fn", stage: "signal", status: "in_progress" })).toBe(false);
  });
  it("завершённая заявка или заявка без мастера не требует ручного действия", () => {
    expect(taskNeedsMaster({ ...initial, stage: "visit", status: "done" })).toBe(false);
    expect(taskNeedsMaster({ ...initial, stage: "visit", assigneePhone: null })).toBe(false);
  });
});

describe("идентификация клиента заявки", () => {
  const client = { companyName: "Салон красоты", name: "Ирина", contactName: "Контакт", contactPhone: "79000000001", phone: "+79000000002" };
  it("выбирает название компании раньше контактного лица", () => {
    expect(taskClientName(client)).toBe("Салон красоты");
  });
  it("использует имя Ирина, если компания не указана", () => {
    expect(taskClientName({ ...client, companyName: null })).toBe("Ирина");
  });
  it("не придумывает имя при отсутствии данных клиента", () => {
    expect(taskClientName({ companyName: null, name: null, contactName: null, contactPhone: null, phone: null })).toBe("Клиент не указан");
  });
  const card = { number: "1007", companyName: "ИП Смирнова", inn: "616512345678", address: "Ростов-на-Дону, ул. Красивая, 26", contactName: "Ольга", registers: [{ model: "Эвотор 6" }] };
  const bare = { companyName: null, companyInn: null, name: "Ирина", inn: null, address: null, contactName: null, contactPhone: null, phone: "8 (906) 452-52-00" };
  it("зарегистрированный клиент с тем же телефоном даёт задаче компанию, ИНН, адрес и кассы", () => {
    expect(taskClientName({ ...bare, client: card })).toBe("ИП Смирнова");
    expect(taskClientInfo({ ...bare, client: card })).toMatchObject({ number: "1007", company: "ИП Смирнова", inn: "616512345678", contact: "Ольга", phone: "+7 906 452-52-00", tel: "+79064525200", address: "Ростов-на-Дону, ул. Красивая, 26", registers: [{ model: "Эвотор 6" }] });
  });
  it("на карточке показывает контакт и телефон, не повторяя заголовок", () => {
    expect(taskClientLine({ ...bare, client: card })).toBe("Ольга · +7 906 452-52-00 · Эвотор 6");
    expect(taskClientLine(bare)).toBe("+7 906 452-52-00");
    expect(taskClientLine({ ...bare, name: null, phone: null })).toBe("");
  });
});

describe("доска задач", () => {
  it("принимает ИНН клиента из 10 или 12 цифр без потери начального нуля", () => {
    expect(newTaskSchema.parse({ title: "Выезд", inn: "0123456789" }).inn).toBe("0123456789");
    expect(newTaskSchema.parse({ title: "Выезд", inn: "123456789012" }).inn).toBe("123456789012");
  });
  it("позволяет создать заявку без ИНН", () => {
    expect(newTaskSchema.parse({ title: "Выезд" }).inn).toBeUndefined();
  });
  it("отклоняет ИНН с неверной длиной или буквами", () => {
    for (const inn of ["123456789", "12345678901", "1234567890123", "123456789a"]) {
      expect(newTaskSchema.safeParse({ title: "Выезд", inn }).success).toBe(false);
    }
  });
  it("новую можно взять в работу или закрыть, выполненную — только вернуть в работу", () => {
    expect(canMove("new", "in_progress")).toBe(true);
    expect(canMove("done", "new")).toBe(false);
    expect(canMove("done", "in_progress")).toBe(true);
  });
  it("переносит завершённые из рабочих разделов в отдельный список, свежие — первыми", () => {
    const list = [
      { id: "old", status: "done", doneAt: "2026-12-01T10:00:00Z", createdAt: "2026-11-30T10:00:00Z" },
      { id: "active", status: "in_progress", doneAt: null, createdAt: "2026-12-02T10:00:00Z" },
      { id: "new", status: "done", doneAt: "2026-12-10T10:00:00Z", createdAt: "2026-12-01T10:00:00Z" },
    ];
    expect(activeTasks(list).map((t) => t.id)).toEqual(["active"]);
    expect(completedTasks(list).map((t) => t.id)).toEqual(["new", "old"]);
  });
  it("история месяца учитывает только выполненные в текущем месяце", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    const list = [
      { status: "done", doneAt: "2026-12-02T10:00:00Z" },
      { status: "done", doneAt: "2026-11-30T10:00:00Z" },
      { status: "in_progress", doneAt: null },
    ];
    expect(doneThisMonth(list, now)).toHaveLength(1);
  });
});

import { aiRole, masterName, mergeMasters, PIPELINES, stageMoveText, statusForStage } from "./task-board";
describe("отдельная воронка ЕРВК", () => {
  it("принимает создание задачи и закрывается только последним этапом", () => {
    expect(newTaskSchema.parse({ title: "Внесение данных", pipeline: "ervk" }).pipeline).toBe("ervk");
    expect(statusForStage("ervk", "new")).toBe("new");
    expect(statusForStage("ervk", "processing")).toBe("in_progress");
    expect(statusForStage("ervk", "done")).toBe("done");
    expect(MASTER_HANDOFF_STAGE.ervk).toBe("assigned");
  });
});
describe("новые направления обращений", () => {
  it.each(["fn_ofd", "ofd", "marking", "store_prep", "connect"] as const)("принимает задачу %s, передаёт мастеру и завершает последним этапом", (pipeline) => {
    expect(newTaskSchema.parse({ title: "Обращение", pipeline }).pipeline).toBe(pipeline);
    expect(statusForStage(pipeline, "new")).toBe("new");
    expect(statusForStage(pipeline, "processing")).toBe("in_progress");
    expect(statusForStage(pipeline, "done")).toBe("done");
    expect(MASTER_HANDOFF_STAGE[pipeline]).toBe("assigned");
    expect(taskNeedsMaster({ pipeline, stage: "assigned", status: "in_progress", assigneePhone: "+79034021777" })).toBe(true);
  });
});
describe("ответственный мастер и история", () => {
  it("в списке мастеров Денис, а Анастасии нет", () => {
    const m = mergeMasters([{ phone: "79181234567", name: "Иван" }]);
    expect(m.map((x) => x.name)).toEqual(["Денис Иващенко", "Иван"]);
    expect(m.some((x) => x.phone === "+79064525200")).toBe(false);
    expect(m.find((x) => x.name === "Денис Иващенко")?.phone).toBe("+79614223383");
    expect(m.some((x) => x.phone === "+79034021777")).toBe(false);
    expect(masterName(m, "+79181234567")).toBe("Иван");
  });
  it("история старых заявок не раскрывает личный телефон Дениса клиенту", () => {
    expect(masterName(mergeMasters([]), "79034021777")).toBe("Денис Иващенко");
  });
  it("перенос этапа записывается как «откуда → куда»", () => {
    expect(stageMoveText("service", "new", "visit")).toMatch(/^Этап: .+ → .+$/);
  });
});

describe("этап «Выполнено»", () => {
  it("не помечен как ведущий ИИ ни в одной воронке", () => {
    for (const p of ["service", "sales", "fn", "ervk", "fn_ofd", "ofd", "marking", "store_prep", "connect"] as const) {
      const stages = PIPELINES[p].stages;
      const last = stages[stages.length - 1];
      expect(last).toBeDefined();
      if (!last) throw new Error("Нет завершающего этапа");
      expect(aiRole(p, last[0])).toBeUndefined();
    }
    expect(aiRole("sales", "done")).toBeUndefined();
  });
  it("рабочие этапы продаж остаются за ИИ", () => {
    expect(aiRole("sales", "lead")).toBe("ai");
    expect(aiRole("sales", "consult")).toBe("mixed");
  });
});

describe("цвет полоски задачи", () => {
  it("новая заявка — оранжевая, начатая работа — синяя, выполненная — зелёная", () => {
    expect(taskTone({ pipeline: "service", stage: "new", status: "new" })).toBe("new");
    expect(taskTone({ pipeline: "sales", stage: "lead", status: "new" })).toBe("new");
    expect(taskTone({ pipeline: "service", stage: "assigned", status: "in_progress" })).toBe("work");
    expect(taskTone({ pipeline: "sales", stage: "invoice", status: "in_progress" })).toBe("work");
    expect(taskTone({ pipeline: "service", stage: "assigned", status: "done" })).toBe("done");
  });
});

describe("запись мастера по заявке", () => {
  it("без даты становится отметкой о сделанном", async () => {
    const { taskEntry } = await import("./task-board");
    expect(taskEntry("  Позвонил, клиент ждёт выезда ", "")).toEqual({ kind: "note", note: "Позвонил, клиент ждёт выезда" });
  });
  it("с датой становится запланированным действием", async () => {
    const { taskEntry } = await import("./task-board");
    expect(taskEntry("Выезд на замену ФН", "2026-12-23T11:00:00+03:00")).toEqual({ kind: "plan", action: "Выезд на замену ФН", at: "2026-12-23T08:00:00.000Z" });
  });
  it("без текста не сохраняется даже с датой", async () => {
    const { taskEntry } = await import("./task-board");
    expect(taskEntry(" ", "2026-12-23T11:00").kind).toBe("error");
  });
});

it("после правки контакта заголовок заявки без компании использует сохранённое имя", () => {
  expect(taskClientName({ companyName: null, name: "Старое имя", contactName: null, contactPhone: null, phone: "79005551234", client: { number: "1", companyName: "", inn: null, address: null, contactName: "Новое имя", registers: [] } })).toBe("Новое имя");
});

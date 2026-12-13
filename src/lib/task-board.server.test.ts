import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("./staff-db.server", () => ({
  local: async () => Object.assign(db.query, { begin: (fn: (tx: unknown) => unknown) => fn(db.query) }),
  usesLocalDb: () => true,
  dbListEngineers: async () => [],
}));
vi.mock("./employees.server", () => ({ getDisplayName: async () => null }));

import { createOwnTask, getTask, listBoard, listClientWork, setStage } from "./task-board.server";

describe("ИНН в сохранённой заявке", () => {
  beforeEach(() => db.query.mockReset());

  it("записывает ИНН отдельным полем и возвращает его в карточке и списке", async () => {
    const inn = "0123456789";
    db.query.mockResolvedValueOnce([{ id: 7 }]).mockResolvedValueOnce([{ id: 42 }]);
    expect(await createOwnTask({ title: "Выезд", inn }, "79000000000", true)).toBe("42");
    const call = db.query.mock.calls.find((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"));
    if (!call) throw new Error("Запись не выполнена");
    expect(Array.from(call[0] as TemplateStringsArray).join("?")).toContain("name, inn, address");
    expect(call[5]).toBe(inn);

    const row = { id: 42, kind: "task", status: "new", title: "Выезд", source: "engineer", inn, created_at: "2026-12-07T12:00:00Z" };
    db.query.mockResolvedValueOnce([row]);
    expect((await getTask("42"))?.inn).toBe(inn);
    db.query.mockResolvedValueOnce([row]);
    expect((await listBoard("79000000000", false))?.[0]?.inn).toBe(inn);
  });

  it("возвращает пустое значение для прежних заявок без ИНН", async () => {
    db.query.mockResolvedValueOnce([{ id: 1, kind: "task", status: "new", title: "Выезд", source: "engineer", created_at: "2026-12-07T12:00:00Z" }]);
    expect((await getTask("1"))?.inn).toBeNull();
  });
});

describe("история работ клиента", () => {
  beforeEach(() => db.query.mockReset());
  it("читает только по каноническому телефону клиента без доступа ко всем заявкам", async () => {
    db.query.mockResolvedValue([]);
    expect(await listClientWork("+7 (918) 555-01-01")).toEqual([]);
    const call = db.query.mock.calls[0];
    if (!call) throw new Error("Чтение не выполнено");
    expect(call.slice(1)).toEqual(["79185550101", "79185550101"]);
    expect(Array.from(call[0] as TemplateStringsArray).join("?")).toContain("WHERE regexp_replace");
  });
  it("после закрытия результат читается в клиентский отчёт с тем же номером", async () => {
    const row = { id: 1048, kind: "task", status: "done", title: "Замена ФН", source: "engineer", created_at: "2026-12-11T09:20:00Z", done_note: "Заменён ФН, проверен чек", done_at: "2026-12-11T09:30:00Z" };
    db.query.mockImplementation((parts?: TemplateStringsArray) => {
      const text = Array.from(parts ?? []).join("?");
      if (text.includes("SELECT t.*")) return Promise.resolve([row]);
      if (text.includes("UPDATE mk_tasks")) return Promise.resolve([{ id: 1048 }]);
      return Promise.resolve([]);
    });
    expect(await setStage("1048", "service", "closed", "+79034021777", "Заменён ФН, проверен чек", "visit", true)).toBe(true);
    const works = await listClientWork("+79185550101");
    expect(works?.[0]?.id).toBe("1048");
    expect(works?.[0]?.result).toBe("Заменён ФН, проверен чек");
    const update = db.query.mock.calls.find((c) => Array.from((c[0] ?? []) as TemplateStringsArray).join("").includes("UPDATE mk_tasks"));
    if (!update) throw new Error("Закрытие не выполнено");
    expect(update).toContain("Заменён ФН, проверен чек");
  });
});

describe("ответственный и история передачи", () => {
  beforeEach(() => db.query.mockReset());
  it("при создании «Хозяином» сохраняет Дениса ответственным по умолчанию", async () => {
    db.query.mockResolvedValue([{ id: 1048 }]);
    expect(await createOwnTask({ title: "Выезд" }, "+79064525200", true)).toBe("1048");
    const insert = db.query.mock.calls.find((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"));
    expect(insert?.[8]).toBe("+79034021777");
  });
  it("при создании другим мастером назначает ответственным его, а не Дениса", async () => {
    db.query.mockResolvedValue([{ id: 1049 }]);
    expect(await createOwnTask({ title: "Выезд" }, "+79181234567", false)).toBe("1049");
    const insert = db.query.mock.calls.find((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"));
    expect(insert?.[8]).toBe("+79181234567");
    expect(insert?.[9]).toBe("+79181234567");
  });
  it("передача на выезд записывается с мастером и автором, не меняя ответственного", async () => {
    db.query.mockImplementation((parts?: TemplateStringsArray) => Promise.resolve(Array.from(parts ?? []).join("").includes("UPDATE mk_tasks") ? [{ id: 1048, assignee_phone: "+79034021777" }] : []));
    expect(await setStage("1048", "service", "visit", "+79064525200", undefined, "new", false)).toBe(true);
    const event = db.query.mock.calls.find((c) => Array.from((c[0] ?? []) as TemplateStringsArray).join("").includes("INSERT INTO mk_task_events"));
    expect(event?.slice(1)).toContain("+79064525200");
    expect(event?.slice(1)).toContain("Этап: Новая заявка → Выезд / в работе. Передано мастеру: Денис Иващенко");
  });
});
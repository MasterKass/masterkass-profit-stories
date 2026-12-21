import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn(), log: vi.fn(), client: vi.fn() }));
vi.mock("./staff-db.server", () => ({
  usesLocalDb: () => true,
  local: async () => Object.assign(db.query, { begin: (fn: (tx: unknown) => unknown) => fn(db.query) }),
}));
vi.mock("./task-board.server", () => ({ logEvent: db.log }));
vi.mock("./client-cards.server", () => ({ rememberSiteClient: db.client }));
import { addTask } from "./tasks.server";

describe("ответственный входящей заявки", () => {
  beforeEach(() => { db.query.mockReset(); db.log.mockReset(); db.client.mockReset(); db.query.mockResolvedValue([{ id: 1048 }]); });
  it.each(["lead", "task"] as const)("закрепляет %s за Денисом и сохраняет исходную историю", async (kind) => {
    expect(await addTask({ kind, title: "Касса не печатает", source: "site", description: "Ирина сообщила о застрявшей ленте" })).toEqual({ ok: true, id: "1048" });
    const insert = db.query.mock.calls.find((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"));
    expect(insert?.slice(1)).toContain("+79614223383");
    expect(db.log).toHaveBeenCalledWith("1048", "Система", "Заявка поступила: С сайта. Первичная обработка AI. Ирина сообщила о застрявшей ленте");
  });
  it("любая заявка с телефоном пополняет базу клиентов, а повтор телефона всё равно создаёт задачу", async () => {
    for (const title of ["Установка кассы", "Подписка на Пульс"]) expect(await addTask({ kind: "lead", title, source: "site", phone: "+79005551234", name: "Анна", email: "a@b.ru" })).toEqual({ ok: true, id: "1048" });
    expect(db.query.mock.calls.filter((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"))).toHaveLength(2);
    expect(db.client).toHaveBeenCalledTimes(2);
    expect(db.client).toHaveBeenCalledWith(expect.objectContaining({ phone: "+79005551234", name: "Анна", email: "a@b.ru" }));
  });
  it("несохранённая заявка не создаёт клиента", async () => {
    db.query.mockRejectedValue(new Error("db down"));
    expect(await addTask({ kind: "lead", title: "Заявка", source: "site", phone: "+79005551234" })).toEqual({ ok: false, error: "save_error" });
    expect(db.client).not.toHaveBeenCalled();
  });
});

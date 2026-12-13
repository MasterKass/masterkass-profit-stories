import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(), create: vi.fn(), get: vi.fn(), list: vi.fn(), events: vi.fn(), masters: vi.fn(),
  assign: vi.fn(), next: vi.fn(), stage: vi.fn(), status: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator = (d: unknown): unknown => d;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validator = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => (input?: { data?: unknown }) => h({ data: validator(input?.data) }),
  };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("./task-board.server", () => ({
  createOwnTask: mocks.create, getTask: mocks.get, listBoard: mocks.list, listEvents: mocks.events,
  listMasters: mocks.masters, setAssignee: mocks.assign, setNextAction: mocks.next, setStage: mocks.stage, setStatus: mocks.status,
}));

import { addMyTask, moveStage, planNext } from "./task-board.functions";

const phone = "+79181234567";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ role: "engineer", phone });
  mocks.create.mockResolvedValue("42");
  mocks.get.mockResolvedValue({ id: "42", assigneePhone: phone, pipeline: "service", stage: "new", status: "new" });
  mocks.masters.mockResolvedValue([{ phone, name: "Иван Петров" }]);
  mocks.stage.mockResolvedValue(true);
  mocks.next.mockResolvedValue(true);
});

describe("создание задачи мастером через AI-помощника", () => {
  it("назначает задачу создавшему мастеру и позволяет сразу задать этап и следующий шаг", async () => {
    expect(await addMyTask({ data: { title: "Выезд к клиенту" } })).toEqual({ ok: true, id: "42" });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ title: "Выезд к клиенту" }), phone, false);
    expect(await moveStage({ data: { id: "42", stage: "assigned" } })).toEqual({ ok: true });
    expect(await planNext({ data: { id: "42", action: "Позвонить клиенту", at: "2026-12-14T09:00:00.000Z" } })).toEqual({ ok: true });
    expect(mocks.stage).toHaveBeenCalledWith("42", "service", "assigned", phone, undefined, "new", true);
    expect(mocks.next).toHaveBeenCalledWith("42", "Позвонить клиенту", "2026-12-14T09:00:00.000Z");
  });

  it("сохраняет Дениса ответственным по умолчанию при создании «Хозяином»", async () => {
    mocks.session.mockResolvedValue({ role: "owner", phone: "+79064525200" });
    expect((await addMyTask({ data: { title: "Выезд к клиенту" } })).ok).toBe(true);
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ title: "Выезд к клиенту" }), "+79064525200", true);
  });
});

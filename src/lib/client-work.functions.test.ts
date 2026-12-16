import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), list: vi.fn(), header: vi.fn(), role: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ handler: (fn: () => unknown) => fn }) }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: mocks.header }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("./task-board.server", () => ({ listClientWork: mocks.list }));
vi.mock("./employees.server", () => ({ getLoginRole: mocks.role }));
import { myClientWork } from "./client-work.functions";

describe("доступ к работам клиента", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.role.mockResolvedValue("director"); });
  it("без сессии не читает работы", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await myClientWork()).ok).toBe(false);
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("берёт телефон только из проверенной сессии и запрещает общий кэш", async () => {
    mocks.session.mockResolvedValue({ phone: "+79185550101", role: "director" });
    mocks.list.mockResolvedValue([{ id: "1048", result: "Заменён ФН" }]);
    const response = await myClientWork();
    expect(response.ok).toBe(true);
    expect(mocks.list).toHaveBeenCalledWith("+79185550101");
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "no-store");
  });
  it("перепроверяет доступ старой клиентской сессии", async () => {
    mocks.session.mockResolvedValue({ phone: "+79185550101", role: "director" });
    mocks.role.mockResolvedValue(null);
    expect((await myClientWork()).ok).toBe(false);
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("отклоняет вход мастера в клиентское чтение", async () => {
    mocks.session.mockResolvedValue({ phone: "+79034021777", role: "engineer" });
    expect((await myClientWork()).ok).toBe(false);
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
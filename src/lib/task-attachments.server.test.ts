import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ query: vi.fn(), log: vi.fn() }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => true, local: async () => Object.assign(mocks.query, { begin: (fn: (tx: unknown) => unknown) => fn(mocks.query) }) }));
vi.mock("./task-board.server", () => ({ logEvent: mocks.log }));
import { deleteTaskFile, listTaskFiles, readTaskFile, saveTaskFile } from "./task-attachments.server";
const id = "bc2b36f0-2b80-4faf-b5eb-cc2a8f0ea43b";
const row = { id, name: "акт.pdf", mime: "application/pdf", size: 9, created_at: "2026-12-10T21:00:00Z", by_phone: "+79034021777" };
beforeEach(() => vi.clearAllMocks());
describe("Хранение файлов задач", () => {
  it("записывает бинарное содержимое и событие с автором", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\n");
    mocks.query.mockResolvedValueOnce([{ id: 42 }]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([row]);
    expect((await saveTaskFile("42", row.name, row.mime, bytes, row.by_phone))?.id).toBe(id);
    const call = mocks.query.mock.calls[2];
    expect(call?.slice(1)).toEqual(["42", "акт.pdf", "application/pdf", 9, "JVBERi0xLjcK", "+79034021777"]);
    expect(mocks.log).toHaveBeenCalledWith("42", "+79034021777", "Прикреплён файл: акт.pdf");
  });
  it("не допускает больше двадцати вложений", async () => {
    mocks.query.mockResolvedValueOnce([{ id: 42 }]).mockResolvedValueOnce([{ n: 20 }]);
    expect(await saveTaskFile("42", row.name, row.mime, new Uint8Array([1]), row.by_phone)).toBeNull();
    expect(mocks.query).toHaveBeenCalledTimes(2);
    expect(mocks.log).not.toHaveBeenCalled();
  });
  it("не сохраняет вложение несуществующей задачи", async () => {
    mocks.query.mockResolvedValueOnce([]);
    expect(await saveTaskFile("42", row.name, row.mime, new Uint8Array([1]), row.by_phone)).toBeNull();
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
  it("читает только файлы указанной задачи и не включает содержимое в список", async () => {
    mocks.query.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ ...row, base64: "JVBERi0xLjcK" }]);
    expect(await listTaskFiles("42")).toEqual([{ id, name: row.name, mime: row.mime, size: 9, at: "2026-12-10T21:00:00.000Z", by: row.by_phone }]);
    expect((await readTaskFile("42", id))?.base64).toBe("JVBERi0xLjcK");
    const call = mocks.query.mock.calls[1];
    expect(call?.slice(1)).toEqual(["42", id]);
  });
  it("удаляет файл только из указанной задачи и записывает историю", async () => {
    mocks.query.mockResolvedValueOnce([{ name: row.name }]);
    expect(await deleteTaskFile("42", id, row.by_phone)).toBe(true);
    expect(mocks.query.mock.calls[0]?.slice(1)).toEqual(["42", id]);
    expect(mocks.log).toHaveBeenCalledWith("42", row.by_phone, "Удалён файл: акт.pdf");
  });
});
// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), task: vi.fn(), list: vi.fn(), save: vi.fn(), read: vi.fn(), remove: vi.fn() }));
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
vi.mock("./task-board.server", () => ({ getTask: mocks.task }));
vi.mock("./task-attachments.server", () => ({ listTaskFiles: mocks.list, saveTaskFile: mocks.save, readTaskFile: mocks.read, deleteTaskFile: mocks.remove }));
import { downloadTaskFile, removeTaskFile, taskFiles, uploadTaskFile } from "./task-attachments.functions";
const id = "bc2b36f0-2b80-4faf-b5eb-cc2a8f0ea43b";
const file = { id, name: "акт.pdf", mime: "application/pdf", size: 9, at: "2026-12-10T21:00:00Z", by: "+79034021777" };
const uploadData = () => { const form = new FormData(); form.set("taskId", "42"); form.set("file", new File(["%PDF-1.7\n"], "акт.pdf")); return form; };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ role: "engineer", phone: "+79034021777" });
  mocks.task.mockResolvedValue({ assigneePhone: "+79034021777" });
  mocks.list.mockResolvedValue([file]); mocks.save.mockResolvedValue(file);
  mocks.read.mockResolvedValue({ ...file, base64: "JVBERi0xLjcK" }); mocks.remove.mockResolvedValue(true);
});
describe("Серверный доступ к вложениям", () => {
  it("запрещает все действия без входа", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await taskFiles({ data: { taskId: "42" } })).ok).toBe(false);
    expect((await uploadTaskFile({ data: uploadData() })).ok).toBe(false);
    expect((await downloadTaskFile({ data: { taskId: "42", id } })).ok).toBe(false);
    expect((await removeTaskFile({ data: { taskId: "42", id } })).ok).toBe(false);
    expect(mocks.list).not.toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("запрещает все действия мастеру другой задачи", async () => {
    mocks.task.mockResolvedValue({ assigneePhone: "+79180000000" });
    expect((await taskFiles({ data: { taskId: "42" } })).ok).toBe(false);
    expect((await uploadTaskFile({ data: uploadData() })).ok).toBe(false);
    expect((await downloadTaskFile({ data: { taskId: "42", id } })).ok).toBe(false);
    expect((await removeTaskFile({ data: { taskId: "42", id } })).ok).toBe(false);
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("сохраняет файл с автором из сеанса и отдаёт его после повторного чтения", async () => {
    expect((await uploadTaskFile({ data: uploadData() })).ok).toBe(true);
    expect(mocks.save).toHaveBeenCalledWith("42", "акт.pdf", "application/pdf", new TextEncoder().encode("%PDF-1.7\n"), "+79034021777");
    expect((await taskFiles({ data: { taskId: "42" } })).ok).toBe(true);
    expect((await downloadTaskFile({ data: { taskId: "42", id } })).ok).toBe(true);
    expect(mocks.read).toHaveBeenCalledWith("42", id);
    expect((await removeTaskFile({ data: { taskId: "42", id } })).ok).toBe(true);
    expect(mocks.remove).toHaveBeenCalledWith("42", id, "+79034021777");
  });
  it("проверяет содержимое файла перед сохранением", async () => {
    const form = new FormData(); form.set("taskId", "42"); form.set("file", new File(["not a photo"], "касса.jpg", { type: "image/jpeg" }));
    expect((await uploadTaskFile({ data: form })).ok).toBe(false);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("владелец может получить вложение назначенной мастеру задачи", async () => {
    mocks.session.mockResolvedValue({ role: "owner", phone: "+79064525200" });
    expect((await downloadTaskFile({ data: { taskId: "42", id } })).ok).toBe(true);
    expect(mocks.read).toHaveBeenCalledWith("42", id);
  });
});
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { generateResponse } = vi.hoisted(() => ({ generateResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateResponse, GatewayError: class extends Error {} }));
import { proposeTaskPlan } from "./task-ai.server";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test"); vi.stubEnv("YANDEX_API_KEY", "test-key"); vi.stubEnv("YANDEX_FOLDER_ID", "test-folder");
  vi.stubGlobal("fetch", fetchMock); fetchMock.mockReset(); generateResponse.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const input = { text: "Проверил питание", images: [], files: [], tasks: [{ id: "12", title: "Не включается", client: "Клиент", pipeline: "service" as const, stage: "new", next: "" }], masters: [{ phone: "79034021777", name: "Денис" }] };

describe("План мастера через Яндекс", () => {
  it("возвращает только проверенный план без применения к задаче", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ result: { alternatives: [{ status: "ALTERNATIVE_STATUS_FINAL", message: { text: JSON.stringify({ taskId: "1012", note: "Проверил питание", assigneePhone: "unknown", stage: "unknown", summary: "Записать результат" }) } }] } })));
    expect(await proposeTaskPlan(input)).toMatchObject({ ok: true, plan: { taskId: "12", note: "Проверил питание", assigneePhone: "", stage: "" } });
    expect(generateResponse).not.toHaveBeenCalled();
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).jsonSchema.schema.required).toContain("taskId");
  });
  it("объясняет ограничение снимков без отправки в другой сервис", async () => {
    expect(await proposeTaskPlan({ ...input, images: ["data:image/png;base64,test"] })).toMatchObject({ ok: false, error: expect.stringContaining("работает с текстом") });
    expect(fetchMock).not.toHaveBeenCalled(); expect(generateResponse).not.toHaveBeenCalled();
  });
  it("ошибка Яндекса не вызывает повтор и переключение", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 403 }));
    expect((await proposeTaskPlan(input)).ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1); expect(generateResponse).not.toHaveBeenCalled();
  });
});
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { streamResponse } = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse, GatewayError: class extends Error {} }));
import { answerSiteAi } from "./site-ai.server";
const data = { messages: [{ role: "user" as const, content: "Эвотор 7.2 не включается" }] };
async function* events(items: object[]) { for (const item of items) yield item; }
beforeEach(() => {
  streamResponse.mockReset();
  vi.stubEnv("DATABASE_URL", ""); vi.stubEnv("YANDEX_API_KEY", ""); vi.stubEnv("YANDEX_FOLDER_ID", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("Ответ нейросети на сайте", () => {
  it("на Selectel отвечает через Яндекс и скрывает телефон из истории", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test"); vi.stubEnv("YANDEX_API_KEY", "test-key"); vi.stubEnv("YANDEX_FOLDER_ID", "test-folder");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: { alternatives: [{ status: "ALTERNATIVE_STATUS_FINAL", message: { text: "Уточните модель." } }] } })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await answerSiteAi({ messages: [{ role: "user", content: "Мой телефон +79034021777" }] })).toEqual({ ok: true, text: "Уточните модель." });
    expect(fetchMock.mock.calls[0]![1].body).not.toContain("79034021777");
    expect(streamResponse).not.toHaveBeenCalled();
  });
  it("не переключается на другой сервис после отказа Яндекса", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test");
    expect((await answerSiteAi(data)).ok).toBe(false);
    expect(streamResponse).not.toHaveBeenCalled();
  });
  it("собирает поток и отвечает только после завершения", async () => {
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: "Уточните " }, { type: "response.output_text.delta", delta: "индикатор." }, { type: "response.completed" }]));
    expect(await answerSiteAi(data)).toEqual({ ok: true, text: "Уточните индикатор." });
    expect(streamResponse).toHaveBeenCalledWith(expect.objectContaining({ input: data.messages, instructions: expect.stringContaining("Не советуй вскрывать кассу") }));
  });
  it("не выдаёт оборванный ответ за полный и не повторяет запрос автоматически", async () => {
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: "Откройте" }]));
    expect((await answerSiteAi(data)).ok).toBe(false);
    expect(streamResponse).toHaveBeenCalledTimes(1);
  });
  it("при ошибке не подставляет заготовленный ответ", async () => {
    streamResponse.mockResolvedValue((async function* () { yield { type: "response.output_text.delta", delta: "Начало" }; throw new Error("offline"); })());
    expect(await answerSiteAi(data)).toEqual({ ok: false, error: expect.stringContaining("Не удалось получить ответ ИИ") });
    expect(streamResponse).toHaveBeenCalledTimes(1);
  });
});

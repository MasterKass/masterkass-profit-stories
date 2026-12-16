import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerYandexAi, usesYandexAi } from "./yandex-ai.server";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("YANDEX_API_KEY", "test-key");
  vi.stubEnv("YANDEX_FOLDER_ID", "test-folder");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const input = { instructions: "Помогай по Эвотору", messages: [{ role: "user" as const, content: "Не включается" }] };
const response = (status: string, text = "Проверьте питание.") => new Response(JSON.stringify({ result: { alternatives: [{ status, message: { text } }] } }));

describe("Подключение Яндекса", () => {
  it("отправляет историю и схему на сервер Яндекса", async () => {
    fetchMock.mockResolvedValue(response("ALTERNATIVE_STATUS_FINAL"));
    const schema = { type: "object" };
    expect(await answerYandexAi({ ...input, schema })).toBe("Проверьте питание.");
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://ai.api.cloud.yandex.net/foundationModels/v1/completion");
    expect(options.headers.Authorization).toBe("Api-Key test-key");
    expect(JSON.parse(options.body)).toMatchObject({ modelUri: "gpt://test-folder/yandexgpt/latest", messages: [{ role: "system", text: input.instructions }, { role: "user", text: "Не включается" }], jsonSchema: { schema } });
  });
  it.each(["ALTERNATIVE_STATUS_TRUNCATED_FINAL", "ALTERNATIVE_STATUS_CONTENT_FILTER", "ALTERNATIVE_STATUS_PARTIAL"])("не выдаёт %s за полный ответ", async (status) => {
    fetchMock.mockResolvedValue(response(status));
    await expect(answerYandexAi(input)).rejects.toMatchObject({ code: "incomplete" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([401, 403, 429, 500])("не повторяет запрос при ошибке %s", async (status) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));
    await expect(answerYandexAi(input)).rejects.toMatchObject({ httpStatus: status });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("при потере связи не повторяет запрос и не раскрывает подробности", async () => {
    fetchMock.mockRejectedValue(new Error("private provider payload"));
    await expect(answerYandexAi(input)).rejects.toMatchObject({ code: "network", message: "Yandex AI request failed" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("Selectel остаётся на Яндексе даже без ключа", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test");
    vi.stubEnv("YANDEX_API_KEY", "");
    vi.stubEnv("YANDEX_FOLDER_ID", "");
    expect(usesYandexAi()).toBe(true);
    await expect(answerYandexAi(input)).rejects.toMatchObject({ code: "configuration" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("без настроек Яндекса предпросмотр использует встроенный ИИ", () => {
    vi.stubEnv("YANDEX_API_KEY", ""); vi.stubEnv("YANDEX_FOLDER_ID", "");
    expect(usesYandexAi()).toBe(false);
  });
});
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { streamResponse } = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse, GatewayError: class extends Error {} }));
const { searchKb } = vi.hoisted(() => ({ searchKb: vi.fn() }));
vi.mock("./site-ai-kb.server", () => ({ searchKb }));
import { answerSiteAi } from "./site-ai.server";
const shot = "https://support.evotor.ru/api/article/file/4523";
const article = { id: "t06-a055-p01", topic: 6, official: true, title: "Ошибка 3924", source_url: "https://support.evotor.ru/article/1", part: 1, body: `1. Откройте **Настройки**.\n\n![Иллюстрация](${shot})` };
const photo = "data:image/jpeg;base64,AAAA";
const data = { messages: [{ role: "user" as const, content: "Эвотор 7.2 не включается" }] };
async function* events(items: object[]) { for (const item of items) yield item; }
beforeEach(() => {
  streamResponse.mockReset();
  searchKb.mockReset(); searchKb.mockResolvedValue([]);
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
  it("отвечает по найденной статье и показывает её картинку, а выдуманную убирает", async () => {
    searchKb.mockResolvedValue([article]);
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: "1. Откройте Настройки.\n[Картинка 1]\n[Картинка 5]" }, { type: "response.completed" }]));
    const result = await answerSiteAi({ messages: [{ role: "user", content: "Эвотор 7.3, ошибка 3924" }] });
    expect(result).toEqual({ ok: true, text: `1. Откройте Настройки.\n\n![Иллюстрация](${shot})` });
    expect(searchKb).toHaveBeenCalledWith(expect.stringContaining("3924"));
    const sent = streamResponse.mock.calls[0]![0].instructions as string;
    expect(sent).toContain("Ошибка 3924");
    expect(sent).toContain("[Картинка 1]");
    expect(sent).not.toContain(shot);
  });
  it("без номера или текста ошибки сначала уточняет модель и просит фото экрана или чека", async () => {
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: "Какая модель?" }, { type: "response.completed" }]));
    await answerSiteAi({ messages: [{ role: "user", content: "Касса не работает" }] });
    const sent = streamResponse.mock.calls[0]![0].instructions as string;
    expect(sent).toContain("не давай инструкцию наугад");
    expect(sent).toContain("фото экрана кассы с ошибкой или фото чека");
  });
  it("читает текст с фото, ищет по нему статью и возвращает его для следующих вопросов", async () => {
    streamResponse
      .mockResolvedValueOnce(events([{ type: "response.output_text.delta", delta: "Ошибка ФН 212" }, { type: "response.completed" }]))
      .mockResolvedValueOnce(events([{ type: "response.output_text.delta", delta: "Перезагрузите кассу." }, { type: "response.completed" }]));
    const result = await answerSiteAi({ messages: [{ role: "user", content: "Вот что на экране" }], photo });
    expect(result).toEqual({ ok: true, text: "Перезагрузите кассу.", photoText: "Ошибка ФН 212" });
    expect(searchKb).toHaveBeenCalledWith(expect.stringContaining("Ошибка ФН 212"));
    expect(JSON.stringify(streamResponse.mock.calls[0]![0].input)).toContain(photo);
    expect(JSON.stringify(streamResponse.mock.calls[1]![0].input)).not.toContain(photo);
    expect(streamResponse.mock.calls[1]![0].input[0].content).toContain("Текст на фото: «Ошибка ФН 212»");
  });
  it("на Selectel фото читает Яндекс, без передачи другому сервису", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test"); vi.stubEnv("YANDEX_API_KEY", "test-key"); vi.stubEnv("YANDEX_FOLDER_ID", "test-folder");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: { textAnnotation: { fullText: "ОШИБКА 3924" } } })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: { alternatives: [{ status: "ALTERNATIVE_STATUS_FINAL", message: { text: "Проверьте дату." } }] } })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await answerSiteAi({ messages: [{ role: "user", content: "Фото чека" }], photo })).toEqual({ ok: true, text: "Проверьте дату.", photoText: "ОШИБКА 3924" });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://ocr.api.cloud.yandex.net/ocr/v1/recognizeText");
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toMatchObject({ mimeType: "JPEG", content: "AAAA" });
    expect(fetchMock.mock.calls[1]![1].body).toContain("ОШИБКА 3924");
    expect(streamResponse).not.toHaveBeenCalled();
  });
  it("если фото прочитать не удалось, не отвечает наугад", async () => {
    streamResponse.mockResolvedValueOnce(events([{ type: "response.output_text.delta", delta: "Ошиб" }]));
    expect(await answerSiteAi({ messages: [{ role: "user", content: "Фото" }], photo })).toEqual({ ok: false, error: expect.stringContaining("Не удалось прочитать фото") });
    expect(streamResponse).toHaveBeenCalledTimes(1);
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

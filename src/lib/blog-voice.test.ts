// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), transcribe: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (v: unknown): unknown => v;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validate = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: validate(input?.data) }),
  };
  return builder;
} }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ transcribeAudio: mocks.transcribe, GatewayError: class extends Error {} }));
import { appendStory, MAX_VOICE_BYTES, voiceInput } from "./blog-voice";
import { transcribeBlogStory } from "./blog-topics.functions";
function recording(size = 2048, type = "audio/webm") {
  const form = new FormData();
  form.set("audio", new Blob([new Uint8Array(size)], { type }), "story.webm");
  return form;
}
beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue({ role: "owner", phone: "+79000000008" }); });
describe("голосовой рассказ", () => {
  it("добавляет голосовой текст к текущему рассказу, не переписывая его", () => {
    expect(appendStory("Авторский текст. ", "  Проверил ФН.  ")).toBe("Авторский текст. \n\nПроверил ФН.");
    expect(appendStory("", " Проверил ФН. ")).toBe("Проверил ФН.");
  });
  it("пустое распознавание не меняет рассказ, длинный текст не обрезается", () => {
    expect(appendStory("Рассказ", " ")).toBe("Рассказ");
    expect(appendStory("а".repeat(8000), "ФН").length).toBe(8004);
  });
  it.each(["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"])("принимает запись %s", (type) => {
    expect(voiceInput(recording(2048, type)).size).toBe(2048);
  });
  it("не отправляет пустую, слишком большую или неподдерживаемую запись", async () => {
    for (const form of [recording(0), recording(1000), recording(MAX_VOICE_BYTES + 1), recording(2048, "text/plain")]) {
      await expect(transcribeBlogStory({ data: form })).rejects.toThrow();
    }
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });
  it.each([null, { role: "engineer" }, { role: "director" }])("не распознаёт записи без доступа владельца: %j", async (s) => {
    mocks.session.mockResolvedValue(s);
    await expect(transcribeBlogStory({ data: recording() })).rejects.toThrow("Нет доступа");
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });
  it("распознаёт через Lovable на русском и возвращает только текст", async () => {
    mocks.transcribe.mockResolvedValue({ text: " Проверил ФН. " });
    await expect(transcribeBlogStory({ data: recording() })).resolves.toEqual({ text: "Проверил ФН.", error: "" });
    expect(mocks.transcribe).toHaveBeenCalledWith(expect.objectContaining({ model: "openai/gpt-transcribe", language: "ru", file: expect.any(Blob) }));
  });
  it("при ошибке не повторяет платный запрос автоматически", async () => {
    mocks.transcribe.mockRejectedValue(new Error("network"));
    const result = await transcribeBlogStory({ data: recording() });
    expect(result.text).toBe(""); expect(result.error).toContain("Не удалось распознать");
    expect(mocks.transcribe).toHaveBeenCalledTimes(1);
  });
  it("пустая расшифровка не считается успешной", async () => {
    mocks.transcribe.mockResolvedValue({ text: " " });
    expect((await transcribeBlogStory({ data: recording() })).error).toContain("Речь не распознана");
  });
});
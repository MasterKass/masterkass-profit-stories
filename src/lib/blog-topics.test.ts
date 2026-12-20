import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), list: vi.fn(), add: vi.fn(), save: vi.fn(), remove: vi.fn() }));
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
vi.mock("./blog-topics.server", () => ({ listTopics: mocks.list, addTopic: mocks.add, saveTopic: mocks.save, deleteTopic: mocks.remove }));
import { addBlogTopic, deleteBlogTopic, listBlogTopics, saveBlogTopic } from "./blog-topics.functions";
import { statusAfterSave, topicBrief } from "./blog-topics";

beforeEach(() => { vi.clearAllMocks(); mocks.save.mockResolvedValue(null); });

describe("редакция блога открыта только владельцам", () => {
  it.each([null, { role: "engineer", phone: "+79000000005" }, { role: "director", phone: "+79000000001" }])("%j не читает и не меняет темы", async (session) => {
    mocks.session.mockResolvedValue(session);
    await expect(listBlogTopics()).rejects.toThrow("Нет доступа");
    await expect(addBlogTopic({ data: { title: "Касса не печатает" } })).rejects.toThrow("Нет доступа");
    await expect(saveBlogTopic({ data: { id: 1, title: "Касса не печатает", notes: "", status: "idea" } })).rejects.toThrow("Нет доступа");
    await expect(deleteBlogTopic({ data: { id: 1 } })).rejects.toThrow("Нет доступа");
    for (const m of [mocks.list, mocks.add, mocks.save, mocks.remove]) expect(m).not.toHaveBeenCalled();
  });
  it("владелец добавляет тему под номером из сессии", async () => {
    mocks.session.mockResolvedValue({ role: "owner", phone: "+79034021777" });
    await addBlogTopic({ data: { title: "  Касса не печатает  " } });
    expect(mocks.add).toHaveBeenCalledWith("79034021777", "Касса не печатает");
  });
});

describe("статус темы", () => {
  it("идея с рассказом становится «Рассказ записан»", () => {
    expect(statusAfterSave("idea", "Приехал, касса молчит")).toBe("notes");
  });
  it("идея без рассказа остаётся идеей, выбранный человеком статус не меняется", () => {
    expect(statusAfterSave("idea", "   ")).toBe("idea");
    expect(statusAfterSave("review", "Приехал")).toBe("review");
    expect(statusAfterSave("published", "")).toBe("published");
  });
  it("сохранение рассказа к идее записывает новый статус", async () => {
    mocks.session.mockResolvedValue({ role: "owner", phone: "+79034021777" });
    await saveBlogTopic({ data: { id: 7, title: "Касса не печатает", notes: "Кончилась лента", status: "idea" } });
    expect(mocks.save).toHaveBeenCalledWith({ id: 7, title: "Касса не печатает", notes: "Кончилась лента", status: "notes" });
  });
});

describe("текст для Lovable", () => {
  it("содержит тему, рассказ и запрет на выдуманные случаи", () => {
    const text = topicBrief({ title: "Касса не печатает", notes: "Кончилась лента" });
    expect(text).toContain("Тема для блога: Касса не печатает");
    expect(text).toContain("Кончилась лента");
    expect(text).toContain("без выдуманных случаев и цифр");
    expect(text).toContain("черновиком");
  });
  it("честно помечает тему без рассказа", () => {
    expect(topicBrief({ title: "Касса не печатает", notes: " " })).toContain("(рассказ ещё не записан)");
  });
});

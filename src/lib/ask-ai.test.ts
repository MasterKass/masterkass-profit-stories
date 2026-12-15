import { describe, expect, it } from "vitest";
import { ASK_DEMO, ASK_FALLBACK, ASK_QUICK, askAiReply } from "./ask-ai";

describe("Блок «Задайте вопрос» на сайте", () => {
  it("на каждый быстрый вопрос отвечает по карточке Эвотора 7.2", () => {
    for (const q of ASK_QUICK) {
      const reply = askAiReply(q);
      expect(reply).not.toBe(ASK_FALLBACK);
      expect(reply).toContain("7.2");
    }
    expect(askAiReply("Эвотор 7.2: горит красный индикатор")).toContain("не заряд батареи");
  });
  it("переспрашивает модель и продолжает разговор после ответа", () => {
    expect(askAiReply("Касса не включается")).toContain("Уточните модель");
    expect(askAiReply("Эвотор 7.2", ["Касса не включается"])).toContain("рядом с блоком USB-портов");
  });
  it("сохраняет примеры по другим темам", () => {
    const q = "Как закрыть смену, если касса зависла?";
    expect(askAiReply(q)).toBe(ASK_DEMO[q]);
  });
  it("на незнакомый вопрос не выдумывает ответ, а отправляет в поддержку", () => {
    expect(askAiReply("Сколько стоит доставка?")).toBe(ASK_FALLBACK);
    expect(ASK_FALLBACK).toContain("поддержку");
  });
});

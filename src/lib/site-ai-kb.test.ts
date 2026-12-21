import path from "node:path";
import { describe, expect, it } from "vitest";
import { answerBlocks, kbContext, kbQuery, resolveImages, type KbChunk } from "./site-ai-kb";
import { loadKb, splitParts } from "../../scripts/kb-content.mjs";

const chunk = (over: Partial<KbChunk>): KbChunk => ({ id: "t05-a001-p01", topic: 5, official: true, title: "Ошибка ФН 212", source_url: "https://support.evotor.ru/article/1", part: 1, body: "", ...over });
const shot = "https://support.evotor.ru/api/article/file/4523";

describe("База знаний помощника", () => {
  it("ищет по последним словам клиента: модель и код ошибки приходят разными сообщениями", () => {
    const q = kbQuery([{ role: "user", content: "Касса не закрывает смену" }, { role: "assistant", content: "Какая модель?" }, { role: "user", content: "Эвотор 7.3, ошибка 3924" }]);
    expect(q).toContain("3924");
    expect(q).toContain("не закрывает смену");
    expect(q).not.toContain("Какая модель");
  });
  it("показывает нейросети метку вместо адреса картинки и помечает неофициальный источник", () => {
    const { text, images } = kbContext([
      chunk({ id: "t13-a026-p02", topic: 13, official: false, source_url: "https://evo-store.ru/articles/fn-212/", part: 2, body: "2. Перезагрузите кассу." }),
      chunk({ body: `1. Нажмите **Начать работу**.\n\n![Иллюстрация](${shot})` }),
    ]);
    expect(images).toEqual([{ url: shot, alt: "Иллюстрация" }]);
    expect(text).toContain("[Картинка 1]");
    expect(text).not.toContain(shot);
    expect(text).toContain("неофициальный источник");
  });
  it("возвращает клиенту картинку только из найденного фрагмента, сразу после её шага", () => {
    const answer = resolveImages("1. Нажмите Начать работу.\n[Картинка 1]\n2. Готово.\n[Картинка 7]\n![Схема](https://example.com/x.png)", [{ url: shot, alt: "Иллюстрация" }]);
    expect(answer).toBe(`1. Нажмите Начать работу.\n\n![Иллюстрация](${shot})\n\n2. Готово.`);
  });
  it("оставляет картинку, которую помощник уже показывал в этом разговоре", () => {
    expect(resolveImages(`Вернитесь к шагу 1.\n![Иллюстрация](${shot})`, [], [`1. Нажмите.\n![Иллюстрация](${shot})`])).toContain(shot);
    expect(resolveImages("![x](https://evil.example/a.png)", [], ["![x](https://evil.example/a.png)"])).toBe("");
  });
  it("в чате показывает картинки только с сайтов базы знаний", () => {
    expect(answerBlocks(`Шаг 1.\n![Экран](${shot})\nШаг 2.\n![x](http://support.evotor.ru/a.png)`)).toEqual([
      { kind: "text", text: "Шаг 1." }, { kind: "image", url: shot, alt: "Экран" }, { kind: "text", text: "Шаг 2." },
    ]);
  });
});

describe("Файлы базы знаний", () => {
  it("разобраны все 695 статей, у каждой части есть название и адрес источника", () => {
    const { articles, rows } = loadKb(path.resolve(__dirname, "../../content/kb") + "/");
    expect(articles).toBe(695);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(rows.every((r) => r.title && r.source_url.startsWith("https://") && r.body)).toBe(true);
    expect(rows.filter((r) => !r.official).every((r) => r.source_url.startsWith("https://evo-store.ru/"))).toBe(true);
  });
  it("не отрывает картинку от шага при делении статьи на части", () => {
    expect(splitParts(`${"а".repeat(30)}\n\n1. Шаг.\n\n![Иллюстрация](${shot})\n\n2. Шаг.`, 40)).toEqual([`${"а".repeat(30)}\n\n1. Шаг.\n\n![Иллюстрация](${shot})`, "2. Шаг."]);
  });
});

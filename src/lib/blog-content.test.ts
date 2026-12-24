import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { blogPostSchema } from "./blog";

// Статьи редактируются в content/blog и сами уходят в базу сайта при сборке (scripts/sync-blog.mjs).
const dir = path.resolve(__dirname, "../../content/blog");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
const seed = readFileSync(path.resolve(__dirname, "../../db/seed.sql"), "utf8");

describe("статьи блога в content/blog", () => {
  it("есть хотя бы одна статья", () => expect(files.length).toBeGreaterThan(0));
  it.each(files)("%s читается сайтом и совпадает с заготовкой для черновиков", (file) => {
    const post = blogPostSchema.parse(JSON.parse(readFileSync(path.join(dir, file), "utf8")));
    expect(file).toBe(`${post.slug}.json`);
    expect(post.sections.length).toBeGreaterThan(0);
    // db/seed.sql обновляется командой `node scripts/sync-blog.mjs --seed`; расхождение = забытый шаг.
    expect(seed).toContain(post.quick_answer.replace(/'/g, "''"));
    expect(seed).toContain(JSON.stringify(post.sections).replace(/'/g, "''"));
  });
  it("суммы комплексного запуска соответствуют ценам в таблице", () => {
    const post = blogPostSchema.parse(JSON.parse(readFileSync(path.join(dir, "zapusk-magazina-pri-prodazhe-biznesa.json"), "utf8")));
    const table = post.sections.find(section => section.id === "launch-price")?.table;
    if (!table) throw new Error("В статье нет таблицы стоимости запуска");
    const prices = table.rows.map(row => Number(row[1]?.replace(/\D/g, "")));
    expect(prices).toEqual([2000, 1500, 1000, 2000, 1000, 2000, 5000, 3000, 2500, 3000]);
    const workTotal = prices.reduce((sum, price) => sum + price, 0);
    expect(workTotal).toBe(23000);
    expect(workTotal - 19900).toBe(3100);
    expect((prices[2] ?? 0) + (prices[3] ?? 0)).toBe(3000);
    const section = post.sections.find(item => item.id === "launch-price");
    const text = [...section?.paragraphs ?? [], section?.note ?? ""].join(" ").replaceAll("\u00a0", " ");
    expect(text).toContain("23 000 ₽");
    expect(text).toContain("19 900 ₽");
    expect(text).toContain("3 100 ₽");
  });
  it("подписка ОФД и лицензии отделены от разовых работ", () => {
    const post = blogPostSchema.parse(JSON.parse(readFileSync(path.join(dir, "zapusk-magazina-pri-prodazhe-biznesa.json"), "utf8")));
    const table = post.sections.find(section => section.id === "launch-price")?.table;
    expect(table?.rows.some(row => row[0]?.includes("ОФД"))).toBe(false);
    const extras = post.sections.find(section => section.id === "launch-extras");
    const text = extras?.paragraphs.join(" ").replaceAll("\u00a0", " ");
    expect(text).toContain("3 500 ₽ за 15 месяцев или 6 000 ₽ за 36 месяцев");
    expect(text).toContain("9 600 ₽");
    expect(text).toContain("5 000 ₽ в год");
    expect(text).toContain("не включена");
  });
});

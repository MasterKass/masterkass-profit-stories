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
    const workTotal = table.rows.slice(0, -1).reduce((sum, row) => sum + Number(row[1]?.replace(/\D/g, "")), 0);
    const ofdPrices = table.rows.at(-1)?.[1]?.match(/\d[\d\s]*/g)?.map(value => Number(value.replace(/\D/g, ""))) ?? [];
    expect(workTotal).toBe(16700);
    expect(ofdPrices).toEqual([3500, 6000]);
    expect(workTotal + (ofdPrices[0] ?? 0)).toBe(20200);
    expect(workTotal + (ofdPrices[1] ?? 0)).toBe(22700);
    const section = post.sections.find(item => item.id === "launch-price");
    const text = [...section?.paragraphs ?? [], section?.note ?? ""].join(" ").replaceAll("\u00a0", " ");
    expect(text).toContain("20 200 ₽");
    expect(text).toContain("22 700 ₽");
  });
});

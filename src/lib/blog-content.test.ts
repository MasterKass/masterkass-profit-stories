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
});

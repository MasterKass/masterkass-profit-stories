import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Статьи блога редактируются в content/blog/<slug>.json — это единственный исходник текста.
// Отсюда они попадают в базу сайта (scripts/sync-blog.mjs), а в код страниц не входят.
export const BLOG_DIR = fileURLToPath(new URL("../content/blog/", import.meta.url));
export const FIELDS = ["title", "excerpt", "category", "author_name", "reviewed", "published_at", "updated_at", "reading_minutes", "quick_answer", "sections", "sources"];
const TEXT = ["slug", "title", "excerpt", "category", "author_name", "published_at", "updated_at", "quick_answer"];

export function loadPosts(dir = BLOG_DIR) {
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((file) => {
    const post = JSON.parse(readFileSync(dir + file, "utf8"));
    const fail = (why) => { throw new Error(`content/blog/${file}: ${why}`); };
    for (const k of TEXT) if (typeof post[k] !== "string" || !post[k].trim()) fail(`не заполнено поле ${k}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug)) fail("недопустимый адрес статьи (slug)");
    if (file !== `${post.slug}.json`) fail("имя файла должно совпадать с адресом статьи (slug)");
    if (typeof post.reviewed !== "boolean") fail("reviewed должно быть true или false");
    if (!Number.isInteger(post.reading_minutes) || post.reading_minutes < 1 || post.reading_minutes > 120) fail("reading_minutes — целое число от 1 до 120");
    for (const k of ["published_at", "updated_at"]) if (Number.isNaN(Date.parse(post[k]))) fail(`${k} — не дата`);
    if (!Array.isArray(post.sections) || !post.sections.length) fail("нет разделов статьи");
    if (!Array.isArray(post.sources)) fail("sources должно быть списком");
    return post;
  });
}

const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const sqlValue = (post, k) => k === "sections" || k === "sources" ? `${lit(JSON.stringify(post[k]))}::jsonb`
  : k === "reviewed" || k === "reading_minutes" ? String(post[k]) : lit(post[k]);

/** Одна строка SQL: создаёт статью или заменяет все её поля текстом из файла. */
export function upsertSql(post) {
  const cols = ["slug", ...FIELDS];
  return `INSERT INTO public.mk_blog_posts (${cols.join(",")}) VALUES (${cols.map((k) => sqlValue(post, k)).join(",")}) ON CONFLICT (slug) DO UPDATE SET ${FIELDS.map((k) => `${k} = EXCLUDED.${k}`).join(", ")};`;
}

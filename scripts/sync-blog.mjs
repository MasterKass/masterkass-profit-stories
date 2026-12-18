import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadPosts, upsertSql } from "./blog-content.mjs";

// Переносит статьи из content/blog/*.json в базу сайта. Запускается сам после каждой сборки (postbuild).
//   node scripts/sync-blog.mjs         — записать статьи в базу сервера (DATABASE_URL, Selectel)
//   node scripts/sync-blog.mjs --sql   — вывести SQL для базы предпросмотра Lovable
//   node scripts/sync-blog.mjs --seed  — обновить строки статей в db/seed.sql (для черновиков)
// Статьи из базы не удаляются: скрипт только создаёт и обновляет те, что есть в файлах.
const posts = loadPosts();
const mode = process.argv[2];

if (mode === "--sql") {
  console.log(posts.map(upsertSql).join("\n"));
} else if (mode === "--seed") {
  const path = fileURLToPath(new URL("../db/seed.sql", import.meta.url));
  const kept = readFileSync(path, "utf8").split("\n").filter((l) => !l.startsWith("INSERT INTO public.mk_blog_posts "));
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  writeFileSync(path, [...kept, ...posts.map(upsertSql)].join("\n") + "\n");
  console.log(`db/seed.sql: статей — ${posts.length}`);
} else {
  const envPath = fileURLToPath(new URL("../.env", import.meta.url));
  const line = existsSync(envPath) ? readFileSync(envPath, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL=")) : undefined;
  const url = process.env.DATABASE_URL || line?.slice("DATABASE_URL=".length).trim().replace(/^(['"])(.*)\1$/, "$2");
  if (!url) {
    console.log("Блог: база сервера здесь не настроена — статьи в неё не записываются.");
    process.exit(0);
  }
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
  try {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS public.mk_blog_posts (
        slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        title text NOT NULL,
        excerpt text NOT NULL,
        category text NOT NULL DEFAULT 'ОФД',
        author_name text NOT NULL DEFAULT 'Денис Иващенко',
        reviewed boolean NOT NULL DEFAULT false,
        published_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        reading_minutes integer NOT NULL DEFAULT 6 CHECK (reading_minutes BETWEEN 1 AND 120),
        quick_answer text NOT NULL,
        sections jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sections) = 'array'),
        sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sources) = 'array')
      );
      CREATE INDEX IF NOT EXISTS mk_blog_posts_date_idx ON public.mk_blog_posts (published_at DESC, slug);
      CREATE INDEX IF NOT EXISTS mk_blog_posts_reviewed_idx ON public.mk_blog_posts (reviewed, published_at DESC, slug);`);
    let changed = 0;
    await sql.begin(async (tx) => {
      for (const p of posts) {
        // Пишем только при отличиях, чтобы повторная сборка ничего не трогала.
        const rows = await tx`
          INSERT INTO public.mk_blog_posts AS b (slug, title, excerpt, category, author_name, reviewed, published_at, updated_at, reading_minutes, quick_answer, sections, sources)
          VALUES (${p.slug}, ${p.title}, ${p.excerpt}, ${p.category}, ${p.author_name}, ${p.reviewed}, ${p.published_at}, ${p.updated_at}, ${p.reading_minutes}, ${p.quick_answer}, ${tx.json(p.sections)}, ${tx.json(p.sources)})
          ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, category = EXCLUDED.category, author_name = EXCLUDED.author_name,
            reviewed = EXCLUDED.reviewed, published_at = EXCLUDED.published_at, updated_at = EXCLUDED.updated_at, reading_minutes = EXCLUDED.reading_minutes,
            quick_answer = EXCLUDED.quick_answer, sections = EXCLUDED.sections, sources = EXCLUDED.sources
          WHERE (b.title, b.excerpt, b.category, b.author_name, b.reviewed, b.published_at, b.updated_at, b.reading_minutes, b.quick_answer, b.sections, b.sources)
            IS DISTINCT FROM (EXCLUDED.title, EXCLUDED.excerpt, EXCLUDED.category, EXCLUDED.author_name, EXCLUDED.reviewed, EXCLUDED.published_at, EXCLUDED.updated_at, EXCLUDED.reading_minutes, EXCLUDED.quick_answer, EXCLUDED.sections, EXCLUDED.sources)
          RETURNING slug`;
        if (rows.length) { changed++; console.log(`Блог: обновлена статья ${p.slug}`); }
      }
    });
    console.log(`Блог: статей в проекте — ${posts.length}, обновлено в базе — ${changed}.`);
  } catch (e) {
    console.error(`Блог: СТАТЬИ НЕ ОБНОВЛЕНЫ — ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

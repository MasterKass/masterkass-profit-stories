import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// База знаний помощника лежит в content/kb/*.md (темы 1–12 — support.evotor.ru, тема 13 — дополнения evo-store.ru, тема 14 — случаи МастерКасс).
// Отсюда она попадает в базу сайта (scripts/sync-kb.mjs) частями, а в код страниц не входит.
export const KB_PART_CHARS = 3200;


/** Делит статью на части по абзацам, не разрывая шаг и его картинку. */
export function splitParts(text, limit = KB_PART_CHARS) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b && !/^-{3,}$/.test(b));
  const parts = [];
  let cur = [];
  let size = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const isImage = /^!\[[^\]]*\]\([^)]*\)$/.test(b);
    // Картинка остаётся в одной части со своим шагом, даже если часть выходит длиннее.
    if (size && size + b.length > limit && !isImage) { parts.push(cur.join("\n\n")); cur = []; size = 0; }
    cur.push(b);
    size += b.length + 2;
  }
  if (cur.length) parts.push(cur.join("\n\n"));
  return parts;
}

export function parseTopic(file, text) {
  const topic = Number(file.slice(0, 2));
  const official = topic >= 1 && topic <= 12;
  const lines = text.split("\n");
  const articles = [];
  let current = null;
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const head = /^(#{2,6}) (.+)$/.exec(line);
    // Статья — заголовок с источником; практический случай может не иметь опубликованной страницы.
    const next = lines.slice(i + 1, i + 6);
    const stop = next.findIndex((l) => l.startsWith("#"));
    const source = head ? (stop < 0 ? next : next.slice(0, stop)).find((l) => l.startsWith("Источник: ")) : undefined;
    if (head && source) {
      level = head[1].length;
      const origin = source.slice("Источник: ".length).trim();
      current = { title: head[2].trim(), section: "", source_url: /^https?:\/\//.test(origin) ? origin : "", body: [] };
      articles.push(current);
      continue;
    }
    if (!current) continue;
    if (head && head[1].length <= level) { current = null; continue; }
    if (line.startsWith("Раздел: ")) { current.section = line.slice("Раздел: ".length).trim(); continue; }
    if (line.startsWith("Источник: ") || line.startsWith("В официальной базе Эвотора:")) continue;
    current.body.push(line);
  }
  const rows = [];
  articles.forEach((a, n) => {
    const parts = splitParts(a.body.join("\n").trim());
    parts.forEach((body, p) => rows.push({
      id: `t${String(topic).padStart(2, "0")}-a${String(n + 1).padStart(3, "0")}-p${String(p + 1).padStart(2, "0")}`,
      topic, official, title: a.title, section: a.section, source_url: a.source_url, part: p + 1, body,
    }));
  });
  return { articles: articles.length, rows };
}

export function loadKb(dir = fileURLToPath(new URL("../content/kb/", import.meta.url))) {
  let articles = 0;
  const rows = [];
  for (const file of readdirSync(dir).filter((f) => /^\d\d-.*\.md$/.test(f)).sort()) {
    const parsed = parseTopic(file, readFileSync(dir + file, "utf8"));
    articles += parsed.articles;
    rows.push(...parsed.rows);
  }
  return { articles, rows };
}

export const KB_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.mk_kb_chunks (
  id text PRIMARY KEY,
  topic smallint NOT NULL,
  official boolean NOT NULL,
  title text NOT NULL,
  section text NOT NULL DEFAULT '',
  source_url text NOT NULL,
  part smallint NOT NULL,
  body text NOT NULL,
  title_search tsvector GENERATED ALWAYS AS (to_tsvector('russian', title)) STORED,
  search tsvector GENERATED ALWAYS AS (to_tsvector('russian', title || ' ' || regexp_replace(body, '!\\[[^\\]]*\\]\\([^)]*\\)', ' ', 'g'))) STORED
);
CREATE INDEX IF NOT EXISTS mk_kb_chunks_search_idx ON public.mk_kb_chunks USING gin (search);
CREATE OR REPLACE FUNCTION public.mk_kb_search(q text, n integer DEFAULT 4)
RETURNS TABLE (id text, topic smallint, official boolean, title text, source_url text, part smallint, body text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  WITH terms AS (
    SELECT t.lexeme, plainto_tsquery('simple', t.lexeme) AS tq
    FROM unnest(to_tsvector('russian', left(coalesce(q, ''), 1500))) AS t
    WHERE char_length(t.lexeme) >= 2
    -- Слова берём в порядке появления: первыми идут слова последнего сообщения клиента.
    ORDER BY t.positions[1]
    LIMIT 40
  ), total AS (SELECT greatest(count(*), 1)::float8 AS n FROM mk_kb_chunks),
  counted AS (
    SELECT terms.tq, (SELECT count(*) FROM mk_kb_chunks c WHERE c.search @@ terms.tq)::float8 AS df FROM terms
  ), weighted AS (
    -- Слова, которые есть почти в каждой статье («касса», «Эвотор»), ничего не уточняют и только замедляют поиск.
    SELECT counted.tq, ln(1 + total.n / counted.df) AS idf
    FROM counted, total WHERE counted.df > 0 AND counted.df <= total.n * 0.25
  ), scored AS (
    SELECT c.id, sum(w.idf * CASE WHEN c.title_search @@ w.tq THEN 3 ELSE 1 END) AS score
    FROM mk_kb_chunks c JOIN weighted w ON c.search @@ w.tq
    GROUP BY c.id
  )
  SELECT c.id, c.topic, c.official, c.title, c.source_url, c.part, c.body
  FROM scored s JOIN mk_kb_chunks c ON c.id = s.id
  ORDER BY s.score DESC, c.official DESC, c.id
  LIMIT least(greatest(coalesce(n, 4), 1), 8)
$fn$;`;

const lit = (v) => (typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : String(v));
export function insertSql(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += 50) {
    out.push(`INSERT INTO public.mk_kb_chunks (id, topic, official, title, section, source_url, part, body) VALUES\n${rows.slice(i, i + 50)
      .map((r) => `(${[r.id, r.topic, r.official, r.title, r.section, r.source_url, r.part, r.body].map(lit).join(", ")})`).join(",\n")};`);
  }
  return out.join("\n");
}

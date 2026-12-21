import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { KB_SCHEMA, loadKb } from "./kb-content.mjs";

// Переносит базу знаний помощника из content/kb/*.md в базу сервера. Запускается сам после каждой сборки (postbuild).
//   node scripts/sync-kb.mjs   — записать части статей в базу сервера (DATABASE_URL, Selectel)
// База знаний целиком принадлежит файлам: части, которых в файлах больше нет, из базы удаляются.
// В Lovable Cloud строки загружаются отдельно (docs/kb-assistant.md), потому что там нет DATABASE_URL.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const line = existsSync(envPath) ? readFileSync(envPath, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL=")) : undefined;
const url = process.env.DATABASE_URL || line?.slice("DATABASE_URL=".length).trim().replace(/^(['"])(.*)\1$/, "$2");
if (!url) {
  console.log("База знаний: база сервера здесь не настроена — статьи в неё не записываются.");
  process.exit(0);
}
const { articles, rows } = loadKb();
const digest = (r) => createHash("md5").update([r.topic, r.official, r.title, r.section, r.source_url, r.part, r.body].join("\u0001")).digest("hex");
const postgres = (await import("postgres")).default;
const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
try {
  await sql.unsafe(KB_SCHEMA);
  const saved = new Map((await sql`
    SELECT id, md5(concat_ws(E'\\u0001', topic::text, official::text, title, section, source_url, part::text, body)) AS digest FROM public.mk_kb_chunks`).map((r) => [r.id, r.digest]));
  // Пишем только отличия, чтобы повторная сборка ничего не трогала.
  const changed = rows.filter((r) => saved.get(r.id) !== digest(r));
  const ids = new Set(rows.map((r) => r.id));
  const gone = [...saved.keys()].filter((id) => !ids.has(id));
  await sql.begin(async (tx) => {
    for (let i = 0; i < changed.length; i += 100) {
      const batch = changed.slice(i, i + 100);
      await tx`INSERT INTO public.mk_kb_chunks ${tx(batch, "id", "topic", "official", "title", "section", "source_url", "part", "body")}
        ON CONFLICT (id) DO UPDATE SET topic = EXCLUDED.topic, official = EXCLUDED.official, title = EXCLUDED.title, section = EXCLUDED.section,
          source_url = EXCLUDED.source_url, part = EXCLUDED.part, body = EXCLUDED.body`;
    }
    if (gone.length) await tx`DELETE FROM public.mk_kb_chunks WHERE id = ANY(${gone})`;
  });
  console.log(`База знаний: статей — ${articles}, частей — ${rows.length}, обновлено в базе — ${changed.length}, удалено — ${gone.length}.`);
} catch (e) {
  console.error(`База знаний: СТАТЬИ НЕ ОБНОВЛЕНЫ — ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}

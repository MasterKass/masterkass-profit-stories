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
$fn$;

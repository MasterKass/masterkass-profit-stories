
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
  search tsvector GENERATED ALWAYS AS (to_tsvector('russian', title || ' ' || regexp_replace(body, '!\[[^\]]*\]\([^)]*\)', ' ', 'g'))) STORED
);
CREATE INDEX IF NOT EXISTS mk_kb_chunks_search_idx ON public.mk_kb_chunks USING gin (search);
CREATE OR REPLACE FUNCTION public.mk_kb_search(q text, n integer DEFAULT 4)
RETURNS TABLE (id text, topic smallint, official boolean, title text, source_url text, part smallint, body text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  WITH terms AS (
    SELECT t.lexeme, plainto_tsquery('simple', t.lexeme) AS tq
    FROM unnest(to_tsvector('russian', left(coalesce(q, ''), 1500))) AS t
    WHERE char_length(t.lexeme) >= 2
    LIMIT 40
  ), total AS (SELECT greatest(count(*), 1)::float8 AS n FROM mk_kb_chunks),
  weighted AS (
    SELECT terms.tq, ln(1 + total.n / greatest((SELECT count(*) FROM mk_kb_chunks c WHERE c.search @@ terms.tq), 1)) AS idf
    FROM terms, total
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
REVOKE ALL ON public.mk_kb_chunks FROM anon, authenticated;
GRANT ALL ON public.mk_kb_chunks TO service_role;
ALTER TABLE public.mk_kb_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON FUNCTION public.mk_kb_search(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mk_kb_search(text, integer) TO anon, authenticated, service_role;

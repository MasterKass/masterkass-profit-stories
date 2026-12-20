CREATE TABLE IF NOT EXISTS public.mk_blog_topics (
  id bigserial PRIMARY KEY,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 8000),
  status text NOT NULL DEFAULT 'idea' CHECK (status IN ('idea','notes','draft','review','published')),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_blog_topics_updated_idx ON public.mk_blog_topics (updated_at DESC, id DESC);
GRANT ALL ON public.mk_blog_topics TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.mk_blog_topics_id_seq TO service_role;
ALTER TABLE public.mk_blog_topics ENABLE ROW LEVEL SECURITY;
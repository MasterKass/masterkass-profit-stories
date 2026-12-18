CREATE TABLE public.mk_blog_posts (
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
GRANT SELECT ON public.mk_blog_posts TO anon, authenticated;
GRANT ALL ON public.mk_blog_posts TO service_role;
ALTER TABLE public.mk_blog_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public editorial articles are readable" ON public.mk_blog_posts FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX mk_blog_posts_date_idx ON public.mk_blog_posts (published_at DESC, slug);
CREATE INDEX mk_blog_posts_reviewed_idx ON public.mk_blog_posts (reviewed, published_at DESC, slug);
CREATE TABLE IF NOT EXISTS public.mk_client_cards (
 id bigserial PRIMARY KEY,
 company_name text NOT NULL,
 inn text,
 address text,
 contact_name text NOT NULL,
 phone text NOT NULL,
 email text,
 registers jsonb NOT NULL DEFAULT '[]'::jsonb,
 services text[] NOT NULL DEFAULT '{}',
 note text,
 source text NOT NULL DEFAULT 'self',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_client_cards_created_idx ON public.mk_client_cards(created_at DESC);
GRANT ALL ON public.mk_client_cards TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.mk_client_cards_id_seq TO service_role;
ALTER TABLE public.mk_client_cards ENABLE ROW LEVEL SECURITY;
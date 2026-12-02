CREATE TABLE public.mk_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '365 days'
);
GRANT ALL ON public.mk_sessions TO service_role;
ALTER TABLE public.mk_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX mk_sessions_phone_idx ON public.mk_sessions (phone);
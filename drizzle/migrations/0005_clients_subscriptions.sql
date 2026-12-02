CREATE TABLE public.mk_clients (
  phone text PRIMARY KEY,
  email text,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mk_clients TO service_role;
ALTER TABLE public.mk_clients ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.mk_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_phone text NOT NULL UNIQUE REFERENCES public.mk_clients(phone) ON DELETE CASCADE,
  tariff text NOT NULL DEFAULT 'simple',
  status text NOT NULL DEFAULT 'pending',
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  evotor_user_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mk_subscriptions TO service_role;
ALTER TABLE public.mk_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX mk_subscriptions_status_idx ON public.mk_subscriptions (status);
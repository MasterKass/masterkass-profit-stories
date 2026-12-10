CREATE TABLE public.mk_push_subscriptions (endpoint text PRIMARY KEY, phone text NOT NULL, subscription jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.mk_push_subscriptions TO service_role;
ALTER TABLE public.mk_push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX mk_push_subscriptions_phone_idx ON public.mk_push_subscriptions(phone);
CREATE TABLE public.mk_push_deliveries (endpoint text NOT NULL REFERENCES public.mk_push_subscriptions(endpoint) ON DELETE CASCADE, notice_key text NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sent')), claimed_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz, PRIMARY KEY(endpoint, notice_key));
GRANT ALL ON public.mk_push_deliveries TO service_role;
ALTER TABLE public.mk_push_deliveries ENABLE ROW LEVEL SECURITY;
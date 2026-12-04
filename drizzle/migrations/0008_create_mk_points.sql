CREATE TABLE public.mk_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_phone text NOT NULL,
  owner_name text,
  name text NOT NULL,
  address text,
  serial text,
  evotor_account text NOT NULL DEFAULT 'new' CHECK (evotor_account IN ('new','exists')),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mk_points_client_phone_idx ON public.mk_points (client_phone);
CREATE INDEX mk_points_created_by_idx ON public.mk_points (created_by_phone, created_at DESC);
GRANT ALL ON public.mk_points TO service_role;
ALTER TABLE public.mk_points ENABLE ROW LEVEL SECURITY;
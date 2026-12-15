CREATE TABLE IF NOT EXISTS public.mk_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cabinet text NOT NULL DEFAULT 'owner',
  day date NOT NULL,
  time_at text CHECK (time_at IS NULL OR time_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_calendar_events_day_idx ON public.mk_calendar_events (cabinet, day);
GRANT ALL ON public.mk_calendar_events TO service_role;
ALTER TABLE public.mk_calendar_events ENABLE ROW LEVEL SECURITY;
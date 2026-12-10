CREATE TABLE IF NOT EXISTS public.mk_task_attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 task_id bigint NOT NULL,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 180),
 mime text NOT NULL,
 size integer NOT NULL CHECK (size BETWEEN 1 AND 5242880),
 content bytea NOT NULL CHECK (octet_length(content) = size),
 by_phone text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mk_task_attachments TO service_role;
ALTER TABLE public.mk_task_attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS mk_task_attachments_task_idx ON public.mk_task_attachments (task_id, created_at);
CREATE TABLE IF NOT EXISTS public.mk_tasks (id bigserial PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('lead','task')), status text NOT NULL DEFAULT 'new', title text NOT NULL, description text, source text NOT NULL, phone text, email text, name text, deadline date, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), assignee_phone text, created_by_phone text, address text, inn text, done_note text, done_at timestamptz, pipeline text, stage text, next_action text, next_at timestamptz, amount integer, contact_id bigint, company_id bigint);
ALTER TABLE public.mk_tasks ADD COLUMN IF NOT EXISTS support_request_id uuid;
ALTER TABLE public.mk_tasks ADD COLUMN IF NOT EXISTS consent_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS mk_tasks_support_request_idx ON public.mk_tasks(support_request_id);
CREATE INDEX IF NOT EXISTS mk_tasks_created_idx ON public.mk_tasks(created_at DESC);
CREATE INDEX IF NOT EXISTS mk_tasks_assignee_idx ON public.mk_tasks(assignee_phone);
GRANT ALL ON public.mk_tasks TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.mk_tasks_id_seq TO service_role;
ALTER TABLE public.mk_tasks ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.mk_task_events (id bigserial PRIMARY KEY, task_id bigint NOT NULL, by_phone text, by_name text, text text NOT NULL, at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.mk_task_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.mk_task_events_id_seq TO service_role;
ALTER TABLE public.mk_task_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS mk_task_events_task_idx ON public.mk_task_events(task_id,at DESC);
CREATE OR REPLACE FUNCTION public.mk_submit_support(p_request uuid,p_name text,p_phone text,p_problem text,p_assignee text,p_photo_name text DEFAULT NULL,p_photo_mime text DEFAULT NULL,p_photo_base64 text DEFAULT NULL) RETURNS bigint LANGUAGE plpgsql SET search_path = public AS $$
DECLARE task bigint; photo bytea;
BEGIN
PERFORM pg_advisory_xact_lock(hashtext(p_phone));
SELECT id INTO task FROM public.mk_tasks WHERE support_request_id=p_request;
IF task IS NOT NULL THEN RETURN task; END IF;
IF (SELECT count(*) FROM public.mk_tasks WHERE phone=p_phone AND support_request_id IS NOT NULL AND created_at>now()-interval '1 hour') >= 5 THEN RAISE EXCEPTION 'support_rate_limit'; END IF;
INSERT INTO public.mk_tasks(kind,title,description,source,phone,name,pipeline,stage,assignee_phone,next_action,next_at,support_request_id,consent_at) VALUES ('task','Обращение в сервис: '||left(p_problem,100),p_problem,'Сайт · обращение в сервис',p_phone,p_name,'service','new',p_assignee,'Связаться с клиентом',now()+interval '30 minutes',p_request,now()) RETURNING id INTO task;
INSERT INTO public.mk_task_events(task_id,by_phone,by_name,text) VALUES(task,'Система','Система','Клиент самостоятельно отправил обращение в сервис. Согласие на обработку персональных данных получено.');
IF p_photo_base64 IS NOT NULL THEN
photo := decode(p_photo_base64,'base64');
INSERT INTO public.mk_task_attachments(task_id,name,mime,size,content,by_phone) VALUES(task,p_photo_name,p_photo_mime,octet_length(photo),photo,'Клиент');
END IF;
RETURN task;
END $$;
REVOKE ALL ON FUNCTION public.mk_submit_support(uuid,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mk_submit_support(uuid,text,text,text,text,text,text,text) TO service_role;
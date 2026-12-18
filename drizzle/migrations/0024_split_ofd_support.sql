CREATE OR REPLACE FUNCTION public.mk_submit_support_category(p_request uuid, p_name text, p_phone text, p_problem text, p_assignee text, p_category text, p_photo_name text DEFAULT NULL::text, p_photo_mime text DEFAULT NULL::text, p_photo_base64 text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE task bigint; photo bytea; category_label text; destination text; first_stage text;
BEGIN
CASE p_category
WHEN 'connect' THEN category_label := 'Хочу подключиться к сервису'; destination := 'connect'; first_stage := 'new';
WHEN 'erpk' THEN category_label := 'Внесение данных в ЕРВК'; destination := 'ervk'; first_stage := 'new';
WHEN 'new_register' THEN category_label := 'Купить новую кассу'; destination := 'sales'; first_stage := 'lead';
WHEN 'malfunction' THEN category_label := 'Неполадки с кассой'; destination := 'service'; first_stage := 'new';
WHEN 'fn_ofd' THEN category_label := 'Замена ФН'; destination := 'fn_ofd'; first_stage := 'new';
WHEN 'ofd' THEN category_label := 'Продлить подписку ОФД'; destination := 'ofd'; first_stage := 'new';
WHEN 'marking' THEN category_label := 'Маркировка'; destination := 'marking'; first_stage := 'new';
WHEN 'store_prep' THEN category_label := 'Комплексная услуга «Подготовка магазина к работе»'; destination := 'store_prep'; first_stage := 'new';
ELSE RAISE EXCEPTION 'support_invalid_category'; END CASE;
PERFORM pg_advisory_xact_lock(hashtext(p_phone));
SELECT id INTO task FROM public.mk_tasks WHERE support_request_id=p_request;
IF task IS NOT NULL THEN RETURN task; END IF;
IF (SELECT count(*) FROM public.mk_tasks WHERE phone=p_phone AND support_request_id IS NOT NULL AND created_at>now()-interval '1 hour') >= 5 THEN RAISE EXCEPTION 'support_rate_limit'; END IF;
INSERT INTO public.mk_tasks(kind,title,description,source,phone,name,pipeline,stage,assignee_phone,next_action,next_at,support_request_id,consent_at) VALUES (CASE WHEN destination='sales' THEN 'lead' ELSE 'task' END,CASE WHEN p_problem=category_label OR coalesce(p_problem,'')='' THEN category_label ELSE category_label||': '||left(p_problem,100) END,coalesce(nullif(p_problem,''),category_label),'Сайт · обращение в сервис',p_phone,p_name,destination,first_stage,p_assignee,'Связаться с клиентом',now()+interval '30 minutes',p_request,now()) RETURNING id INTO task;
INSERT INTO public.mk_task_events(task_id,by_phone,by_name,text) VALUES(task,'Система','Система','Клиент самостоятельно отправил обращение в сервис. Согласие на обработку персональных данных получено.');
IF p_photo_base64 IS NOT NULL THEN photo := decode(p_photo_base64,'base64'); INSERT INTO public.mk_task_attachments(task_id,name,mime,size,content,by_phone) VALUES(task,p_photo_name,p_photo_mime,octet_length(photo),photo,'Клиент'); END IF;
RETURN task;
END $function$;
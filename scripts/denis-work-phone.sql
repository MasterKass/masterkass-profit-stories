WITH moved AS (
  UPDATE public.mk_tasks
  SET assignee_phone = '+79614223383', updated_at = now()
  WHERE regexp_replace(coalesce(assignee_phone, ''), '[^0-9]', '', 'g') = '79034021777'
  RETURNING id
)
INSERT INTO public.mk_task_events (task_id, by_phone, by_name, text)
SELECT id, NULL, 'Система', 'Ответственный: Денис Иващенко. Рабочий номер обновлён на +7 961 422-33-83.'
FROM moved
RETURNING task_id;

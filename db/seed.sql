INSERT INTO public.mk_client_cards (company_name, contact_name, phone, source)
SELECT 'ИП Лебедева · пример', 'Анна', '79000000001', 'site'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_client_cards WHERE phone = '79000000001');
INSERT INTO public.mk_client_cards (company_name, contact_name, phone, source)
SELECT 'Магазин Берег · пример', 'Ольга', '79000000002', 'site'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_client_cards WHERE phone = '79000000002');
INSERT INTO public.mk_tasks (kind, status, title, description, source, phone, name, pipeline, stage, assignee_phone, next_action, next_at, support_request_id, consent_at)
SELECT 'task', 'new', 'Маркировка: настройка Эвотора', 'Проверить настройки маркировки на кассе Эвотор.', 'Пример обращения', '+79000000001', 'Анна', 'marking', 'new', '+79034021777', 'Связаться с клиентом', now() + interval '1 day', '828e1e10-620a-4385-946c-eebc2859a501'::uuid, now()
WHERE NOT EXISTS (SELECT 1 FROM public.mk_tasks WHERE support_request_id = '828e1e10-620a-4385-946c-eebc2859a501');
INSERT INTO public.mk_tasks (kind, status, title, description, source, phone, name, pipeline, stage, assignee_phone, done_note, done_at, support_request_id, consent_at)
SELECT 'task', 'done', 'Неполадки с кассой: принтер', 'Не печатались чеки.', 'Пример обращения', '+79000000001', 'Анна', 'service', 'done', '+79034021777', 'Очищен принтер и проверена печать чеков на Эвоторе.', now() - interval '2 days', '828e1e10-620a-4385-946c-eebc2859a502'::uuid, now() - interval '3 days'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_tasks WHERE support_request_id = '828e1e10-620a-4385-946c-eebc2859a502');
INSERT INTO public.mk_tasks (kind, status, title, description, source, phone, name, pipeline, stage, support_request_id, consent_at)
SELECT 'task', 'new', 'Обращение другого клиента', 'Проверка изоляции обращений.', 'Пример обращения', '+79000000002', 'Ольга', 'service', 'new', '828e1e10-620a-4385-946c-eebc2859a503'::uuid, now()
WHERE NOT EXISTS (SELECT 1 FROM public.mk_tasks WHERE support_request_id = '828e1e10-620a-4385-946c-eebc2859a503');
INSERT INTO public.mk_client_cards (company_name, contact_name, phone, source)
SELECT 'ИП Соколова · пример', 'Мария', '79000000003', 'site'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_client_cards WHERE phone = '79000000003');
INSERT INTO public.mk_clients (phone, source)
VALUES ('79000000003', 'Пример клиента с тарифом') ON CONFLICT (phone) DO NOTHING;
INSERT INTO public.mk_subscriptions (client_phone, tariff, status, evotor_user_id)
VALUES ('79000000003', 'cyan', 'active', 'example-evotor-account-3') ON CONFLICT (client_phone) DO NOTHING;
INSERT INTO public.mk_tasks (kind, status, title, description, source, phone, name, pipeline, stage, done_note, done_at, support_request_id, consent_at)
SELECT 'task', 'done', 'Прежняя разовая услуга', 'Обращение до подключения тарифа.', 'Пример обращения', '+79000000003', 'Мария', 'service', 'done', 'Эвотор настроен до подключения тарифа.', now() - interval '7 days', '828e1e10-620a-4385-946c-eebc2859a504'::uuid, now() - interval '8 days'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_tasks WHERE support_request_id = '828e1e10-620a-4385-946c-eebc2859a504');
INSERT INTO public.mk_client_cards (company_name, contact_name, phone, source)
SELECT 'Мастерская Свет · пример', 'Елена', '79990000111', 'site'
WHERE NOT EXISTS (SELECT 1 FROM public.mk_client_cards WHERE phone = '79990000111');
INSERT INTO public.mk_tasks (kind, status, title, description, source, phone, name, pipeline, stage, support_request_id, consent_at)
SELECT 'task', 'new', 'Разовая настройка Эвотора', 'Проверка доступа клиента без тарифа.', 'Пример обращения', '+79990000111', 'Елена', 'service', 'new', '828e1e10-620a-4385-946c-eebc2859a505'::uuid, now()
WHERE NOT EXISTS (SELECT 1 FROM public.mk_tasks WHERE support_request_id = '828e1e10-620a-4385-946c-eebc2859a505');

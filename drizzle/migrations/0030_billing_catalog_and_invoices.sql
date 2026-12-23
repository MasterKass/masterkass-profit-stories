CREATE TABLE IF NOT EXISTS public.mk_price_items (
  id bigserial PRIMARY KEY,
  section text NOT NULL CHECK (section IN ('service','product','subscription')),
  kind text NOT NULL CHECK (kind IN ('service','product')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 300),
  code text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'услуга',
  price_kopecks bigint CHECK (price_kopecks IS NULL OR price_kopecks >= 0),
  vat text NOT NULL DEFAULT 'none' CHECK (vat IN ('none','5','7','10','22')),
  note text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_price_items_section_idx ON public.mk_price_items (section, id);
CREATE TABLE IF NOT EXISTS public.mk_invoices (
  id bigserial PRIMARY KEY,
  client_phone text NOT NULL CHECK (client_phone ~ '^7[0-9]{10}$'),
  buyer_name text NOT NULL,
  buyer_inn text,
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','claimed','paid','cancelled')),
  total_kopecks bigint NOT NULL CHECK (total_kopecks > 0),
  lines jsonb NOT NULL,
  seller jsonb NOT NULL,
  comment text NOT NULL DEFAULT '',
  created_by_phone text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz
);
CREATE INDEX IF NOT EXISTS mk_invoices_client_idx ON public.mk_invoices (client_phone, id DESC);
CREATE INDEX IF NOT EXISTS mk_invoices_status_idx ON public.mk_invoices (status, paid_at);
CREATE TABLE IF NOT EXISTS public.mk_billing_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  requisites jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mk_price_items, public.mk_invoices, public.mk_billing_settings TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.mk_price_items_id_seq, public.mk_invoices_id_seq TO service_role;
ALTER TABLE public.mk_price_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mk_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mk_billing_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO public.mk_price_items (section, kind, name, unit, price_kopecks, note)
SELECT v.section, v.kind, v.name, v.unit, v.price_kopecks, v.note FROM (VALUES
  ('service','service','Работы по замене фискального накопителя со сроком действия 15 месяцев в смарт-терминале Эвотор и перерегистрации кассы','услуга',NULL::bigint,'Только работа, без стоимости фискального накопителя.'),
  ('service','service','Работы по замене фискального накопителя со сроком действия 36 месяцев в смарт-терминале Эвотор и перерегистрации кассы','услуга',NULL,'Только работа, без стоимости фискального накопителя.'),
  ('service','service','Диагностика работы смарт-терминала Эвотор','услуга',100000,'Объём последующих работ определяется после диагностики.'),
  ('service','service','Услуга по регистрации или перерегистрации смарт-терминала Эвотор в Федеральной налоговой службе','услуга',150000,'Помощь с оформлением кассы в ФНС.'),
  ('service','service','Настройка работы с маркированными товарами на смарт-терминале Эвотор и регистрация в системе «Честный ЗНАК»','услуга',NULL,'Только услуги, без стоимости сканера 2D и кассы.'),
  ('service','service','Услуга по внесению данных в ЕРВК','услуга',NULL,''),
  ('service','service','Услуга по продлению подписки оператора фискальных данных для смарт-терминала Эвотор','услуга',NULL,'Укажите оператора ОФД и срок подписки.'),
  ('service','service','Комплексная услуга «Подготовка магазина к работе»','услуга',NULL,'Состав работ и цена определяются для конкретного магазина.'),
  ('product','product','Фискальный накопитель для смарт-терминала Эвотор со сроком действия 15 месяцев','шт.',NULL,'Укажите точную модель. Цена только товара, без работ.'),
  ('product','product','Фискальный накопитель для смарт-терминала Эвотор со сроком действия 36 месяцев','шт.',NULL,'Укажите точную модель. Цена только товара, без работ.'),
  ('product','product','Сканер двумерных штрихкодов (2D) для работы с маркированными товарами','шт.',NULL,'Укажите модель. Цена только товара, без настройки.'),
  ('subscription','service','Абонентское обслуживание смарт-терминала Эвотор по тарифу «Мастер»','месяц',195000,'100 AI-юнитов в месяц.'),
  ('subscription','service','Абонентское обслуживание смарт-терминала Эвотор по тарифу «Мастер-учёт»','месяц',385000,'200 AI-юнитов в месяц.'),
  ('subscription','service','Абонентское обслуживание смарт-терминала Эвотор по тарифу «Мастер-контроль»','месяц',565000,'350 AI-юнитов в месяц.'),
  ('subscription','product','Дополнительный пакет для ИИ-помощника МастерКасс: 500 AI-юнитов','пакет',50000,'Купленные юниты не сгорают и переносятся между месяцами.'),
  ('subscription','product','Дополнительный пакет для ИИ-помощника МастерКасс: 1 500 AI-юнитов','пакет',135000,'Купленные юниты не сгорают и переносятся между месяцами.'),
  ('subscription','product','Дополнительный пакет для ИИ-помощника МастерКасс: 5 000 AI-юнитов','пакет',400000,'Купленные юниты не сгорают и переносятся между месяцами.')
) AS v(section, kind, name, unit, price_kopecks, note)
WHERE NOT EXISTS (SELECT 1 FROM public.mk_price_items);
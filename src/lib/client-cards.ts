import { z } from "zod";

export const REGISTER_BRANDS = ["Эвотор", "АТОЛ", "Кассатка", "Штрих-М", "Меркурий", "Дримкас", "Другая"] as const;
export const registerBrandSchema = z.enum(REGISTER_BRANDS);

/** Модели Эвотор для ранее заполненных анкет. */
export const EVOTOR_MODELS = ["Эвотор 5", "Эвотор 5i", "Эвотор 6", "Эвотор 7.2", "Эвотор 7.3", "Эвотор 10", "Эвотор Power"] as const;

/** Сервисы, которые клиент уже использует или хочет подключить. */
export const CLIENT_SERVICES = [
  { id: "fn", label: "Замена ФН" },
  { id: "ofd", label: "ОФД" },
  { id: "marking", label: "Маркировка («Честный ЗНАК»)" },
  { id: "egais", label: "ЕГАИС" },
  { id: "edo", label: "ЭДО" },
  { id: "acquiring", label: "Эквайринг" },
  { id: "bonus", label: "МК Бонус" },
] as const;
const SERVICE_IDS = CLIENT_SERVICES.map((s) => s.id) as [string, ...string[]];

const normDigits = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 11 && d.startsWith("8") ? `7${d.slice(1)}` : d; };
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

export const registerSchema = z.object({
  model: z.string().trim().min(1, "Укажите марку или модель кассы").max(100),
  brand: registerBrandSchema.optional(),
  registrationNumber: opt(40),
  serial: opt(40),
  place: opt(200),
});

export const clientCardSchema = z.object({
  companyName: z.string().trim().min(2, "Укажите название компании или ИП").max(200),
  inn: z.string().trim().optional().transform((v) => (v ? v.replace(/\D/g, "") : undefined))
    .refine((v) => !v || v.length === 10 || v.length === 12, "ИНН — 10 или 12 цифр"),
  address: opt(300),
  contactName: z.string().trim().min(2, "Укажите имя контакта").max(100),
  phone: z.string().transform(normDigits).refine((v) => /^7\d{10}$/.test(v), "Телефон в формате +7 900 000-00-00"),
  email: z.string().trim().max(255).optional().transform((v) => (v ? v : undefined))
    .refine((v) => !v || z.string().email().safeParse(v).success, "Проверьте почту"),
  registers: z.array(registerSchema).min(1, "Добавьте хотя бы одну кассу").max(20),
  services: z.array(z.enum(SERVICE_IDS)).max(SERVICE_IDS.length).transform((a) => [...new Set(a)]),
  note: opt(1000),
  consent: z.literal(true, { errorMap: () => ({ message: "Нужно согласие на обработку персональных данных" }) }),
});

export type ClientCardInput = z.input<typeof clientCardSchema>;
export type ClientCardData = z.output<typeof clientCardSchema>;
/** Касса клиента по данным Эвотора: есть только у клиента с записью о подключении. */
export type ClientCash = { state: "waiting" | "connected"; devices: { name: string | null; model: string | null; serial: string | null }[] };
export const cashDeviceLabel = (d: ClientCash["devices"][number]) =>
  [d.model ? `Эвотор ${d.model}`.replace(/^Эвотор Эвотор/, "Эвотор") : "Касса", d.serial ? `№ ${d.serial}` : "", d.name ?? ""].filter(Boolean).join(" · ");

export type ClientCard = Omit<ClientCardData, "consent" | "inn" | "address" | "email" | "note"> & {
  contactAddress?: string | null;
  contactNote?: string | null;
  cash?: ClientCash | null;
  referringMaster?: { phone: string; name: string } | null;
  id: string; inn: string | null; address: string | null; email: string | null; note: string | null; createdAt: string;
};

export type ClientRegister = z.output<typeof registerSchema>;
export type ClientCardFields = Pick<ClientCard, "companyName" | "contactName" | "inn" | "address" | "email" | "note" | "services"> & { registers: ClientRegister[] };
export type ClientCardPatch = { [K in keyof ClientCardFields]?: ClientCardFields[K] | undefined };
export const EMPTY_CLIENT_CARD: ClientCardFields = { companyName: "", contactName: "", inn: null, address: null, email: null, note: null, registers: [], services: [] };
export const MAX_CLIENT_REGISTERS = 20;

/**
 * Один телефон — один клиент: повторная заявка или анкета дополняет карточку только тем, чего в ней ещё нет.
 * Уже внесённые данные не перезаписываются, потому что формы сайта открыты без входа.
 */
export function mergeClientCard(old: ClientCardFields, add: ClientCardPatch): ClientCardFields {
  const text = (a: string | null | undefined, b: string | null | undefined) => a?.trim() || b?.trim() || "";
  const key = (r: ClientRegister) => [r.model, r.serial ?? "", r.place ?? ""].join("|").toLocaleLowerCase("ru-RU");
  const seen = new Set(old.registers.map(key));
  const registers = [...old.registers];
  for (const r of add.registers ?? []) {
    // Не добавляем марку из короткой заявки второй раз после уточнения модели мастером.
    const brandOnly = REGISTER_BRANDS.some((brand) => brand === r.model) && !r.serial && !r.place && !r.registrationNumber;
    if (brandOnly && registers.some((old) => registerBrandOf(old) === r.model)) continue;
    if (!seen.has(key(r)) && registers.length < MAX_CLIENT_REGISTERS) { seen.add(key(r)); registers.push(r); }
  }
  return {
    companyName: text(old.companyName, add.companyName), contactName: text(old.contactName, add.contactName),
    inn: text(old.inn, add.inn) || null, address: text(old.address, add.address) || null,
    email: text(old.email, add.email) || null, note: text(old.note, add.note) || null,
    registers, services: [...new Set([...old.services, ...(add.services ?? [])])],
  };
}

const fmtPhone = (p: string) => (/^7\d{10}$/.test(p) ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p);
/** Заголовок карточки: клиент из заявки может быть ещё без компании и имени. */
export const clientCardTitle = (c: Pick<ClientCard, "companyName" | "contactName" | "phone">) => c.companyName.trim() || c.contactName.trim() || fmtPhone(c.phone);

export const serviceLabel = (id: string) => CLIENT_SERVICES.find((s) => s.id === id)?.label ?? id;

/** Номер клиента с 1: совпадает с постоянным ID карточки, не зависит от порядка списка, фильтра и удалений. */
export const clientNumber = (id: string) => BigInt(id).toString();

export function clientSearchKeys(q = "") {
  const text = q.trim().toLocaleLowerCase("ru-RU");
  // «№ 12» и короткие числа — это номер клиента: иначе «2» находило бы всех, у кого в телефоне есть двойка.
  const byNumberOnly = /^(№\s*\d+|\d{1,2})$/.test(text);
  return { text, digits: byNumberOnly ? "" : normDigits(text), number: text.replace(/^№\s*/, "") };
}

export function matchesClientCard(c: ClientCard, q = "") {
  const { text, digits, number } = clientSearchKeys(q);
  return !text || clientNumber(c.id) === number ||
    [c.companyName, c.contactName].some((v) => v.toLocaleLowerCase("ru-RU").includes(text)) ||
    (!!digits && c.phone.includes(digits));
}

const idSchema = z.string().regex(/^[1-9]\d{0,17}$/);
const nullableText = (max: number) => z.string().trim().max(max).nullable().transform((v) => v || null);
export const clientCardLookupSchema = z.object({ id: idSchema.optional(), phone: z.string().regex(/^7\d{10}$/).optional() })
  .refine((d) => !!d.id || !!d.phone, "Укажите клиента");
export const editClientCardSchema = z.discriminatedUnion("section", [
  z.object({ id: idSchema, section: z.literal("contact"), contactName: z.string().trim().max(100),
    email: nullableText(255).refine((v) => !v || z.string().email().safeParse(v).success, "Проверьте почту"),
    contactAddress: nullableText(300), contactNote: nullableText(1000) }).strict(),
  z.object({ id: idSchema, section: z.literal("company"), companyName: z.string().trim().max(200),
    inn: nullableText(12).refine((v) => !v || /^(?:\d{10}|\d{12})$/.test(v), "ИНН — 10 или 12 цифр"),
    address: nullableText(300), note: nullableText(1000), registers: z.array(registerSchema).max(MAX_CLIENT_REGISTERS),
    services: z.array(z.enum(SERVICE_IDS)).max(SERVICE_IDS.length).transform((a) => [...new Set(a)]) }).strict(),
]);
export type ClientCardEdit = z.output<typeof editClientCardSchema>;
export type ClientCardSection = ClientCardEdit["section"];
export const registerBrandOf = (r: ClientRegister): string => r.brand ?? REGISTER_BRANDS.find((b) => r.model.toLocaleLowerCase("ru-RU").startsWith(b.toLocaleLowerCase("ru-RU"))) ?? "Другая";

import { z } from "zod";

/** Модели касс Эвотор для карточки клиента. */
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
  model: z.enum(EVOTOR_MODELS),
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
export type ClientCard = Omit<ClientCardData, "consent" | "inn" | "address" | "email" | "note"> & {
  id: string; inn: string | null; address: string | null; email: string | null; note: string | null; createdAt: string;
};

export const serviceLabel = (id: string) => CLIENT_SERVICES.find((s) => s.id === id)?.label ?? id;

/** Stable public number, independent of list order, filtering and deletions. */
export const clientNumber = (id: string) => (BigInt(id) + 1000n).toString();

export function clientSearchKeys(q = "") {
  const text = q.trim().toLocaleLowerCase("ru-RU");
  return { text, digits: normDigits(text), number: text.replace(/^№\s*/, "") };
}

export function matchesClientCard(c: ClientCard, q = "") {
  const { text, digits, number } = clientSearchKeys(q);
  return !text || clientNumber(c.id) === number ||
    [c.companyName, c.contactName].some((v) => v.toLocaleLowerCase("ru-RU").includes(text)) ||
    (!!digits && c.phone.includes(digits));
}

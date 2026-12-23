import { z } from "zod";

/** Прайс и счета: товары и услуги — разные позиции и никогда не объединяются в одну строку. */
export const PRICE_SECTIONS = [
  { value: "service", label: "Услуги" },
  { value: "product", label: "Товары" },
  { value: "subscription", label: "Абонентское обслуживание" },
] as const;
export type PriceSection = (typeof PRICE_SECTIONS)[number]["value"];
export type ItemKind = "service" | "product";
export const KIND_LABEL: Record<ItemKind, string> = { service: "Услуга", product: "Товар" };

export const VAT_RATES = [
  { value: "none", label: "Без НДС" },
  { value: "5", label: "НДС 5%" },
  { value: "7", label: "НДС 7%" },
  { value: "10", label: "НДС 10%" },
  { value: "22", label: "НДС 22%" },
] as const;
export type VatRate = (typeof VAT_RATES)[number]["value"];
const VAT_VALUES = VAT_RATES.map((v) => v.value) as [VatRate, ...VatRate[]];
export const vatLabel = (vat: string) => VAT_RATES.find((v) => v.value === vat)?.label ?? "Без НДС";

export type PriceItem = {
  id: number; section: PriceSection; kind: ItemKind; name: string; code: string; unit: string;
  priceKopecks: number | null; vat: VatRate; note: string; active: boolean;
};

/** В услугах — только услуги, в товарах — только товары; в абонентском обслуживании тип выбирают (тариф или пакет ИИ). */
export const kindForSection = (section: PriceSection, kind: ItemKind): ItemKind => (section === "subscription" ? kind : section);

export const priceItemSchema = z.object({
  id: z.number().int().positive().optional(),
  section: z.enum(["service", "product", "subscription"]),
  kind: z.enum(["service", "product"]),
  name: z.string().trim().min(3, "Напишите полное название").max(300, "Название длиннее 300 знаков"),
  code: z.string().trim().max(60),
  unit: z.string().trim().min(1, "Укажите единицу измерения").max(30),
  priceKopecks: z.number().int().min(0).max(100_000_000_00).nullable(),
  vat: z.enum(VAT_VALUES),
  note: z.string().trim().max(500),
}).transform((v) => ({ ...v, kind: kindForSection(v.section, v.kind) }));

/** «1 950,50» → 195050 копеек; пустая строка — цена не указана (null); мусор — undefined. */
export function parseRub(text: string): number | null | undefined {
  const s = text.replace(/[\s\u00a0₽]/g, "").replace(",", ".");
  if (!s) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return undefined;
  return Math.round(Number(s) * 100);
}
export const rub = (kopecks: number) => `${(kopecks / 100).toLocaleString("ru-RU", { minimumFractionDigits: kopecks % 100 ? 2 : 0, maximumFractionDigits: 2 })} ₽`;
export const rubPlain = (kopecks: number) => (kopecks / 100).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const digits = (n: number, message: string) => z.string().trim().regex(new RegExp(`^\\d{${n}}$`), message);
export const requisitesSchema = z.object({
  entity: z.string().trim().min(3, "Укажите название продавца").max(200),
  inn: z.string().trim().regex(/^(\d{10}|\d{12})$/, "ИНН — 10 или 12 цифр"),
  address: z.string().trim().min(5, "Укажите адрес").max(300),
  bankName: z.string().trim().min(3, "Укажите банк").max(200),
  bik: digits(9, "БИК — 9 цифр"),
  account: digits(20, "Расчётный счёт — 20 цифр"),
  corrAccount: z.union([z.literal(""), digits(20, "Корр. счёт — 20 цифр")]),
  signer: z.string().trim().max(120),
});
export type Requisites = z.output<typeof requisitesSchema>;

export type InvoiceLine = { name: string; kind: ItemKind; unit: string; qty: number; priceKopecks: number; vat: VatRate };
export const INVOICE_STATUSES = ["issued", "claimed", "paid", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  issued: "Ожидает оплаты", claimed: "Оплата на проверке", paid: "Оплачен", cancelled: "Отменён",
};
export type Invoice = {
  id: number; clientPhone: string; buyerName: string; buyerInn: string | null; status: InvoiceStatus;
  totalKopecks: number; lines: InvoiceLine[]; seller: Requisites; comment: string;
  issuedAt: string; claimedAt: string | null; paidAt: string | null; cancelledAt: string | null;
};

export const invoiceInputSchema = z.object({
  phone: z.string().trim().max(30),
  buyerName: z.string().trim().min(2, "Укажите покупателя").max(300),
  buyerInn: z.union([z.literal(""), z.string().trim().regex(/^(\d{10}|\d{12})$/, "ИНН — 10 или 12 цифр")]),
  comment: z.string().trim().max(500),
  lines: z.array(z.object({
    itemId: z.number().int().positive(),
    qty: z.number().int().min(1, "Количество — от 1").max(9999),
    priceKopecks: z.number().int().min(1, "Укажите цену").max(100_000_000_00),
  })).min(1, "Добавьте хотя бы одну позицию").max(50),
});
export const invoiceIdSchema = z.object({ id: z.number().int().positive() });
export const invoiceActionSchema = invoiceIdSchema.extend({ action: z.enum(["confirm", "cancel"]) });

export const lineSum = (l: Pick<InvoiceLine, "qty" | "priceKopecks">) => l.qty * l.priceKopecks;
export const invoiceTotal = (lines: Pick<InvoiceLine, "qty" | "priceKopecks">[]) => lines.reduce((s, l) => s + lineSum(l), 0);
/** НДС считается включённым в цену. */
export function vatIncluded(lines: InvoiceLine[]): number {
  return lines.reduce((s, l) => (l.vat === "none" ? s : s + Math.round((lineSum(l) * Number(l.vat)) / (100 + Number(l.vat)))), 0);
}

/**
 * Кто и когда меняет статус: клиент только сообщает об оплате выставленного счёта;
 * оплату подтверждает и счёт отменяет владелец; оплаченный и отменённый счёт больше не меняются.
 */
export type InvoiceAction = "claim" | "confirm" | "cancel";
export function nextInvoiceStatus(current: InvoiceStatus, action: InvoiceAction): InvoiceStatus | null {
  if (action === "claim") return current === "issued" ? "claimed" : null;
  if (current !== "issued" && current !== "claimed") return null;
  return action === "confirm" ? "paid" : "cancelled";
}
export const statusesFor = (action: InvoiceAction): InvoiceStatus[] => INVOICE_STATUSES.filter((s) => nextInvoiceStatus(s, action) !== null);

const MSK = 3 * 3600_000;
export const invoiceDate = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
export const invoiceDateLong = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", year: "numeric" });
/** Начало текущих суток и месяца по московскому времени. */
export function moscowBounds(now = new Date()): { day: string; month: string } {
  const m = new Date(now.getTime() + MSK);
  const y = m.getUTCFullYear(), mo = m.getUTCMonth();
  return { day: new Date(Date.UTC(y, mo, m.getUTCDate()) - MSK).toISOString(), month: new Date(Date.UTC(y, mo, 1) - MSK).toISOString() };
}

export type BillingSummary = { awaiting: number; awaitingSum: number; claimed: number; claimedSum: number; paidMonth: number; paidToday: number; payingClients: number };
export function summarize(rows: { status: string; totalKopecks: number; paidAt: string | null; clientPhone: string }[], now = new Date()): BillingSummary {
  const b = moscowBounds(now);
  const s: BillingSummary = { awaiting: 0, awaitingSum: 0, claimed: 0, claimedSum: 0, paidMonth: 0, paidToday: 0, payingClients: 0 };
  const payers = new Set<string>();
  for (const r of rows) {
    if (r.status === "issued") { s.awaiting++; s.awaitingSum += r.totalKopecks; }
    else if (r.status === "claimed") { s.claimed++; s.claimedSum += r.totalKopecks; }
    else if (r.status === "paid" && r.paidAt && r.paidAt >= b.month) {
      s.paidMonth += r.totalKopecks; payers.add(r.clientPhone);
      if (r.paidAt >= b.day) s.paidToday += r.totalKopecks;
    }
  }
  s.payingClients = payers.size;
  return s;
}

export function paymentPurpose(inv: Pick<Invoice, "id" | "issuedAt" | "lines">): string {
  const vat = vatIncluded(inv.lines);
  return `Оплата по счёту № ${inv.id} от ${invoiceDate(inv.issuedAt)}. ${vat ? `В том числе НДС ${rubPlain(vat)} руб.` : "НДС не облагается."}`;
}

const clean = (s: string) => s.replace(/[|\r\n]+/g, " ").trim();
/** Содержимое QR-кода для оплаты в приложении банка (ГОСТ Р 56042-2014, UTF-8). */
export function bankQrPayload(inv: Pick<Invoice, "id" | "issuedAt" | "lines" | "seller" | "totalKopecks">): string {
  const r = inv.seller;
  return ["ST00012", `Name=${clean(r.entity)}`, `PersonalAcc=${r.account}`, `BankName=${clean(r.bankName)}`, `BIC=${r.bik}`,
    `CorrespAcc=${r.corrAccount || "0"}`, `PayeeINN=${r.inn}`, `Sum=${inv.totalKopecks}`, `Purpose=${clean(paymentPurpose(inv))}`].join("|");
}

export function requisitesText(inv: Pick<Invoice, "id" | "issuedAt" | "lines" | "seller" | "totalKopecks">): string {
  const r = inv.seller;
  return [`Получатель: ${r.entity}`, `ИНН: ${r.inn}`, `Расчётный счёт: ${r.account}`, `Банк: ${r.bankName}`, `БИК: ${r.bik}`,
    ...(r.corrAccount ? [`Корр. счёт: ${r.corrAccount}`] : []), `Сумма: ${rubPlain(inv.totalKopecks)} руб.`, `Назначение платежа: ${paymentPurpose(inv)}`].join("\n");
}

/** Платёжное поручение в формате обмена «1С — Клиент банка» для загрузки в интернет-банк плательщика. Счёт плательщика выбирают в банке. */
export function bankExchangeFile(inv: Invoice, now = new Date()): string {
  const r = inv.seller, date = invoiceDate(inv.issuedAt), today = invoiceDate(now.toISOString());
  const time = now.toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow", hour12: false });
  const payer = clean(inv.buyerName), payee = clean(r.entity);
  return [
    "1CClientBankExchange", "ВерсияФормата=1.03", "Кодировка=Windows", "Отправитель=МастерКасс", "Получатель=",
    `ДатаСоздания=${today}`, `ВремяСоздания=${time}`, `ДатаНачала=${date}`, `ДатаКонца=${date}`, "РасчСчет=",
    "Документ=Платежное поручение", "СекцияДокумент=Платежное поручение", `Номер=${inv.id}`, `Дата=${date}`,
    `Сумма=${(inv.totalKopecks / 100).toFixed(2)}`, "ПлательщикСчет=",
    `Плательщик=${inv.buyerInn ? `ИНН ${inv.buyerInn} ` : ""}${payer}`, `ПлательщикИНН=${inv.buyerInn ?? ""}`, `Плательщик1=${payer}`,
    `ПолучательСчет=${r.account}`, `Получатель=ИНН ${r.inn} ${payee}`, `ПолучательИНН=${r.inn}`, `Получатель1=${payee}`,
    `ПолучательРасчСчет=${r.account}`, `ПолучательБанк1=${clean(r.bankName)}`, `ПолучательБИК=${r.bik}`, `ПолучательКорсчет=${r.corrAccount}`,
    "ВидОплаты=01", "Очередность=5", `НазначениеПлатежа=${clean(paymentPurpose(inv))}`, "КонецДокумента", "КонецФайла", "",
  ].join("\r\n");
}

/** Интернет-банки ждут этот файл в кодировке Windows-1251. */
export function encodeCp1251(text: string): Uint8Array {
  const extra: Record<string, number> = { "Ё": 0xa8, "ё": 0xb8, "№": 0xb9, "«": 0xab, "»": 0xbb, "—": 0x97, "–": 0x96, "\u00a0": 0xa0, "·": 0xb7, "…": 0x85, "“": 0x93, "”": 0x94, "„": 0x84 };
  return Uint8Array.from(Array.from(text), (ch) => {
    const c = ch.charCodeAt(0);
    if (c < 0x80) return c;
    if (c >= 0x410 && c <= 0x44f) return c - 0x350;
    return extra[ch] ?? 0x3f;
  });
}

const ONES = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
const TENS = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
const HUNDREDS = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];
const plural = (n: number, forms: [string, string, string]) => {
  const d = n % 100, u = n % 10;
  return forms[d > 10 && d < 20 ? 2 : u === 1 ? 0 : u >= 2 && u <= 4 ? 1 : 2];
};
function triad(n: number, feminine: boolean): string[] {
  const out = [HUNDREDS[Math.floor(n / 100)] ?? ""], rest = n % 100;
  if (rest < 20) out.push(feminine && rest === 1 ? "одна" : feminine && rest === 2 ? "две" : ONES[rest] ?? "");
  else out.push(TENS[Math.floor(rest / 10)] ?? "", feminine && rest % 10 === 1 ? "одна" : feminine && rest % 10 === 2 ? "две" : ONES[rest % 10] ?? "");
  return out.filter(Boolean);
}
/** Сумма прописью для счёта: «Одна тысяча пятьсот рублей 00 копеек». */
export function rublesInWords(kopecks: number): string {
  const rubles = Math.floor(kopecks / 100), kop = kopecks % 100;
  const groups: [number, boolean, [string, string, string] | null][] = [
    [Math.floor(rubles / 1e9) % 1000, false, ["миллиард", "миллиарда", "миллиардов"]],
    [Math.floor(rubles / 1e6) % 1000, false, ["миллион", "миллиона", "миллионов"]],
    [Math.floor(rubles / 1e3) % 1000, true, ["тысяча", "тысячи", "тысяч"]],
    [rubles % 1000, false, null],
  ];
  const words = groups.flatMap(([n, fem, forms]) => (n ? [...triad(n, fem), ...(forms ? [plural(n, forms)] : [])] : []));
  const text = `${words.length ? words.join(" ") : "ноль"} ${plural(rubles, ["рубль", "рубля", "рублей"])} ${String(kop).padStart(2, "0")} ${plural(kop, ["копейка", "копейки", "копеек"])}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

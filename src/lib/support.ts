import { z } from "zod";
import { requestSchema } from "./request";
import { personalDataConsentSchema } from "./consent";
import { registerBrandSchema } from "./client-cards";
import { REFERRAL_TOKEN } from "./client-referral";

export const SUPPORT_CATEGORIES = [
  { id: "connect", label: "Хочу подключиться к сервису", pipeline: "connect", stage: "new" },
  { id: "erpk", label: "Внесение данных в ЕРВК", pipeline: "ervk", stage: "new" },
  { id: "new_register", label: "Купить новую кассу", pipeline: "sales", stage: "lead" },
  { id: "malfunction", label: "Неполадки с кассой", pipeline: "service", stage: "new" },
  { id: "fn_ofd", label: "Замена ФН", pipeline: "fn_ofd", stage: "new" },
  { id: "ofd", label: "Продлить подписку ОФД", pipeline: "ofd", stage: "new" },
  { id: "marking", label: "Маркировка", pipeline: "marking", stage: "new" },
  { id: "store_prep", label: "Комплексная услуга «Подготовка магазина к работе»", pipeline: "store_prep", stage: "new" },
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];
export const supportDestination = (category: SupportCategory) => SUPPORT_CATEGORIES.find((item) => item.id === category)!;

export const supportSchema = z.object({
  requestId: z.string().uuid(),
  registerBrand: registerBrandSchema.optional(),
  category: z.enum(["connect", "erpk", "new_register", "malfunction", "fn_ofd", "ofd", "marking", "store_prep"], { errorMap: () => ({ message: "Выберите вид обращения" }) }),
  name: z.string().trim().max(100, "Имя — до 100 символов").optional().default("").refine((name) => !name || name.length >= 2, "Имя — от 2 символов"),
  ref: z.string().regex(REFERRAL_TOKEN, "Попросите прислать новую ссылку").optional(),
  phone: requestSchema.shape.phone,
  problem: z.string().trim().max(2000, "Описание — до 2000 символов").optional(),
  consent: personalDataConsentSchema,
}).transform((data) => ({ ...data, problem: data.problem || supportDestination(data.category).label }));
export type SupportData = z.output<typeof supportSchema>;
export type SupportContact = { name: string; phone: string };
declare module "@tanstack/history" { interface HistoryState { supportContact?: SupportContact } }

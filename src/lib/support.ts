import { z } from "zod";
import { requestSchema } from "./request";
import { personalDataConsentSchema } from "./consent";

export const SUPPORT_CATEGORIES = [
  { id: "erpk", label: "Внесение данных в ЕРПК", pipeline: "service", stage: "new" },
  { id: "new_register", label: "Новую кассу хочу", pipeline: "sales", stage: "lead" },
  { id: "malfunction", label: "Неполадки с кассой", pipeline: "service", stage: "new" },
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];
export const supportDestination = (category: SupportCategory) => SUPPORT_CATEGORIES.find((item) => item.id === category)!;

export const supportSchema = z.object({
  requestId: z.string().uuid(),
  category: z.enum(["erpk", "new_register", "malfunction"], { errorMap: () => ({ message: "Выберите вид обращения" }) }),
  name: z.string().trim().min(2, "Укажите ваше имя").max(100, "Имя — до 100 символов"),
  phone: requestSchema.shape.phone,
  problem: z.string().trim().min(5, "Опишите проблему подробнее").max(2000, "Описание — до 2000 символов"),
  consent: personalDataConsentSchema,
});
export type SupportData = z.output<typeof supportSchema>;
export type SupportContact = { name: string; phone: string };
declare module "@tanstack/history" { interface HistoryState { supportContact?: SupportContact } }

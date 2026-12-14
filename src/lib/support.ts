import { z } from "zod";
import { requestSchema } from "./request";
import { personalDataConsentSchema } from "./consent";

export const supportSchema = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(2, "Укажите ваше имя").max(100, "Имя — до 100 символов"),
  phone: requestSchema.shape.phone,
  problem: z.string().trim().min(5, "Опишите проблему подробнее").max(2000, "Описание — до 2000 символов"),
  consent: personalDataConsentSchema,
});
export type SupportData = z.output<typeof supportSchema>;
export type SupportContact = { name: string; phone: string };
declare module "@tanstack/history" { interface HistoryState { supportContact?: SupportContact } }

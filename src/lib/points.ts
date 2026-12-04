import { z } from "zod";
import { isValidPhone, normPhone } from "./onboarding";

/** Карточка приложения «Мастер Касс» в Маркете Эвотора — её мастер отправляет клиенту. */
export const MARKET_APP_URL = "https://market.evotor.ru/store/apps/cc0b7b4e-6365-4eb0-b03b-d29ed50ccb2d";
export const EVOTOR_LK_URL = "https://lk.evotor.ru";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

export const newPointSchema = z.object({
  phone: z.string().max(30).refine(isValidPhone, "Проверьте номер телефона").transform(normPhone),
  ownerName: opt(120),
  name: z.string().trim().min(2, "Укажите название точки").max(120),
  address: opt(200),
  serial: opt(40).refine((v) => !v || /^[0-9A-Za-z-]{6,40}$/.test(v), "Заводской номер — только цифры и буквы"),
  evotorAccount: z.enum(["new", "exists"]),
});
export type NewPoint = z.input<typeof newPointSchema>;

export type LinkState = "waiting" | "connected";
/** Касса считается подключённой, когда Эвотор сообщил установку и у клиента начался период (или уже действует подписка). */
export function linkState(sub: { status: string | null; evotor_user_id: string | null } | null): LinkState {
  if (!sub || !sub.evotor_user_id) return "waiting";
  return sub.status === "trial" || sub.status === "active" ? "connected" : "waiting";
}

export function clientSms(name: string): string {
  return `Мастер Касс: подключите сервис к кассе «${name}» — одна кнопка «Установить»: ${MARKET_APP_URL}`;
}

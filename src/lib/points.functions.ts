import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { newPointSchema } from "./points";
import { isValidPhone, normPhone } from "./onboarding";
import { readSession } from "./session.server";
import { pointState } from "./points.server";

const staff = async () => {
  const s = await readSession();
  return s && (s.role === "engineer" || s.role === "owner") ? s : null;
};
const denied = { ok: false as const, error: "Подключать точки может только мастер или «Хозяин». Войдите под своим номером." };

export const addPoint = createServerFn({ method: "POST" })
  .inputValidator((d) => newPointSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    return { ok: false as const, error: "Ручное добавление отключено. Отправьте клиенту персональную ссылку — он сам оставит обращение и согласие." };
  });

export const checkPoint = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30).refine(isValidPhone).transform(normPhone) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff())) return denied;
    return { ok: true as const, state: await pointState(data.phone) };
  });

/** Точка вошедшего клиента для кабинета директора; без входа или без точки — null (кабинет показывает пример). */
export const getMyPoint = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s) return { point: null };
  const { loadMyPoint } = await import("./my-point.server");
  try { return { point: await loadMyPoint(normPhone(s.phone)) }; }
  catch (e) { console.error("my point", (e as Error).message); return { point: null }; }
});

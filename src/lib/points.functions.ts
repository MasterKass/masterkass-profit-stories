import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { newPointSchema } from "./points";
import { isValidPhone, normPhone } from "./onboarding";
import { readSession } from "./session.server";
import { createPoint, listPoints, pointState } from "./points.server";

const staff = async () => {
  const s = await readSession();
  return s && (s.role === "engineer" || s.role === "owner") ? s : null;
};
const denied = { ok: false as const, error: "Подключать точки может только мастер или «Хозяин». Войдите под своим номером." };

export const addPoint = createServerFn({ method: "POST" })
  .inputValidator((d) => newPointSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const id = await createPoint(data, s.phone);
    if (!id) return { ok: false as const, error: "Сервер не смог сохранить точку. Попробуйте ещё раз через минуту." };
    return { ok: true as const, id, phone: data.phone };
  });

export const checkPoint = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30).refine(isValidPhone).transform(normPhone) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff())) return denied;
    return { ok: true as const, state: await pointState(data.phone) };
  });

export const myPoints = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await staff();
  if (!s) return denied;
  return { ok: true as const, points: await listPoints(s.phone, s.role === "owner") };
});

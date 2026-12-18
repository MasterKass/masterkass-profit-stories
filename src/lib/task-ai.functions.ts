import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readSession } from "./session.server";
import { getTask, logEvent } from "./task-board.server";
import { MAX_AI_IMAGES, MAX_AI_TEXT, type AiPlan } from "./task-ai";

const staff = async () => {
  const s = await readSession();
  return s && (s.role === "engineer" || s.role === "owner") ? s : null;
};
const denied = { ok: false as const, error: "Помощник доступен только мастеру или «Хозяину»." };

const taskRef = z.object({ id: z.string().max(20), title: z.string().max(300), client: z.string().max(300), pipeline: z.enum(["service", "sales", "fn", "ervk", "fn_ofd", "ofd", "marking", "store_prep", "connect"]), stage: z.string().max(40), next: z.string().max(400) });
const planInput = z.object({
  text: z.string().trim().max(MAX_AI_TEXT),
  images: z.array(z.string().regex(/^data:image\/(png|jpe?g|webp);base64,/).max(6_000_000)).max(MAX_AI_IMAGES),
  files: z.array(z.string().max(200)).max(10),
  tasks: z.array(taskRef).max(200),
  masters: z.array(z.object({ phone: z.string().max(20), name: z.string().max(120) })).max(50),
}).refine((d) => d.text.length > 0 || d.images.length > 0, "Скажите или напишите, что сделано.");

export const planFromSpeech = createServerFn({ method: "POST" })
  .inputValidator((d) => planInput.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; plan: AiPlan } | { ok: false; error: string }> => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff())) return denied;
    const { proposeTaskPlan } = await import("./task-ai.server");
    return proposeTaskPlan(data);
  });

/** Запись «что сделано» в историю задачи без смены этапа. */
export const noteTask = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d+$/), note: z.string().trim().min(2).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (s.role !== "owner" && t.assigneePhone && t.assigneePhone !== s.phone) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    await logEvent(data.id, s.phone, `Сделано: ${data.note}`);
    return { ok: true as const };
  });

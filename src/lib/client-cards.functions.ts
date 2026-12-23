import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession } from "./session.server";
import { clientCardSchema, clientCardLookupSchema, editClientCardSchema } from "./client-cards";
import { saveClientCard } from "./client-cards.server";
import { listClientsWithCash } from "./client-cash.server";
import { clientIntakeAllowed } from "./client-referral";
import { z } from "zod";

/** Клиент сам добавляет себя в базу: вход не нужен, данные проверяются схемой. */
export const submitClientCard = createServerFn({ method: "POST" })
  .inputValidator((d) => clientCardSchema.extend({ company: z.string().max(200).optional() }).parse(d))
  .handler(async ({ data }) => {
    if (data.company?.trim()) return { ok: true as const, id: "0" };
    if (!clientIntakeAllowed((await readSession())?.role)) return { ok: false as const, error: "Клиент заполняет карточку самостоятельно. Отправьте ему ссылку на обращение." };
    const { company: _trap, ...card } = data;
    try { return { ok: true as const, ...(await saveClientCard(card)) }; }
    catch (e) { console.error("mk_client_cards", (e as Error).message); return { ok: false as const, error: "Не удалось сохранить. Попробуйте ещё раз." }; }
  });

/** Список карточек — только мастеру и «Хозяину». */
export const clientCards = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ q: z.string().max(200).optional() }).parse(d))
  .handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s || (s.role !== "engineer" && s.role !== "owner")) return { ok: false as const, error: "Карточки доступны только мастеру или «Хозяину»." };
  try { return { ok: true as const, cards: await listClientsWithCash(data.q) }; }
  catch (e) { console.error("client cards", (e as Error).message); return { ok: false as const, error: "Не удалось загрузить карточки." }; }
});

/** Подробности и правка существующих клиентов — только действующая сессия мастера/хозяина. */
export const getClientCard = createServerFn({ method: "POST" })
  .inputValidator((d) => clientCardLookupSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await readSession();
    if (!s || (s.role !== "engineer" && s.role !== "owner")) return { ok: false as const, error: "Карточки доступны только мастеру или «Хозяину»." };
    try {
      const { readClientCard } = await import("./client-cards.server");
      return { ok: true as const, card: await readClientCard(data) };
    } catch { return { ok: false as const, error: "Не удалось загрузить карточку. Попробуйте снова." }; }
  });
export const updateClientCard = createServerFn({ method: "POST" })
  .inputValidator((d) => editClientCardSchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await readSession();
    if (!s || (s.role !== "engineer" && s.role !== "owner")) return { ok: false as const, error: "Изменять карточки может только мастер или «Хозяин»." };
    try {
      const { editClientCard } = await import("./client-cards.server");
      return await editClientCard(data) ? { ok: true as const } : { ok: false as const, error: "Карточка не найдена. Обновите список клиентов." };
    } catch { return { ok: false as const, error: "Не удалось сохранить карточку. Ваши изменения остались в форме." }; }
  });

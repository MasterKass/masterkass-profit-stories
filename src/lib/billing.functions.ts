import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { invoiceActionSchema, invoiceIdSchema, invoiceInputSchema, invoiceTotal, nextInvoiceStatus, priceItemSchema, requisitesSchema, statusesFor, type InvoiceLine } from "./billing";
import { canOpenClientCabinet } from "./client-work";
import { contactPhoneKey } from "./task-board";
import { REQUISITES } from "./company";

const noStore = async () => (await import("@tanstack/react-start/server")).setResponseHeader("Cache-Control", "no-store");

/** Прайс, реквизиты и все счета — только владельцам; роль перепроверяется по справочнику, а не только по сохранённой сессии. */
async function owner(): Promise<string> {
  const { readSession } = await import("./session.server");
  const s = await readSession();
  if (s?.role !== "owner") throw new Error("Нет доступа");
  const { getLoginRole } = await import("./employees.server");
  if ((await getLoginRole(s.phone)) !== "owner") throw new Error("Нет доступа");
  await noStore();
  return s.phone.replace(/\D/g, "");
}

/** Клиент видит и отмечает только счета телефона своей сессии. */
async function clientPhone(): Promise<string | null> {
  await noStore();
  const { readSession } = await import("./session.server");
  const s = await readSession();
  if (!s || !canOpenClientCabinet(s.role)) return null;
  const { getLoginRole } = await import("./employees.server");
  if (!canOpenClientCabinet((await getLoginRole(s.phone)) ?? "")) return null;
  return contactPhoneKey(s.phone);
}

export const getOwnerBilling = createServerFn({ method: "POST" }).handler(async () => {
  await owner();
  const db = await import("./billing.server");
  const [items, requisites, invoices, summary] = await Promise.all([db.listPriceItems(), db.readRequisites(), db.listInvoices(), db.billingSummary()]);
  return { items, requisites, invoices, summary, defaults: { entity: REQUISITES.entity, inn: REQUISITES.inn, address: REQUISITES.address } };
});

export const saveOwnerPriceItem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => priceItemSchema.parse(d))
  .handler(async ({ data }) => {
    await owner();
    const { savePriceItem } = await import("./billing.server");
    return { item: await savePriceItem(data) };
  });

export const setOwnerPriceItemActive = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number().int().positive(), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    await owner();
    const { setPriceItemActive } = await import("./billing.server");
    return { ok: await setPriceItemActive(data.id, data.active) };
  });

export const saveBillingRequisites = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => requisitesSchema.parse(d))
  .handler(async ({ data }) => {
    await owner();
    const { saveRequisites } = await import("./billing.server");
    await saveRequisites(data);
    return { ok: true as const };
  });

/** Подсказка покупателя по карточке клиента с этим телефоном. */
export const findBillingClient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }) => {
    await owner();
    const key = contactPhoneKey(data.phone);
    if (!key) return { ok: false as const, error: "Проверьте номер телефона." };
    const { readClientCard } = await import("./client-cards.server");
    const card = await readClientCard({ phone: key });
    if (!card) return { ok: false as const, error: "Карточки клиента с таким телефоном нет. Заполните покупателя вручную." };
    return { ok: true as const, name: card.companyName || card.contactName || "", inn: card.inn ?? "" };
  });

export const createOwnerInvoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => invoiceInputSchema.parse(d))
  .handler(async ({ data }) => {
    const createdBy = await owner();
    const key = contactPhoneKey(data.phone);
    if (!key) return { ok: false as const, error: "Проверьте номер телефона клиента." };
    const db = await import("./billing.server");
    const seller = await db.readRequisites();
    if (!seller) return { ok: false as const, error: "Сначала заполните реквизиты для счетов во вкладке «Реквизиты»." };
    const items = new Map((await db.listPriceItems()).map((i) => [i.id, i]));
    const lines: InvoiceLine[] = [];
    for (const l of data.lines) {
      const item = items.get(l.itemId);
      if (!item || !item.active) return { ok: false as const, error: "Одной из позиций больше нет в прайсе. Обновите страницу." };
      // Название, тип и ставка берутся из справочника и закрепляются в счёте на дату выставления.
      lines.push({ name: item.name, kind: item.kind, unit: item.unit, qty: l.qty, priceKopecks: l.priceKopecks, vat: item.vat });
    }
    const invoice = await db.insertInvoice({ clientPhone: key, buyerName: data.buyerName, buyerInn: data.buyerInn || null, comment: data.comment, lines, seller, totalKopecks: invoiceTotal(lines), createdBy });
    return { ok: true as const, id: invoice.id };
  });

export const setOwnerInvoiceStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => invoiceActionSchema.parse(d))
  .handler(async ({ data }) => {
    await owner();
    const to = nextInvoiceStatus("issued", data.action);
    if (to !== "paid" && to !== "cancelled") return { ok: false as const, error: "Действие недоступно." };
    const { moveInvoice } = await import("./billing.server");
    const ok = await moveInvoice(data.id, statusesFor(data.action), to);
    return ok ? { ok: true as const } : { ok: false as const, error: "Счёт уже оплачен или отменён." };
  });

export const myInvoices = createServerFn({ method: "POST" }).handler(async () => {
  const phone = await clientPhone();
  if (!phone) return { ok: false as const, error: "Войдите по телефону, чтобы увидеть счета." };
  try {
    const { listInvoices } = await import("./billing.server");
    return { ok: true as const, invoices: await listInvoices(phone) };
  } catch { return { ok: false as const, error: "Не удалось загрузить счета. Попробуйте ещё раз." }; }
});

/** «Я оплатил»: клиент сообщает об оплате, но оплаченным счёт становится только после подтверждения владельцем. */
export const claimMyInvoicePaid = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => invoiceIdSchema.parse(d))
  .handler(async ({ data }) => {
    const phone = await clientPhone();
    if (!phone) return { ok: false as const, error: "Войдите по телефону, чтобы отметить оплату." };
    try {
      const { moveInvoice } = await import("./billing.server");
      const ok = await moveInvoice(data.id, statusesFor("claim"), "claimed", phone);
      return ok ? { ok: true as const } : { ok: false as const, error: "Этот счёт уже отмечен или недоступен." };
    } catch { return { ok: false as const, error: "Не удалось отметить оплату. Попробуйте ещё раз." }; }
  });

import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession } from "./session.server";
import { crmQuerySchema } from "./crm";
import { listCompanies, listContacts } from "./crm.server";

const denied = { ok: false as const, error: "Контакты доступны только мастеру или «Хозяину»." };
const noDb = { ok: false as const, error: "Контакты и компании хранятся на сервере мастеркасс.рф. В предпросмотре их нет." };
const staff = async () => { const s = await readSession(); return !!s && (s.role === "engineer" || s.role === "owner"); };

export const crmDirectory = createServerFn({ method: "POST" })
  .inputValidator((d) => crmQuerySchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff())) return denied;
    const [contacts, companies] = await Promise.all([listContacts(data.q), listCompanies(data.q)]);
    return contacts && companies ? { ok: true as const, contacts, companies } : noDb;
  });

/** Подсказки для формы сделки: до 6 контактов и 6 компаний по первым буквам или цифрам. */
export const crmSuggest = createServerFn({ method: "POST" })
  .inputValidator((d) => crmQuerySchema.parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff()) || !data.q || data.q.length < 2) return { ok: true as const, contacts: [], companies: [] };
    const [contacts, companies] = await Promise.all([listContacts(data.q, 6), listCompanies(data.q, 6)]);
    return { ok: true as const, contacts: contacts ?? [], companies: companies ?? [] };
  });

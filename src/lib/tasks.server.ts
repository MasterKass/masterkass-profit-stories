import { local, usesLocalDb } from "./staff-db.server";
import { contactPhoneKey, firstLeadStep, initialTaskMaster, sourceLabel } from "./task-board";
import { logEvent } from "./task-board.server";
import { rememberSiteClient } from "./client-cards.server";

/**
 * Внутренняя очередь заявок и задач сервиса (вместо сторонней CRM).
 * На мастеркасс.рф пишет в PostgreSQL Selectel (таблица mk_tasks), в предпросмотре без DATABASE_URL — только журнал сервера.
 */
export type NewTask = {
  kind: "lead" | "task";
  title: string;
  description?: string;
  source: string;
  phone?: string;
  email?: string;
  name?: string;
  deadline?: string;
  inn?: string;
  companyName?: string;
};

export async function addTask(t: NewTask): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const r = await saveTask(t);
  // Заявка с телефоном пополняет базу клиентов; повтор телефона дополняет карточку, а задача создаётся в любом случае.
  if (r.ok) await rememberSiteClient({ phone: t.phone, name: t.name, email: t.email, companyName: t.companyName, inn: t.inn });
  return r;
}

async function saveTask(t: NewTask): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!usesLocalDb()) {
    console.info("[preview] service task", t.kind, t.title);
    return { ok: true, id: "preview" };
  }
  try {
    const sql = await local();
    const assignee = initialTaskMaster();
    if (t.kind === "lead") {
      const [row] = await sql.begin(async (tx) => {
        let companyId: number | null = null;
        if (t.inn) {
          const [c] = await tx<{ id: number }[]>`INSERT INTO mk_crm_companies (inn, name) VALUES (${t.inn}, ${t.companyName ?? null})
            ON CONFLICT (inn) DO UPDATE SET name = COALESCE(mk_crm_companies.name, EXCLUDED.name), updated_at = now() RETURNING id`;
          companyId = c?.id ?? null;
        }
        const key = contactPhoneKey(t.phone);
        let contactId: number | null = null;
        if (key || t.email) {
          const [c] = key
            ? await tx<{ id: number; company_id?: number | null }[]>`INSERT INTO mk_crm_contacts (phone, name, email, company_id, source) VALUES (${key}, ${t.name ?? null}, ${t.email ?? null}, ${companyId}, ${t.source})
                ON CONFLICT (phone) DO UPDATE SET name = COALESCE(mk_crm_contacts.name, EXCLUDED.name), email = COALESCE(mk_crm_contacts.email, EXCLUDED.email),
                company_id = COALESCE(mk_crm_contacts.company_id, EXCLUDED.company_id), updated_at = now() RETURNING id, company_id`
            : await tx<{ id: number; company_id?: number | null }[]>`INSERT INTO mk_crm_contacts (name, email, company_id, source) VALUES (${t.name ?? null}, ${t.email ?? null}, ${companyId}, ${t.source}) RETURNING id`;
          contactId = c?.id ?? null;
          // Повторная заявка с известного номера идёт на уже существующего клиента и его компанию.
          companyId = companyId ?? c?.company_id ?? null;
        }
        const step = firstLeadStep();
        return tx<{ id: number }[]>`
          INSERT INTO mk_tasks (kind, title, description, source, phone, email, name, inn, deadline, pipeline, stage, next_action, next_at, contact_id, company_id, assignee_phone)
          VALUES ('lead', ${t.title}, ${t.description ?? null}, ${t.source}, ${t.phone ?? null}, ${t.email ?? null}, ${t.name ?? null}, ${t.inn ?? null}, ${t.deadline ?? null},
            'sales', 'lead', ${step.action}, ${step.at}, ${contactId}, ${companyId}, ${assignee})
          RETURNING id`;
      });
      if (row) await logEvent(String(row.id), "Система", `Заявка поступила: ${sourceLabel(t.source)}. Первичная обработка AI${t.description ? `. ${t.description}` : ""}`);
      return { ok: true, id: String(row?.id ?? "") };
    }
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO mk_tasks (kind, title, description, source, phone, email, name, deadline, assignee_phone)
      VALUES (${t.kind}, ${t.title}, ${t.description ?? null}, ${t.source}, ${t.phone ?? null}, ${t.email ?? null}, ${t.name ?? null}, ${t.deadline ?? null}, ${assignee})
      RETURNING id`;
    if (row) await logEvent(String(row.id), "Система", `Заявка поступила: ${sourceLabel(t.source)}. Первичная обработка AI${t.description ? `. ${t.description}` : ""}`);
    return { ok: true, id: String(row?.id ?? "") };
  } catch (e) {
    console.error("service task save failed", e);
    return { ok: false, error: "save_error" };
  }
}

/** Есть ли задача с таким началом названия за последние сутки — защита от повторов между запусками. */
export async function recentTaskExists(marker: string): Promise<boolean> {
  if (!usesLocalDb()) return false;
  const sql = await local();
  const rows = await sql`SELECT 1 FROM mk_tasks WHERE title LIKE ${marker.replace(/[%_\\]/g, "\\$&") + "%"} AND created_at > now() - interval '24 hours' LIMIT 1`;
  return rows.length > 0;
}

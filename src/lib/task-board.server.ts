import { local, usesLocalDb } from "./staff-db.server";
import { dbListEngineers } from "./staff-db.server";
import { getDisplayName } from "./employees.server";
import { canonPhone, initialTaskMaster, masterName, mergeMasters, stageMoveText, taskNeedsMaster, type Master, type TaskEvent } from "./task-board";
import { contactPhoneKey, defaultPipeline, hasStage, isPipeline, stageFromStatus, statusForStage, type BoardTask, type PipelineId, type TaskStatus } from "./task-board";
import { clientWork, type ClientWork } from "./client-work";
import type { TaskClient } from "./task-board";
import { clientNumber } from "./client-cards";

/** Подставляет в задачи зарегистрированного клиента с тем же телефоном; только для сотрудников, в клиентский кабинет не уходит. */
export async function attachClients(tasks: BoardTask[]): Promise<BoardTask[]> {
  const keyOf = (t: BoardTask) => contactPhoneKey(t.contactPhone ?? t.phone);
  const keys = [...new Set(tasks.map(keyOf).filter((k): k is string => !!k))];
  if (keys.length === 0) return tasks;
  let rows: Record<string, unknown>[] = [];
  try {
    if (!usesLocalDb()) {
      const { data, error } = await (await cloud()).from("mk_client_cards").select("id, company_name, inn, address, contact_name, phone, registers").in("phone", keys).order("id", { ascending: true });
      if (error) throw new Error(error.message);
      rows = (data ?? []) as Record<string, unknown>[];
    } else {
      const sql = await local();
      rows = await sql`SELECT id, company_name, inn, address, contact_name, phone, registers FROM mk_client_cards WHERE phone IN ${sql(keys)} ORDER BY id`;
    }
  } catch (e) {
    console.error("client cards for tasks failed", e);
    return tasks;
  }
  const byPhone = new Map<string, TaskClient>();
  for (const r of rows ?? []) byPhone.set(String(r["phone"]), {
    number: clientNumber(String(r["id"])), companyName: String(r["company_name"]), inn: (r["inn"] as string) ?? null,
    address: (r["address"] as string) ?? null, contactName: String(r["contact_name"]), registers: (Array.isArray(r["registers"]) ? r["registers"] : []) as TaskClient["registers"],
  });
  return tasks.map((t) => { const c = byPhone.get(keyOf(t) ?? ""); return c ? { ...t, client: c } : t; });
}

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const map = (r: Record<string, unknown>): BoardTask => {
  const kind = String(r["kind"]), source = String(r["source"]), status = String(r["status"]);
  const rawP = (r["pipeline"] as string) ?? "";
  const pipeline: PipelineId = isPipeline(rawP) ? rawP : defaultPipeline({ kind, source });
  const rawS = (r["stage"] as string) ?? "";
  return {
  pipeline, stage: hasStage(pipeline, rawS) ? rawS : stageFromStatus(pipeline, status),
  nextAction: (r["next_action"] as string) ?? null,
  nextAt: r["next_at"] ? new Date(r["next_at"] as string).toISOString() : null,
  amount: r["amount"] == null ? null : Number(r["amount"]),
  contactName: (r["contact_name"] as string) ?? null, contactPhone: (r["contact_phone"] as string) ?? null,
  companyName: (r["company_name"] as string) ?? null, companyInn: (r["company_inn"] as string) ?? null,
  id: String(r["id"]), kind: String(r["kind"]), status: String(r["status"]), title: String(r["title"]),
  description: (r["description"] as string) ?? null, source: String(r["source"]), phone: (r["phone"] as string) ?? null,
  name: (r["name"] as string) ?? null, address: (r["address"] as string) ?? null,
  inn: (r["inn"] as string) ?? null, registerBrand: (r["register_brand"] as string) ?? null,
  deadline: r["deadline"] ? new Date(r["deadline"] as string).toISOString().slice(0, 10) : null,
  assigneePhone: (r["assignee_phone"] as string) ?? null, doneNote: (r["done_note"] as string) ?? null,
  doneAt: r["done_at"] ? new Date(r["done_at"] as string).toISOString() : null,
  createdAt: new Date(r["created_at"] as string).toISOString(),
  };
};

/** Владелец видит все задачи; мастер — свои и общие (не взятые никем). */
export async function listBoard(phone: string, all: boolean): Promise<BoardTask[] | null> {
  if (!usesLocalDb()) {
    let query = (await cloud()).from("mk_tasks").select("*").gte("created_at", new Date(Date.now() - 120 * 86400000).toISOString());
    if (!all) query = query.or(`assignee_phone.is.null,assignee_phone.eq.${canonPhone(phone)}`);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => map(r));
  }
  const sql = await local();
  const rows = all
    ? await sql`SELECT t.*, ct.name AS contact_name, ct.phone AS contact_phone, co.name AS company_name, co.inn AS company_inn FROM mk_tasks t LEFT JOIN mk_crm_contacts ct ON ct.id = t.contact_id LEFT JOIN mk_crm_companies co ON co.id = t.company_id WHERE t.created_at > now() - interval '120 days' ORDER BY t.created_at DESC LIMIT 300`
    : await sql`SELECT t.*, ct.name AS contact_name, ct.phone AS contact_phone, co.name AS company_name, co.inn AS company_inn FROM mk_tasks t LEFT JOIN mk_crm_contacts ct ON ct.id = t.contact_id LEFT JOIN mk_crm_companies co ON co.id = t.company_id WHERE (t.assignee_phone IS NULL OR t.assignee_phone = ${phone}) AND t.created_at > now() - interval '120 days' ORDER BY t.created_at DESC LIMIT 300`;
  return rows.map((r) => map(r as Record<string, unknown>));
}

export async function createOwnTask(t: { title: string; description?: string | undefined; phone?: string | undefined; name?: string | undefined; inn?: string | undefined; address?: string | undefined; deadline?: string | undefined; pipeline?: PipelineId | undefined; amount?: number | undefined; contactId?: string | undefined; companyId?: string | undefined; companyName?: string | undefined; assigneePhone?: string | undefined }, by: string, owner: boolean): Promise<string | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const assignee = initialTaskMaster(t.assigneePhone ?? (owner ? undefined : by));
  const [row] = await sql.begin(async (tx) => {
    // Сделка привязывается к выбранным из базы контакту и компании; если их не выбрали — находим или создаём по ИНН и телефону.
    let companyId: number | null = t.companyId ? Number(t.companyId) : null;
    if (!companyId && t.inn) {
      const [c] = await tx<{ id: number }[]>`INSERT INTO mk_crm_companies (inn, name, address) VALUES (${t.inn}, ${t.companyName || null}, ${t.address || null})
        ON CONFLICT (inn) DO UPDATE SET name = COALESCE(mk_crm_companies.name, EXCLUDED.name), address = COALESCE(mk_crm_companies.address, EXCLUDED.address), updated_at = now() RETURNING id`;
      companyId = c?.id ?? null;
    }
    let contactId: number | null = t.contactId ? Number(t.contactId) : null;
    const key = contactPhoneKey(t.phone);
    if (!contactId && key) {
      const [c] = await tx<{ id: number }[]>`INSERT INTO mk_crm_contacts (phone, name, company_id, source) VALUES (${key}, ${t.name || null}, ${companyId}, 'engineer')
        ON CONFLICT (phone) DO UPDATE SET name = COALESCE(mk_crm_contacts.name, EXCLUDED.name), company_id = COALESCE(mk_crm_contacts.company_id, EXCLUDED.company_id), updated_at = now() RETURNING id`;
      contactId = c?.id ?? null;
    }
    return tx<{ id: number }[]>`
      INSERT INTO mk_tasks (kind, title, description, source, phone, name, inn, address, deadline, assignee_phone, created_by_phone, pipeline, amount, contact_id, company_id)
      VALUES ('task', ${t.title}, ${t.description || null}, 'engineer', ${t.phone || null}, ${t.name || null}, ${t.inn || null}, ${t.address || null}, ${t.deadline || null}, ${assignee}, ${by}, ${t.pipeline ?? "service"}, ${t.amount ?? null}, ${contactId}, ${companyId})
      RETURNING id`;
  });
  if (row) {
    const masters = await listMasters();
    await logEvent(String(row.id), by, `Задача создана${assignee ? `, ответственный: ${masterName(masters, assignee)}` : ", ответственный не назначен"}. Первичная обработка AI`);
  }
  return row ? String(row.id) : null;
}

export async function getTask(id: string): Promise<BoardTask | null> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_tasks").select("*").eq("id", Number(id)).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? map(data) : null;
  }
  const sql = await local();
  const [r] = await sql`SELECT t.*, ct.name AS contact_name, ct.phone AS contact_phone, co.name AS company_name, co.inn AS company_inn FROM mk_tasks t LEFT JOIN mk_crm_contacts ct ON ct.id = t.contact_id LEFT JOIN mk_crm_companies co ON co.id = t.company_id WHERE t.id = ${id}`;
  return r ? map(r as Record<string, unknown>) : null;
}

/** Session phone only: never accept a client's phone or company from browser input. */
export async function listClientWork(phone: string): Promise<ClientWork[] | null> {
  const key = contactPhoneKey(phone);
  if (!key) return null;
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_tasks")
      .select("id, kind, status, title, description, source, phone, name, pipeline, stage, assignee_phone, next_action, next_at, done_note, done_at, created_at, updated_at")
      .in("phone", [key, `+${key}`]).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => clientWork(map(r as Record<string, unknown>)));
  }
  const sql = await local();
  const rows = await sql`SELECT t.* FROM mk_tasks t
    WHERE regexp_replace(coalesce(t.phone, ''), '[^0-9]', '', 'g') = ${key}
      OR t.contact_id IN (SELECT id FROM mk_crm_contacts WHERE phone = ${key})
    ORDER BY coalesce(t.done_at, t.updated_at, t.created_at) DESC LIMIT 200`;
  return rows.map((r) => clientWork(map(r as Record<string, unknown>)));
}

export async function setStatus(id: string, to: TaskStatus, by: string, note?: string | undefined): Promise<boolean> {
  const sql = await local();
  const rows = await sql`
    UPDATE mk_tasks SET status = ${to}, updated_at = now(),
      assignee_phone = COALESCE(assignee_phone, ${by}),
      done_at = ${to === "done" ? sql`now()` : null},
      done_note = ${to === "done" ? note || null : sql`done_note`}
    WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

/** Перенос заявки на этап воронки; статус для истории работ выводится из этапа. */
export async function setStage(id: string, pipeline: PipelineId, stage: string, by: string, note: string | undefined, from: string, claim: boolean): Promise<boolean> {
  if (!usesLocalDb()) {
    const to = statusForStage(pipeline, stage);
    const { data, error } = await (await cloud()).from("mk_tasks").update({ pipeline, stage, status: to, updated_at: new Date().toISOString(), done_at: to === "done" ? new Date().toISOString() : null, ...(note ? { done_note: note } : {}) }).eq("id", Number(id)).select("id");
    if (error) throw new Error(error.message);
    if (data?.length) await logEvent(id, by, `${stageMoveText(pipeline, from, stage)}${note ? `. ${note}` : ""}`);
    return !!data?.length;
  }
  const sql = await local();
  const to = statusForStage(pipeline, stage);
  const rows = await sql`
    UPDATE mk_tasks SET pipeline = ${pipeline}, stage = ${stage}, status = ${to}, updated_at = now(),
      assignee_phone = ${claim ? sql`COALESCE(assignee_phone, ${by})` : sql`assignee_phone`},
      done_at = ${to === "done" ? sql`COALESCE(done_at, now())` : null},
      done_note = ${to === "done" ? note || sql`done_note` : sql`done_note`}
    WHERE id = ${id} RETURNING id, assignee_phone`;
  if (rows.length > 0) {
    const assigneePhone = (rows[0]?.["assignee_phone"] as string | null) ?? null;
    const transferred = taskNeedsMaster({ pipeline, stage, status: to, assigneePhone })
      && !taskNeedsMaster({ pipeline, stage: from, status: statusForStage(pipeline, from), assigneePhone });
    const handoff = transferred ? `. Передано мастеру: ${masterName(await listMasters(), assigneePhone)}` : "";
    await logEvent(id, by, `${stageMoveText(pipeline, from, stage)}${handoff}${note ? `. ${note}` : ""}`);
  }
  return rows.length > 0;
}

export async function setNextAction(id: string, action: string, at: string): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_tasks").update({ next_action: action, next_at: at, updated_at: new Date().toISOString() }).eq("id", Number(id)).select("id");
    if (error) throw new Error(error.message);
    return !!data?.length;
  }
  const sql = await local();
  const rows = await sql`UPDATE mk_tasks SET next_action = ${action}, next_at = ${at}, updated_at = now() WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

/** Кого можно назначить ответственным: официальные мастера и активные мастера из базы. */
export async function listMasters(): Promise<Master[]> {
  const eng = await dbListEngineers().catch(() => []);
  return mergeMasters(eng.filter((e) => e.active).map((e) => ({ phone: e.phone, name: e.name })));
}

export async function setAssignee(id: string, phone: string, by: string, masters: Master[]): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_tasks").update({ assignee_phone: canonPhone(phone), updated_at: new Date().toISOString() }).eq("id", Number(id)).select("id");
    if (error) throw new Error(error.message);
    if (data?.length) await logEvent(id, by, `Ответственный: ${masterName(masters, phone)}`);
    return !!data?.length;
  }
  const sql = await local();
  const rows = await sql`UPDATE mk_tasks SET assignee_phone = ${canonPhone(phone)}, updated_at = now() WHERE id = ${id} RETURNING id`;
  if (rows.length > 0) await logEvent(id, by, `Ответственный: ${masterName(masters, phone)}`);
  return rows.length > 0;
}

/** История задачи: кто и когда создал, назначил, перенёс. Сбой записи не мешает самому действию. */
export async function logEvent(id: string, by: string, text: string): Promise<void> {
  try {
    if (!usesLocalDb()) {
      const name = await getDisplayName(by).catch(() => null);
      const { error } = await (await cloud()).from("mk_task_events").insert({ task_id: Number(id), by_phone: by, by_name: name, text });
      if (error) throw new Error(error.message);
      return;
    }
    const sql = await local();
    const name = await getDisplayName(by).catch(() => null);
    await sql`INSERT INTO mk_task_events (task_id, by_phone, by_name, text) VALUES (${id}, ${by}, ${name}, ${text})`;
  } catch (e) { console.error("task history", e); }
}

export async function listEvents(id: string): Promise<TaskEvent[]> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_task_events").select("at,by_name,by_phone,text").eq("task_id", Number(id)).order("at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({ at: new Date(r.at).toISOString(), by: r.by_name ?? r.by_phone, text: r.text }));
  }
  const sql = await local();
  const rows = await sql<{ at: string; by_name: string | null; by_phone: string | null; text: string }[]>`SELECT at, by_name, by_phone, text FROM mk_task_events WHERE task_id = ${id} ORDER BY at DESC LIMIT 100`;
  return rows.map((r) => ({ at: new Date(r.at).toISOString(), by: r.by_name ?? r.by_phone, text: r.text }));
}

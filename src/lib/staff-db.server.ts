import type { Employee } from "./employees";
import { BILLING_SCHEMA } from "./billing-schema.server";

/**
 * Хранилище сотрудников и сеансов входа.
 * На мастеркасс.рф (Selectel, 152-ФЗ) задан DATABASE_URL — данные пишутся в локальную PostgreSQL сервера.
 * Без DATABASE_URL (предпросмотр Lovable) — в базу Lovable Cloud.
 */
type Sql = ReturnType<typeof import("postgres").default>;
let sqlPromise: Promise<Sql> | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS mk_employees (
  phone text PRIMARY KEY CHECK (phone ~ '^7[0-9]{10}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  active boolean NOT NULL DEFAULT true,
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mk_employee_roles (
  employee_phone text PRIMARY KEY REFERENCES mk_employees(phone) ON DELETE CASCADE,
  role text NOT NULL CHECK (role = 'engineer')
);
CREATE TABLE IF NOT EXISTS mk_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '365 days'
);
CREATE TABLE IF NOT EXISTS mk_clients (
  phone text PRIMARY KEY,
  email text,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mk_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_phone text NOT NULL UNIQUE REFERENCES mk_clients(phone) ON DELETE CASCADE,
  tariff text NOT NULL DEFAULT 'cyan',
  status text NOT NULL DEFAULT 'pending',
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  evotor_user_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mk_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_phone text NOT NULL,
  owner_name text,
  name text NOT NULL,
  address text,
  serial text,
  evotor_account text NOT NULL DEFAULT 'new' CHECK (evotor_account IN ('new','exists')),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_points_created_by_idx ON mk_points (created_by_phone, created_at DESC);
CREATE TABLE IF NOT EXISTS mk_tasks (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('lead','task')),
  status text NOT NULL DEFAULT 'new',
  title text NOT NULL,
  description text,
  source text NOT NULL,
  phone text,
  email text,
  name text,
  deadline date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_tasks_created_idx ON mk_tasks (created_at DESC);
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS support_request_id uuid;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS consent_at timestamptz;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS register_brand text;
CREATE UNIQUE INDEX IF NOT EXISTS mk_tasks_support_request_idx ON mk_tasks(support_request_id);
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS assignee_phone text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS created_by_phone text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS inn text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS done_note text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS done_at timestamptz;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS pipeline text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS stage text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS next_action text;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS next_at timestamptz;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS amount integer;
CREATE TABLE IF NOT EXISTS mk_crm_companies (
  id bigserial PRIMARY KEY,
  name text,
  inn text UNIQUE,
  address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mk_crm_contacts (
  id bigserial PRIMARY KEY,
  name text,
  phone text UNIQUE,
  email text,
  role text,
  company_id bigint REFERENCES mk_crm_companies(id) ON DELETE SET NULL,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS contact_id bigint;
ALTER TABLE mk_tasks ADD COLUMN IF NOT EXISTS company_id bigint;
CREATE TABLE IF NOT EXISTS mk_evotor_accounts (
  evotor_user_id text PRIMARY KEY,
  installed boolean NOT NULL DEFAULT false,
  installed_at timestamptz,
  removed_at timestamptz,
  api_token text,
  phone text,
  deal_id bigint,
  linked_at timestamptz,
  redeem_percent integer NOT NULL DEFAULT 30,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mk_devices (
  device_id text PRIMARY KEY,
  evotor_user_id text,
  name text,
  store_id text,
  serial_number text,
  model text,
  raw jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_devices_user_idx ON mk_devices (evotor_user_id);
CREATE TABLE IF NOT EXISTS mk_task_events (
  id bigserial PRIMARY KEY,
  task_id bigint NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  by_phone text,
  by_name text,
  text text NOT NULL
);
CREATE INDEX IF NOT EXISTS mk_task_events_task_idx ON mk_task_events (task_id, at);
CREATE TABLE IF NOT EXISTS mk_task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id bigint NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 180),
  mime text NOT NULL,
  size integer NOT NULL CHECK (size BETWEEN 1 AND 5242880),
  content bytea NOT NULL CHECK (octet_length(content) = size),
  by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_task_attachments_task_idx ON mk_task_attachments (task_id, created_at);
CREATE TABLE IF NOT EXISTS mk_client_cards (
  id bigserial PRIMARY KEY,
  company_name text NOT NULL,
  inn text,
  address text,
  contact_name text NOT NULL,
  phone text NOT NULL,
  email text,
  registers jsonb NOT NULL DEFAULT '[]'::jsonb,
  services text[] NOT NULL DEFAULT '{}',
  note text,
  source text NOT NULL DEFAULT 'self',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mk_client_cards ADD COLUMN IF NOT EXISTS contact_address text;
ALTER TABLE mk_client_cards ADD COLUMN IF NOT EXISTS contact_note text;
CREATE INDEX IF NOT EXISTS mk_client_cards_created_idx ON mk_client_cards (created_at DESC);
CREATE TABLE IF NOT EXISTS mk_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cabinet text NOT NULL DEFAULT 'owner',
  day date NOT NULL,
  time_at text CHECK (time_at IS NULL OR time_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mk_calendar_events ADD COLUMN IF NOT EXISTS completed boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS mk_calendar_events_day_idx ON mk_calendar_events (cabinet, created_by_phone, day);
CREATE INDEX IF NOT EXISTS mk_calendar_events_phone_day_idx ON mk_calendar_events (created_by_phone, day);
CREATE TABLE IF NOT EXISTS mk_blog_topics (
  id bigserial PRIMARY KEY,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 8000),
  status text NOT NULL DEFAULT 'idea' CHECK (status IN ('idea','notes','draft','review','published')),
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mk_blog_topics_updated_idx ON mk_blog_topics (updated_at DESC, id DESC);`;

export const usesLocalDb = () => !!process.env["DATABASE_URL"];

export async function local(): Promise<Sql> {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      const postgres = (await import("postgres")).default;
      const sql = postgres(process.env["DATABASE_URL"]!, { max: 5, idle_timeout: 30, connect_timeout: 5 });
      await sql.unsafe(SCHEMA + BILLING_SCHEMA);
      return sql;
    })().catch((e) => { sqlPromise = null; throw e; });
  }
  return sqlPromise;
}

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export class DuplicateEmployeeError extends Error {}

export async function dbListEngineers(): Promise<Employee[]> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql<{ phone: string; name: string; active: boolean }[]>`
      SELECT e.phone, e.name, e.active FROM mk_employee_roles r JOIN mk_employees e ON e.phone = r.employee_phone
      WHERE r.role = 'engineer' ORDER BY e.phone LIMIT 200`;
    return rows.map((r) => ({ phone: r.phone, name: r.name, active: r.active, role: "engineer" }));
  }
  const { data, error } = await (await cloud()).from("mk_employee_roles")
    .select("employee_phone, role, mk_employees!inner(name, active, created_at)").order("employee_phone").limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []).filter((r) => r.role === "engineer").map((r) => ({
    phone: r.employee_phone, name: r.mk_employees.name, active: r.mk_employees.active, role: "engineer",
  }));
}

export async function dbRegisterEngineer(phone: string, name: string, createdBy: string): Promise<void> {
  if (usesLocalDb()) {
    const sql = await local();
    try {
      await sql.begin(async (tx) => {
        await tx`INSERT INTO mk_employees (phone, name, created_by_phone) VALUES (${phone}, ${name}, ${createdBy})`;
        await tx`INSERT INTO mk_employee_roles (employee_phone, role) VALUES (${phone}, 'engineer')`;
      });
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new DuplicateEmployeeError();
      throw e;
    }
    return;
  }
  const { error } = await (await cloud()).rpc("mk_register_engineer", { p_phone: phone, p_name: name, p_created_by_phone: createdBy });
  if (error) { if (error.code === "23505") throw new DuplicateEmployeeError(); throw new Error(error.message); }
}

export async function dbSetEmployeeActive(phone: string, active: boolean): Promise<boolean> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql`UPDATE mk_employees SET active = ${active} WHERE phone = ${phone} RETURNING phone`;
    return rows.length > 0;
  }
  const { data, error } = await (await cloud()).from("mk_employees").update({ active }).eq("phone", phone).select("phone").maybeSingle();
  return !error && !!data;
}

export async function dbEmployeeRole(phone: string): Promise<{ role: string; active: boolean; name: string } | null> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql<{ role: string; active: boolean; name: string }[]>`
      SELECT r.role, e.active, e.name FROM mk_employee_roles r JOIN mk_employees e ON e.phone = r.employee_phone WHERE r.employee_phone = ${phone}`;
    return rows[0] ?? null;
  }
  const { data, error } = await (await cloud()).from("mk_employee_roles")
    .select("role, mk_employees!inner(active, name)").eq("employee_phone", phone).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { role: data.role, active: data.mk_employees.active, name: data.mk_employees.name } : null;
}

// ---- Сеансы входа. Ошибка = база недоступна (вызывающий код доверяет подписи). ----

export async function dbInsertSession(s: { phone: string; role: string; tokenHash: string; userAgent: string; expiresAt: string }) {
  if (usesLocalDb()) {
    const sql = await local();
    await sql`INSERT INTO mk_sessions (phone, role, token_hash, user_agent, expires_at) VALUES (${s.phone}, ${s.role}, ${s.tokenHash}, ${s.userAgent}, ${s.expiresAt})`;
    return;
  }
  const { error } = await (await cloud()).from("mk_sessions").insert({ phone: s.phone, role: s.role, token_hash: s.tokenHash, user_agent: s.userAgent, expires_at: s.expiresAt });
  if (error) throw new Error(error.message);
}

/** true — сеанс есть и продлён, false — сеанса больше нет (завершён). */
export async function dbTouchSession(tokenHash: string, expiresAt: string): Promise<boolean> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql`UPDATE mk_sessions SET last_active_at = now(), expires_at = ${expiresAt} WHERE token_hash = ${tokenHash} RETURNING id`;
    return rows.length > 0;
  }
  const { data, error } = await (await cloud()).from("mk_sessions").update({ last_active_at: new Date().toISOString(), expires_at: expiresAt }).eq("token_hash", tokenHash).select("id");
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

export async function dbDeleteSession(tokenHash: string) {
  if (usesLocalDb()) { const sql = await local(); await sql`DELETE FROM mk_sessions WHERE token_hash = ${tokenHash}`; return; }
  const { error } = await (await cloud()).from("mk_sessions").delete().eq("token_hash", tokenHash);
  if (error) throw new Error(error.message);
}

export async function dbDeleteOtherSessions(phone: string, keepHash: string): Promise<number> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql`DELETE FROM mk_sessions WHERE phone = ${phone} AND token_hash <> ${keepHash} RETURNING id`;
    return rows.length;
  }
  const { count, error } = await (await cloud()).from("mk_sessions").delete({ count: "exact" }).eq("phone", phone).neq("token_hash", keepHash);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

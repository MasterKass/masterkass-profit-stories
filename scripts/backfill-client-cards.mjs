import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

// Разовый перенос на Selectel: клиенты из уже принятых заявок с сайта попадают в базу клиентов.
// Повторный запуск безопасен: один телефон — один клиент, внесённые данные не перезаписываются.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const line = readFileSync(envPath, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
const url = process.env.DATABASE_URL || line?.slice("DATABASE_URL=".length).trim().replace(/^(['"])(.*)\1$/, "$2");
if (!url) throw new Error("DATABASE_URL должен быть настроен на Selectel.");

const phoneKey = (phone) => {
  let d = String(phone ?? "").replace(/\D/g, "");
  if (d.length === 10) d = "7" + d;
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  return /^7\d{10}$/.test(d) ? d : null;
};

const sql = postgres(url, { max: 1 });
try {
  const [t] = await sql`SELECT to_regclass('public.mk_client_cards') AS cards, to_regclass('public.mk_tasks') AS tasks`;
  if (!t?.cards || !t?.tasks) throw new Error("Таблицы ещё не созданы: обновите сайт, откройте кабинет мастера и запустите команду снова.");
  let created = 0, updated = 0;
  await sql.begin(async (tx) => {
    // Заявки с сайта приходят без автора-сотрудника; задачи, которые мастер завёл сам, не переносятся.
    const rows = await tx`SELECT phone, name, email, created_at FROM mk_tasks WHERE phone IS NOT NULL AND created_by_phone IS NULL ORDER BY id`;
    const clients = new Map();
    for (const r of rows) {
      const phone = phoneKey(r.phone);
      if (!phone) continue;
      const c = clients.get(phone) ?? { name: "", email: null, at: r.created_at };
      c.name ||= (r.name ?? "").trim();
      c.email ||= (r.email ?? "").trim() || null;
      clients.set(phone, c);
    }
    for (const [phone, c] of clients) {
      await tx`SELECT pg_advisory_xact_lock(hashtext(${`mk_client_card:${phone}`}))`;
      const [old] = await tx`SELECT id, contact_name, email FROM mk_client_cards WHERE phone = ${phone} ORDER BY id LIMIT 1`;
      if (!old) {
        await tx`INSERT INTO mk_client_cards (company_name, contact_name, phone, email, source, created_at) VALUES ('', ${c.name}, ${phone}, ${c.email}, 'site', ${c.at})`;
        created++;
      } else if ((!old.contact_name && c.name) || (!old.email && c.email)) {
        await tx`UPDATE mk_client_cards SET contact_name = ${old.contact_name || c.name}, email = ${old.email || c.email}, updated_at = now() WHERE id = ${old.id}`;
        updated++;
      }
    }
  });
  console.log(`Готово. Добавлено клиентов: ${created}, дополнено карточек: ${updated}.`);
} finally { await sql.end(); }

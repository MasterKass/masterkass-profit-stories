import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Same bounded, idempotent data change as in the draft; no historical author rewriting.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const line = existsSync(envPath) ? readFileSync(envPath, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL=")) : undefined;
const url = process.env.DATABASE_URL || line?.slice("DATABASE_URL=".length).trim().replace(/^(['"])(.*)\1$/, "$2");
if (!url) {
  console.log("Рабочий номер Дениса: база Selectel здесь не настроена, перенос пропущен.");
} else {
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
  try {
    const change = readFileSync(new URL("./denis-work-phone.sql", import.meta.url), "utf8");
    const rows = await sql.begin((tx) => tx.unsafe(change));
    console.log(`Рабочий номер Дениса: обновлено назначений — ${rows.length}.`);
  } finally {
    await sql.end();
  }
}

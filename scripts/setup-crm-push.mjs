import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

// Run only on Selectel: private keys never leave this server or appear in output.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));
let text = readFileSync(envPath, "utf8");
const values = Object.fromEntries(text.split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
  const index = line.indexOf("=");
  return [line.slice(0, index), line.slice(index + 1).trim().replace(/^(['"])(.*)\1$/, "$2")];
}));
if (!values.DATABASE_URL || !values.CRON_SECRET) throw new Error("DATABASE_URL и CRON_SECRET должны быть настроены на Selectel.");
if (!!values.VAPID_PUBLIC_KEY !== !!values.VAPID_PRIVATE_KEY) throw new Error("Неполная пара ключей push. Не меняйте действующий ключ отдельно.");
if (!values.VAPID_PUBLIC_KEY) {
  const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = pair.privateKey.export({ format: "jwk" });
  if (!jwk.x || !jwk.y || !jwk.d) throw new Error("Не удалось создать ключи push.");
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]).toString("base64url");
  text += `\nVAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${jwk.d}\n`;
}
if (!values.VAPID_SUBJECT) text += "\nVAPID_SUBJECT=https://xn--80aaouh0afeae.xn--p1ai\n";
writeFileSync(envPath, text, { mode: 0o600 });
chmodSync(envPath, 0o600);
const sql = postgres(values.DATABASE_URL, { max: 1 });
try {
  // The same additive structure as the recorded migration; repeat execution is safe.
  let ddl = readFileSync(new URL("../drizzle/migrations/0009_crm_push_notifications.sql", import.meta.url), "utf8");
  ddl = ddl.replace(/CREATE TABLE /g, "CREATE TABLE IF NOT EXISTS ").replace(/CREATE INDEX /g, "CREATE INDEX IF NOT EXISTS ");
  ddl = ddl.replace(/GRANT ALL ON public\.(\w+) TO service_role;/g, (_, table) => `DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN GRANT ALL ON public.${table} TO service_role; END IF; END $$;`);
  await sql.begin((tx) => tx.unsafe(ddl));
} finally { await sql.end(); }
console.log("Push подготовлены. Перезапустите masterkass и подключите проверку сроков по инструкции.");
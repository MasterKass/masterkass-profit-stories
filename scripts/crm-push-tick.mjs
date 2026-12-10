import { readFileSync } from "node:fs";

const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
const secret = text.match(/^CRON_SECRET=(.*)$/m)?.[1]?.trim().replace(/^(['"])(.*)\1$/, "$2");
if (!secret) throw new Error("CRON_SECRET не настроен.");
try {
  const response = await fetch("https://xn--80aaouh0afeae.xn--p1ai/api/public/cron/crm-push", {
    method: "POST", headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(55_000),
  });
  if (!response.ok) { console.error("CRM push: проверка не выполнена", response.status); process.exitCode = 1; }
} catch { console.error("CRM push: сервер не ответил"); process.exitCode = 1; }
/** Серверная часть входа по SMS: отправка кода через SMS.ru и подписанный токен без базы данных. */
const enc = new TextEncoder();

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const CODE_TTL_MS = 5 * 60 * 1000;

export async function signCode(secret: string, phone: string, code: string, exp: number) {
  return `${exp}.${await hmac(secret, `${phone}|${code}|${exp}`)}`;
}

export async function checkCode(secret: string, phone: string, code: string, token: string, now = Date.now()) {
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp < now) return "expired" as const;
  const expected = await hmac(secret, `${phone}|${code}|${exp}`);
  return expected === sig ? ("ok" as const) : ("wrong" as const);
}

export function randomCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 10000;
  return n.toString().padStart(4, "0");
}

export async function sendSms(apiId: string, phone: string, text: string): Promise<boolean> {
  const url = new URL("https://sms.ru/sms/send");
  url.searchParams.set("api_id", apiId);
  url.searchParams.set("to", phone.replace(/\D/g, ""));
  url.searchParams.set("msg", text);
  url.searchParams.set("json", "1");
  const r = await fetch(url, { method: "GET" });
  if (!r.ok) return false;
  const j = (await r.json()) as { status?: string; sms?: Record<string, { status?: string; status_text?: string }> };
  const s = j.sms ? Object.values(j.sms)[0] : undefined;
  if (j.status !== "OK" || s?.status !== "OK") {
    console.error("SMS.ru отказ:", s?.status_text ?? j.status);
    return false;
  }
  return true;
}

/** Проверочный звонок SMS.ru: номер звонящего оканчивается на 4 цифры кода. Возвращает код или null. */
export async function requestCall(apiId: string, phone: string, ip = "-1"): Promise<string | null> {
  const url = new URL("https://sms.ru/code/call");
  url.searchParams.set("api_id", apiId);
  url.searchParams.set("phone", phone.replace(/\D/g, ""));
  url.searchParams.set("ip", ip);
  const r = await fetch(url, { method: "POST" });
  if (!r.ok) return null;
  const j = (await r.json()) as { status?: string; code?: string | number; status_text?: string };
  const code = j.code == null ? "" : String(j.code).padStart(4, "0");
  if (j.status !== "OK" || !/^\d{4}$/.test(code)) {
    console.error("SMS.ru звонок отказ:", j.status_text ?? j.status);
    return null;
  }
  return code;
}

/** Вход звонком пользователя (SMS.ru callcheck): пользователь сам звонит на выданный номер, вызов сбрасывается бесплатно. */
export async function addCallCheck(apiId: string, phone: string, ip = "-1"): Promise<{ checkId: string; callPhone: string; callPhonePretty: string } | null> {
  const url = new URL("https://sms.ru/callcheck/add");
  url.searchParams.set("api_id", apiId);
  url.searchParams.set("phone", phone.replace(/\D/g, ""));
  url.searchParams.set("ip", ip);
  url.searchParams.set("json", "1");
  const r = await fetch(url, { method: "GET" });
  if (!r.ok) return null;
  const j = (await r.json()) as { status?: string; status_text?: string; check_id?: string; call_phone?: string; call_phone_pretty?: string };
  if (j.status !== "OK" || !j.check_id || !j.call_phone) {
    console.error("SMS.ru callcheck отказ:", j.status_text ?? j.status);
    return null;
  }
  return { checkId: String(j.check_id), callPhone: j.call_phone, callPhonePretty: j.call_phone_pretty ?? j.call_phone };
}

/** Статус проверки: "ok" — номер подтверждён (401), "wait" — звонка ещё не было (400), "expired" — время вышло. */
export async function callCheckStatus(apiId: string, checkId: string): Promise<"ok" | "wait" | "expired"> {
  const url = new URL("https://sms.ru/callcheck/status");
  url.searchParams.set("api_id", apiId);
  url.searchParams.set("check_id", checkId);
  url.searchParams.set("json", "1");
  const r = await fetch(url, { method: "GET" });
  if (!r.ok) return "wait";
  const j = (await r.json()) as { status?: string; check_status?: string | number };
  const s = String(j.check_status ?? "");
  if (s === "401") return "ok";
  if (s === "400") return "wait";
  return "expired";
}

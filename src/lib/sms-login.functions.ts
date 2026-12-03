import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DEMO_CODE, normalizePhone, previewOwnerPhone } from "./login";
import { getLoginRole } from "./employees.server";
import { getRequestIP } from "@tanstack/react-start/server";
import { demoAllowed, loginSecret, startSession } from "./session.server";
import { CODE_TTL_MS, addCallCheck, callCheckStatus, checkCode, randomCode, sendSms, signCode } from "./sms-login.server";

const isDemo = (phone: string) => /^\+7900000000\d$/.test(phone);
/** На боевом сайте демо-номера считаются неподключёнными. */
const blocked = (phone: string | null) => !!phone && isDemo(phone) && !demoAllowed();

/** Ключ подписи кода: LOGIN_CODE_SECRET, а если его нет на сервере — выводится из SMS_RU_API_ID. */
const codeSecret = loginSecret;

export const requestLoginCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), via: z.enum(["call", "sms"]).default("call") }).parse(d))
  .handler(async ({ data }) => {
    const phone = normalizePhone(data.phone);
    if (!phone) return { ok: false as const, error: "Неверный номер" };
    if (blocked(phone) || !await getLoginRole(phone)) return { ok: false as const, error: "Этот номер пока не подключён к сервису" };
    const exp = Date.now() + CODE_TTL_MS;
    const secret = codeSecret();
    if (!secret) return { ok: false as const, error: "SMS-сервис ещё не подключён" };
    if (isDemo(phone)) return { ok: true as const, token: await signCode(secret, phone, DEMO_CODE, exp), demo: true };
    const apiId = process.env["SMS_RU_API_ID"];
    if (!apiId) return { ok: false as const, error: "SMS-сервис ещё не подключён" };
    if (data.via === "call") {
      const c = await addCallCheck(apiId, phone, getRequestIP({ xForwardedFor: true }) || "-1");
      if (!c) return { ok: false as const, error: "Не удалось подготовить звонок. Попробуйте получить код в SMS" };
      return { ok: true as const, token: await signCode(secret, phone, `call:${c.checkId}`, exp), demo: false, checkId: c.checkId, callPhone: c.callPhone, callPhonePretty: c.callPhonePretty };
    }
    const code = randomCode();
    const sent = await sendSms(apiId, phone, `Код входа в Мастер Касс: ${code}`);
    if (!sent) return { ok: false as const, error: "Не удалось отправить SMS. Попробуйте позже" };
    return { ok: true as const, token: await signCode(secret, phone, code, exp), demo: false };
  });

export const verifyLoginCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), code: z.string().regex(/^\d{4}$/), token: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const phone = normalizePhone(data.phone);
    const role = phone && !blocked(phone) ? await getLoginRole(phone) : null;
    if (!phone || !role) return { ok: false as const, error: "Этот номер пока не подключён к сервису" };
    const secret = codeSecret();
    if (!secret) return { ok: false as const, error: "SMS-сервис ещё не подключён" };
    const r = await checkCode(secret, phone, data.code, data.token);
    if (r === "expired") return { ok: false as const, error: "Код устарел. Запросите новый" };
    if (r === "wrong") return { ok: false as const, error: isDemo(phone) ? `Код не подошёл. Для демо-входа код: ${DEMO_CODE}` : "Код не подошёл. Проверьте цифры из SMS" };
    // Предпросмотр Lovable: демо-кнопка «Хозяин» входит под настоящим номером владельца (на боевом сайте демо заблокирован выше).
    const sessionPhone = previewOwnerPhone(phone);
    const session = await startSession(sessionPhone, role);
    return { ok: true as const, role, phone: sessionPhone, previewSession: demoAllowed() ? session : undefined };
  });

/** Проверка звонка пользователя: браузер спрашивает раз в несколько секунд, пока SMS.ru не подтвердит номер. */
export const checkLoginCall = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), checkId: z.string().max(60), token: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const phone = normalizePhone(data.phone);
    const role = phone && !blocked(phone) ? await getLoginRole(phone) : null;
    if (!phone || !role) return { ok: false as const, wait: false, error: "Этот номер пока не подключён к сервису" };
    const secret = codeSecret();
    const apiId = process.env["SMS_RU_API_ID"];
    if (!secret || !apiId) return { ok: false as const, wait: false, error: "SMS-сервис ещё не подключён" };
    if ((await checkCode(secret, phone, `call:${data.checkId}`, data.token)) !== "ok") return { ok: false as const, wait: false, error: "Время вышло. Запросите вход заново" };
    const s = await callCheckStatus(apiId, data.checkId);
    if (s === "ok") { const session = await startSession(phone, role); return { ok: true as const, role, phone, previewSession: demoAllowed() ? session : undefined }; }
    if (s === "wait") return { ok: false as const, wait: true, error: "" };
    return { ok: false as const, wait: false, error: "Время вышло. Запросите вход заново" };
  });

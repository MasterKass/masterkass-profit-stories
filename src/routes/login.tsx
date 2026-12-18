import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import { BackHome } from "@/components/back-home";
import {
  CODE_LENGTH,
  DEMO_ACCOUNTS,
  DEMO_CODE,
  PREVIEW_OWNERS,
  RESEND_SECONDS,
  ROLE_ACCESS,
  ROLE_LABELS,
  formatPhone,
  normalizePhone,
  type Role,
} from "@/lib/login";
import { useServerFn } from "@tanstack/react-start";
import { checkLoginCall, requestLoginCode, verifyLoginCode } from "@/lib/sms-login.functions";
import { getMySession, logoutOtherDevices, logoutSession } from "@/lib/session.functions";
import { isPreviewHost } from "@/lib/preview-host";
import { clearPreviewSession, savePreviewSession } from "@/lib/preview-session";

/** Все кабинеты, которые «Хозяин» может открыть после входа. */
const OWNER_CABINETS = [
  { to: "/owner", label: "Пространство «Хозяин»" },
  { to: "/cabinet", label: "Кабинет директора" },
  { to: "/engineer", label: "Кабинет мастера" },
  { to: "/administrator", label: "Кабинет администратора" },
  { to: "/accountant", label: "Кабинет бухгалтера" },
  { to: "/cashier", label: "Кабинет кассира" },
  { to: "/partner", label: "Кабинет партнёра" },
] as const;

export const Route = createFileRoute("/login")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Вход в кабинет · Мастер Касс" },
      { name: "description", content: "Вход в личный кабинет Мастер Касс по номеру телефона и бесплатному звонку, без паролей." },
      { property: "og:title", content: "Вход в кабинет · Мастер Касс" },
      { property: "og:description", content: "Вход по номеру телефона и бесплатному звонку. Доступ по ролям: директор, администратор, бухгалтер, кассир." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

/** Ожидающий звонок хранится в localStorage: Xiaomi и другие Android выгружают и перезапускают вкладку, пока человек звонит, и sessionStorage при этом стирается. */
type Pending = { phone: string; token: string; via?: "call" | "sms"; call: { checkId: string; phone: string; pretty: string } | null; until: number };
const PENDING_KEY = "mk_login_call";
const PENDING_MS = 5 * 60 * 1000;
const PHONE_KEY = "mk_login_phone";
const isDemoPhone = (n: string) => /^\+7900000000\d$/.test(n);
function savePending(p: Pending | null) {
  try {
    if (p) localStorage.setItem(PENDING_KEY, JSON.stringify(p)); else localStorage.removeItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch { /* приватный режим */ }
}
function loadPending(): Pending | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY) ?? sessionStorage.getItem(PENDING_KEY);
    const p = JSON.parse(raw ?? "null") as Pending | null;
    if (p && p.until > Date.now() && p.token && (p.call?.checkId || p.via === "sms")) return p;
  } catch { /* повреждённая запись */ }
  savePending(null);
  return null;
}

function LoginPage() {
  const [step, setStep] = useState<"phone" | "code" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [codeError, setCodeError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [via, setVia] = useState<"call" | "sms">("call");
  const requestFn = useServerFn(requestLoginCode);
  const verifyFn = useServerFn(verifyLoginCode);
  const checkCallFn = useServerFn(checkLoginCall);
  const [call, setCall] = useState<{ checkId: string; phone: string; pretty: string } | null>(null);
  const sessionFn = useServerFn(getMySession);
  const logoutFn = useServerFn(logoutSession);
  const othersFn = useServerFn(logoutOtherDevices);
  const [othersNote, setOthersNote] = useState("");
  /** Вкладку перезапустили во время звонка — проверяем сразу, без паузы. */
  const resumed = useRef(false);
  const [checking, setChecking] = useState(false);
  /** Демо-вход виден только в предпросмотре Lovable, на мастеркасс.рф — только настоящий вход. */
  const [showDemo, setShowDemo] = useState(false);
  useEffect(() => { setShowDemo(isPreviewHost(window.location.host)); }, []);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  useEffect(() => {
    if (step === "code") cells.current[0]?.focus();
  }, [step]);

  const sendCode = async (raw = phone, how: "call" | "sms" = "call") => {
    const n = normalizePhone(raw);
    if (!n) {
      setPhoneError("Нужен номер из 10 цифр: например, +7 904 123-45-67");
      return;
    }
    setPhoneError("");
    setBusy(true);
    try {
      const r = await requestFn({ data: { phone: n, via: how } });
      if (!r.ok) { setPhoneError(r.error); setCodeError(r.error); return; }
      setToken(r.token);
      const c = "checkId" in r && r.checkId ? { checkId: r.checkId, phone: r.callPhone, pretty: r.callPhonePretty } : null;
      setCall(c);
      // SMS-код тоже переживает выгрузку вкладки, пока человек открывает сообщения.
      savePending(c || how === "sms" ? { phone: n, token: r.token, via: c ? "call" : "sms", call: c, until: Date.now() + PENDING_MS } : null);
      if (!isDemoPhone(n)) { try { localStorage.setItem(PHONE_KEY, n); } catch { /* приватный режим */ } }
    } catch {
      setPhoneError("Не удалось отправить код. Попробуйте позже");
      return;
    } finally { setBusy(false); }
    setPhone(formatPhone(n));
    setDigits(Array(CODE_LENGTH).fill(""));
    setCodeError("");
    setSeconds(RESEND_SECONDS);
    setVia(how);
    setStep("code");
  };

  const enter = (to: Role, who?: string) => {
    savePending(null);
    if (who) setPhone(formatPhone(who));
    if (to === "owner") { setRole("owner"); setStep("done"); return; }
    navigate({ to: to === "cashier" ? "/cashier" : to === "partner" ? "/partner" : to === "accountant" ? "/accountant" : to === "administrator" ? "/administrator" : to === "engineer" ? "/engineer" : "/cabinet" });
  };

  // Постоянная сессия: если устройство уже входило, звонок не нужен — сразу в кабинет.
  useEffect(() => {
    // Если телефон перезагрузил вкладку во время звонка, продолжаем ждать подтверждения того же звонка.
    const resume = () => {
      const p = loadPending();
      if (!p) {
        // Номер запоминается на устройстве, чтобы после сбоя не вводить его заново.
        try { const last = localStorage.getItem(PHONE_KEY); if (last) setPhone((cur) => cur || formatPhone(last)); } catch { /* приватный режим */ }
        return;
      }
      resumed.current = Boolean(p.call);
      setPhone(formatPhone(p.phone)); setToken(p.token); setCall(p.call); setVia(p.call ? "call" : "sms"); setStep("code");
    };
    sessionFn().then((s) => {
      if (s) { if ("previewSession" in s) savePreviewSession(s.previewSession); setPhone(formatPhone(s.phone)); enter(s.role, s.phone); } else resume();
    }).catch(resume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logout = async () => {
    await logoutFn().catch(() => null);
    clearPreviewSession();
    savePending(null);
    setToken(""); setCall(null); setDigits(Array(CODE_LENGTH).fill(""));
    setStep("phone"); setRole(null); setPhone(""); setOthersNote("");
  };

  useEffect(() => {
    if (step !== "code" || via !== "call" || !call) return;
    let stop = false;
    let round = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (ms: number) => { clearTimeout(timer); timer = setTimeout(tick, ms); };
    // Смартфон замораживает вкладку на время звонка: запрос, начатый перед звонком, может «повиснуть».
    // Поэтому каждый запрос ограничен по времени, а при возврате в браузер старый запрос забывается и проверка идёт заново.
    async function tick() {
      if (stop) return;
      const mine = ++round;
      const limit = new Promise<null>((res) => setTimeout(() => res(null), 6000));
      const r = await Promise.race([
        checkCallFn({ data: { phone: normalizePhone(phone) ?? "", checkId: call!.checkId, token } }).catch(() => null),
        limit,
      ]);
      if (stop || mine !== round) return;
      setChecking(false);
      if (r?.ok) { stop = true; savePreviewSession(r.previewSession); enter(r.role, r.phone); return; }
      if (r && !r.wait) { savePending(null); setCodeError(r.error); return; }
      schedule(document.visibilityState === "visible" ? 2000 : 3000);
    }
    const wake = () => { if (document.visibilityState === "visible") { round++; setChecking(true); schedule(0); } };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("online", wake);
    window.addEventListener("storage", wake);
    // После перезапуска вкладки (Xiaomi) или возврата из звонилки звонок мог уже пройти — спрашиваем сразу.
    if (resumed.current) setChecking(true);
    schedule(resumed.current ? 0 : 3000);
    resumed.current = false;
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("storage", wake);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, via, call, token]);

  const check = async (code: string) => {
    const n = normalizePhone(phone);
    if (!n) return;
    const r = await verifyFn({ data: { phone: n, code, token } }).catch(() => ({ ok: false as const, error: "Нет связи с сервером" }));
    if (r.ok) {
      savePreviewSession(r.previewSession);
      enter(r.role, r.phone);
    } else {
      setCodeError(r.error);
    }
  };

  const setDigit = (i: number, value: string) => {
    const v = value.replace(/\D/g, "");
    const next = [...digits];
    if (v.length > 1) {
      v.slice(0, CODE_LENGTH).split("").forEach((c, k) => { if (i + k < CODE_LENGTH) next[i + k] = c; });
    } else {
      next[i] = v;
    }
    setDigits(next);
    setCodeError("");
    const filled = next.findIndex((c) => !c);
    if (filled === -1) check(next.join(""));
    else if (v) cells.current[Math.min(filled, CODE_LENGTH - 1)]?.focus();
  };

  return (
    <div className="mk-page min-h-screen">
      <BackHome />
      <main className="mk-login-wrap">
        <section className="mk-login-card" aria-labelledby="login-title">
          <span className="mk-login-kicker"><ShieldCheck aria-hidden="true" />Личный кабинет</span>

          {step === "phone" && (
            <>
              <h1 id="login-title" className="mk-login-title">Вход по номеру телефона</h1>
              <p className="mk-login-note">Вы позвоните на бесплатный номер, звонок сбросится сам — и кабинет откроется. Пароли не нужны: доступ привязан к вашему номеру.</p>
              <form className="mk-login-form" onSubmit={(e) => { e.preventDefault(); sendCode(); }} noValidate>
                <label className="mk-login-field">
                  <span>Телефон</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+7 904 123-45-67"
                    value={phone}
                    onChange={(e) => { setPhone(formatPhone(e.target.value)); setPhoneError(""); }}
                    aria-invalid={phoneError ? true : undefined}
                  />
                  {phoneError && <em role="alert">{phoneError}</em>}
                </label>
                <button type="submit" className="mk-login-btn" disabled={busy}>{busy ? "Готовим номер…" : "Войти по звонку"}<ArrowUpRight aria-hidden="true" /></button>
              </form>
            </>
          )}

          {step === "code" && via === "call" && call && (
            <>
              <h1 id="login-title" className="mk-login-title">Позвоните на этот номер</h1>
              <p className="mk-login-note">Позвоните с номера {phone}. Звонок бесплатный. Как только робот скажет «Вы авторизованы», сбросьте звонок и вернитесь в браузер — кабинет откроется сам. Если телефон закрыл страницу, просто откройте мастеркасс.рф/login снова: вход продолжится.</p>
              <a href={`tel:${call.phone}`} className="mk-login-btn" style={{ marginTop: "1rem" }}>{call.pretty}<ArrowUpRight aria-hidden="true" /></a>
              {codeError ? <p className="mk-login-error" role="alert">{codeError}</p> : <p className="mk-login-note" role="status">{checking ? "Проверяем звонок…" : "Ждём ваш звонок…"}</p>}
              <div className="mk-login-links">
                <button type="button" onClick={() => sendCode(phone, "sms")}>Получить код в SMS</button>
                <button type="button" onClick={() => { savePending(null); setStep("phone"); }}>Изменить номер</button>
              </div>
            </>
          )}

          {step === "code" && !(via === "call" && call) && (
            <>
              <h1 id="login-title" className="mk-login-title">{via === "call" ? "Введите код" : "Введите код из SMS"}</h1>
              <p className="mk-login-note">{via === "call" ? `Демо-вход для ${phone}.` : `Отправили SMS на ${phone}.`}</p>
              <div className="mk-login-code" role="group" aria-label="Код входа">
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { cells.current[i] = el; }}
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    aria-label={`Цифра ${i + 1}`}
                    value={d}
                    aria-invalid={codeError ? true : undefined}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) cells.current[i - 1]?.focus(); }}
                  />
                ))}
              </div>
              {codeError && <p className="mk-login-error" role="alert">{codeError}</p>}
              <div className="mk-login-links">
                {seconds > 0 ? (
                  <span>Повторить через {seconds} с</span>
                ) : (
                  <>
                    <button type="button" onClick={() => sendCode()}>Позвонить ещё раз</button>
                    <button type="button" onClick={() => sendCode(phone, "sms")}>Получить код в SMS</button>
                  </>
                )}
                <button type="button" onClick={() => { savePending(null); setStep("phone"); }}>Изменить номер</button>
              </div>
            </>
          )}

          {step === "done" && role && (
            <div role="status">
              <span className="mk-login-ok" aria-hidden="true"><Check /></span>
              <h1 id="login-title" className="mk-login-title">Вход выполнен</h1>
              {phone && <p className="mk-login-who">Номер: <b>{phone}</b></p>}
              {role === "owner" ? (
                <p className="mk-login-note">Роль: <b>{ROLE_LABELS[role]}</b>. Выберите кабинет — он откроется так, как его видит сотрудник или клиент.</p>
              ) : (
                <>
                  <p className="mk-login-note">Роль: <b>{ROLE_LABELS[role]}</b>. Кабинет сейчас в разработке, в нём будет:</p>
                  <ul className="mk-login-access">
                    {ROLE_ACCESS[role].map((a) => <li key={a}>{a}</li>)}
                  </ul>
                </>
              )}
              {role === "director" && <Link to="/cabinet" className="mk-login-btn" style={{ marginTop: "1.5rem" }}>Открыть кабинет директора</Link>}
              {role === "cashier" && <Link to="/cashier" className="mk-login-btn" style={{ marginTop: "1.5rem" }}>Открыть кабинет кассира</Link>}
              {role === "owner" && (
                <nav className="mk-login-cabinets" aria-label="Кабинеты">
                  {OWNER_CABINETS.map((c, i) => (
                    <Link key={c.to} to={c.to} className={i === 0 ? "mk-login-btn" : "mk-login-btn mk-login-btn-ghost"}>{c.label}<ArrowUpRight aria-hidden="true" /></Link>
                  ))}
                </nav>
              )}
              <button type="button" className="mk-login-btn mk-login-btn-ghost" onClick={async () => { const r = await othersFn().catch(() => null); setOthersNote(!r ? "Нет связи с сервером" : r.closed === null ? "Не удалось завершить другие сеансы, попробуйте позже" : r.closed ? `Завершено сеансов: ${r.closed}` : "Других активных устройств нет"); }}>Выйти на других устройствах</button>
              {othersNote && <p className="mk-login-note" role="status">{othersNote}</p>}
              <button type="button" className="mk-login-btn mk-login-btn-ghost" onClick={logout}>Выйти</button>
            </div>
          )}
        </section>

        {step !== "done" && showDemo && (
          <aside className="mk-login-demo" aria-label="Демонстрационный вход">
            <p className="mk-login-demo-title">Демонстрационный режим</p>
            <p className="mk-login-demo-note">Для демо-номеров звонка не будет. Выберите роль, код: {DEMO_CODE}.</p>
            <div className="mk-login-demo-grid">
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.phone} type="button" onClick={() => sendCode(a.phone)}>
                  <b>{ROLE_LABELS[a.role]}</b>
                  <span>{formatPhone(a.phone)}</span>
                </button>
              ))}
              {PREVIEW_OWNERS.map((o) => (
                <button key={o.demo} type="button" className="mk-login-demo-owner" onClick={() => sendCode(o.demo)}>
                  <b>{o.name} · Хозяин</b>
                  <span>{formatPhone(o.phone)}</span>
                </button>
              ))}
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}

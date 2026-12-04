import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, MapPin, Plus, RefreshCw, Store, X } from "lucide-react";
import { addPoint, checkPoint, myPoints } from "@/lib/points.functions";
import { clientSms, EVOTOR_LK_URL, MARKET_APP_URL, newPointSchema, type LinkState } from "@/lib/points";

type Pt = { id: string; clientPhone: string; name: string; address: string | null; state: LinkState; devices: { name: string | null; model: string | null; serial: string | null }[] };
const fmt = (p: string) => p.length === 11 ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p;

export function ConnectPoint() {
  const add = useServerFn(addPoint);
  const check = useServerFn(checkPoint);
  const list = useServerFn(myPoints);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ phone: "", ownerName: "", name: "", address: "", serial: "", evotorAccount: "new" as "new" | "exists" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [state, setState] = useState<LinkState | null>(null);
  const [copied, setCopied] = useState(false);
  const [points, setPoints] = useState<Pt[]>([]);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [rowMsg, setRowMsg] = useState<Record<string, string>>({});
  const recheck = async (p: Pt) => {
    setRowBusy(p.id);
    try {
      const r = await check({ data: { phone: p.clientPhone } });
      if (!r.ok) setRowMsg((m) => ({ ...m, [p.id]: r.error }));
      else if (r.state === "connected") { setRowMsg((m) => ({ ...m, [p.id]: "" })); void reload(); }
      else setRowMsg((m) => ({ ...m, [p.id]: "Эвотор ещё не сообщил об установке на этот номер" }));
    } catch { setRowMsg((m) => ({ ...m, [p.id]: "Нет связи с сервером" })); }
    finally { setRowBusy(null); }
  };

  const reload = () => list().then((r) => { if (r.ok) setPoints(r.points); }).catch(() => {});
  useEffect(() => { void reload(); }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const reset = () => { setOpen(false); setStep(1); setSaved(null); setState(null); setErr(""); setF({ phone: "", ownerName: "", name: "", address: "", serial: "", evotorAccount: "new" }); };

  const next1 = () => {
    const r = newPointSchema.safeParse(f);
    if (!r.success) { setErr(r.error.issues[0]?.message ?? "Проверьте поля"); return; }
    setErr(""); setStep(2);
  };
  const save = async () => {
    setBusy(true); setErr("");
    try {
      const r = await add({ data: f });
      if (!r.ok) { setErr(r.error); return; }
      setSaved(r.phone); setStep(3); void reload();
    } catch { setErr("Нет связи с сервером. Проверьте интернет и нажмите ещё раз."); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    if (!saved) return;
    setBusy(true);
    try { const r = await check({ data: { phone: saved } }); if (r.ok) { setState(r.state); if (r.state === "connected") void reload(); } else setErr(r.error); }
    catch { setErr("Нет связи с сервером."); }
    finally { setBusy(false); }
  };
  const share = async () => {
    const text = clientSms(f.name);
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* мастер закрыл окно отправки */ }
  };

  return (
    <section className="mk-card mk-acc-block mk-cp" aria-label="Подключение новой точки">
      {!open ? (
        <>
          <button type="button" className="mk-onb-btn mk-cp-open" onClick={() => setOpen(true)}><Plus size={18} aria-hidden="true" />Подключить точку / кассу</button>
          {points.length > 0 && (
            <ul className="mk-cp-list">
              {points.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <span className="mk-eng-dot" data-tone={p.state === "connected" ? "ok" : "warn"} aria-hidden="true" />
                  <span className="mk-acc-name">{p.name}<small>{fmt(p.clientPhone)}{p.address ? ` · ${p.address}` : ""} · {p.state === "connected" ? "касса подключена" : "ждём установку приложения"}</small>
                    {p.devices.map((d, i) => <small key={i}>{[d.model ? `Эвотор ${d.model}`.replace(/^Эвотор Эвотор/, "Эвотор") : "Касса", d.serial ? `№ ${d.serial}` : "", d.name ?? ""].filter(Boolean).join(" · ")}</small>)}
                    {p.state === "connected" && p.devices.length === 0 && <small>Эвотор ещё не прислал список касс этого клиента</small>}
                    {rowMsg[p.id] && <small role="status">{rowMsg[p.id]}</small>}
                  </span>
                  {p.state !== "connected" && (
                    <button type="button" className="mk-cp-back" disabled={rowBusy === p.id} onClick={() => void recheck(p)}>
                      <RefreshCw size={14} aria-hidden="true" className={rowBusy === p.id ? "animate-spin" : ""} />{rowBusy === p.id ? "Проверяю…" : "Проверить"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <div className="mk-cp-wiz">
          <div className="mk-cp-top">
            <p className="mk-cab-kicker"><Store size={14} aria-hidden="true" />Новая точка · шаг {step} из 3</p>
            <button type="button" className="mk-cp-x" onClick={reset} aria-label="Закрыть"><X size={18} /></button>
          </div>
          <ol className="mk-cp-steps" aria-hidden="true">{[1, 2, 3].map((n) => <li key={n} data-on={n <= step} />)}</ol>

          {step === 1 && (
            <div className="mk-cp-body">
              <label className="mk-cp-f"><span>Телефон владельца *</span><input inputMode="tel" autoComplete="off" value={f.phone} onChange={set("phone")} placeholder="+7 900 000-00-00" /></label>
              <label className="mk-cp-f"><span>Имя владельца</span><input value={f.ownerName} onChange={set("ownerName")} placeholder="Иван Петров" /></label>
              <label className="mk-cp-f"><span>Название точки *</span><input value={f.name} onChange={set("name")} placeholder="Кофейня «Утро» №2" /></label>
              <label className="mk-cp-f"><span>Адрес</span><input value={f.address} onChange={set("address")} placeholder="Ростов-на-Дону, ул. Садовая, 10" /></label>
              <label className="mk-cp-f"><span>Заводской номер кассы</span><input value={f.serial} onChange={set("serial")} placeholder="Если касса уже в руках" /></label>
              <button type="button" className="mk-onb-btn" onClick={next1}>Дальше</button>
            </div>
          )}

          {step === 2 && (
            <div className="mk-cp-body">
              <p className="mk-cp-q">У клиента уже есть личный кабинет Эвотора?</p>
              <div className="mk-cp-choice">
                <button type="button" data-on={f.evotorAccount === "new"} onClick={() => setF({ ...f, evotorAccount: "new" })}>Нет, регистрируем сейчас</button>
                <button type="button" data-on={f.evotorAccount === "exists"} onClick={() => setF({ ...f, evotorAccount: "exists" })}>Да, кабинет есть</button>
              </div>
              {f.evotorAccount === "new" ? (
                <ol className="mk-cp-help">
                  <li>Откройте с клиентом <a href={EVOTOR_LK_URL} target="_blank" rel="noreferrer">lk.evotor.ru</a> → «Регистрация» на его телефоне.</li>
                  <li>Номер — тот же, что выше: <b>{fmt(f.phone.replace(/\D/g, "").replace(/^8/, "7"))}</b>. Именно на него активирована касса.</li>
                  <li>Клиент сам ставит галочку согласия с офертой Эвотора и вводит код из СМС — это его юридическое подтверждение.</li>
                  <li>Если касса у вас в руках, при активации терминала укажите этот же номер — Эвотор пришлёт клиенту доступ сам.</li>
                </ol>
              ) : (
                <p className="mk-cab-muted">Проверьте, что кабинет зарегистрирован именно на этот номер — иначе касса не свяжется с клиентом.</p>
              )}
              <div className="mk-cp-row">
                <button type="button" className="mk-cp-back" onClick={() => setStep(1)}>Назад</button>
                <button type="button" className="mk-onb-btn" disabled={busy} onClick={save}>{busy ? "Сохраняю…" : f.evotorAccount === "new" ? "Кабинет создан — дальше" : "Дальше"}</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mk-cp-body">
              <p className="mk-cp-ok"><Check size={16} aria-hidden="true" />Клиент «{f.name}» сохранён.</p>
              <p className="mk-cp-q">Отправьте клиенту ссылку — в Маркете Эвотора одна кнопка «Установить».</p>
              <button type="button" className="mk-onb-btn" onClick={share}><Copy size={16} aria-hidden="true" />{copied ? "Текст скопирован" : "Отправить ссылку клиенту"}</button>
              <a className="mk-cp-link" href={MARKET_APP_URL} target="_blank" rel="noreferrer">Открыть «Мастер Касс» в Маркете</a>
              <button type="button" className="mk-cp-back" disabled={busy} onClick={verify}><RefreshCw size={15} aria-hidden="true" />{busy ? "Проверяю…" : "Проверить подключение"}</button>
              {state === "connected" && <p className="mk-cp-ok"><Check size={16} aria-hidden="true" />Касса подключена, данные поступают. Период 30 дней начался.</p>}
              {state === "waiting" && <p className="mk-cab-muted"><MapPin size={13} aria-hidden="true" /> Эвотор ещё не сообщил об установке. Когда клиент нажмёт «Установить», проверьте ещё раз.</p>}
              <button type="button" className="mk-cp-back" onClick={reset}>Готово</button>
            </div>
          )}
          {err && <p className="mk-cp-err" role="alert">{err}</p>}
        </div>
      )}
    </section>
  );
}

import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Plus, X } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { PersonalDataConsent } from "@/components/personal-data-consent";
import { CLIENT_SERVICES, EVOTOR_MODELS, clientCardSchema } from "@/lib/client-cards";
import { submitClientCard } from "@/lib/client-cards.functions";
import { FormHoneypot } from "@/components/form-honeypot";

export const Route = createFileRoute("/client-register")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Карточка клиента · Мастер Касс" },
      { name: "description", content: "Добавьте компанию, контакт, кассы Эвотор и нужные сервисы в базу Мастер Касс — мастер свяжется и выполнит работы." },
      { property: "og:title", content: "Карточка клиента · Мастер Касс" },
      { property: "og:description", content: "Добавьте свою компанию и кассы Эвотор в базу Мастер Касс." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClientRegister,
});

type Reg = { model: (typeof EVOTOR_MODELS)[number]; serial: string; place: string };
const emptyReg = (): Reg => ({ model: "Эвотор 6", serial: "", place: "" });

function ClientRegister() {
  const submit = useServerFn(submitClientCard);
  const contact = useLocation({ select: (location) => location.state.supportContact });
  const [f, setF] = useState({ companyName: "", inn: "", address: "", contactName: "", phone: "", email: "", note: "" });
  useEffect(() => {
    if (contact && typeof contact.name === "string" && typeof contact.phone === "string") {
      setF((prev) => ({ ...prev, contactName: contact.name.slice(0, 100), phone: contact.phone.slice(0, 24) }));
    }
  }, [contact]);
  const [regs, setRegs] = useState<Reg[]>([emptyReg()]);
  const [services, setServices] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const setReg = (i: number, patch: Partial<Reg>) => setRegs(regs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const toggle = (id: string) => setServices(services.includes(id) ? services.filter((s) => s !== id) : [...services, id]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...f, registers: regs, services, consent };
    const v = clientCardSchema.safeParse(data);
    if (!v.success) { setErr(v.error.issues[0]?.message ?? "Проверьте поля"); return; }
    setBusy(true); setErr("");
    try { const r = await submit({ data: { ...data, company: honeypot } }); if (r.ok) setDone(true); else setErr(r.error); }
    catch { setErr("Нет связи с сервером. Проверьте интернет и нажмите ещё раз."); }
    finally { setBusy(false); }
  };

  const field = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="mk-field"><span className="mk-field-label">{label}</span><input value={f[k]} onChange={set(k)} {...extra} /></label>
  );

  return (
    <main className="mk-page min-h-screen">
      <BackHome />
      <div className="mx-auto max-w-2xl px-5 pb-20 pt-24">
        <h1 className="mb-2 text-3xl font-semibold">Карточка клиента</h1>
        <p className="mb-8 opacity-75">Расскажите о компании и кассах — мастер свяжется с вами и выполнит нужные работы.</p>
        {done ? (
          <div className="mk-card mk-acc-block" role="status">
            <p className="flex items-center gap-2 text-lg font-medium"><Check size={20} aria-hidden="true" />Карточка сохранена</p>
            <p className="mt-2 opacity-75">Мы получили данные и свяжемся с вами по указанному телефону.</p>
          </div>
        ) : (
          <form className="mk-card mk-acc-block mk-support-form grid gap-6" onSubmit={onSubmit} noValidate>
            <FormHoneypot value={honeypot} onChange={setHoneypot} />
            <fieldset className="grid gap-3"><legend className="mk-cab-kicker">Компания</legend>
              {field("companyName", "Название компании или ИП", { placeholder: "ИП Иванова А.В." })}
              {field("inn", "ИНН", { inputMode: "numeric", placeholder: "10 или 12 цифр" })}
              {field("address", "Адрес точки", { placeholder: "Город, улица, дом" })}
            </fieldset>
            <fieldset className="grid gap-3"><legend className="mk-cab-kicker">Контакт</legend>
              {field("contactName", "Имя", { autoComplete: "name" })}
              {field("phone", "Телефон", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "+7 900 000-00-00" })}
              {field("email", "Почта для счетов", { type: "email", autoComplete: "email" })}
            </fieldset>
            <fieldset className="grid gap-3"><legend className="mk-cab-kicker">Кассы Эвотор</legend>
              {regs.map((r, i) => (
                <div key={i} className="grid gap-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Касса {i + 1}</span>
                    {regs.length > 1 && <button type="button" aria-label={`Убрать кассу ${i + 1}`} onClick={() => setRegs(regs.filter((_, j) => j !== i))}><X size={16} aria-hidden="true" /></button>}
                  </div>
                  <label className="mk-field"><span className="mk-field-label">Модель</span>
                    <select value={r.model} onChange={(e) => setReg(i, { model: e.target.value as Reg["model"] })}>
                      {EVOTOR_MODELS.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </label>
                  <label className="mk-field"><span className="mk-field-label">Заводской номер</span><input value={r.serial} onChange={(e) => setReg(i, { serial: e.target.value })} /></label>
                  <label className="mk-field"><span className="mk-field-label">Где стоит</span><input value={r.place} placeholder="Магазин, салон, адрес" onChange={(e) => setReg(i, { place: e.target.value })} /></label>
                </div>
              ))}
              {regs.length < 20 && <button type="button" className="mk-onb-btn justify-self-start" onClick={() => setRegs([...regs, emptyReg()])}><Plus size={16} aria-hidden="true" />Добавить кассу</button>}
            </fieldset>
            <fieldset className="grid gap-2"><legend className="mk-cab-kicker">Подключённые и нужные сервисы</legend>
              {CLIENT_SERVICES.map((s) => (
                <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={services.includes(s.id)} onChange={() => toggle(s.id)} />{s.label}</label>
              ))}
            </fieldset>
            <label className="mk-field"><span className="mk-field-label">Комментарий</span><textarea rows={3} value={f.note} onChange={set("note")} /></label>
            <PersonalDataConsent id="client-card-consent" checked={consent} onChange={setConsent} />
            {err && <p className="mk-field-error" role="alert">{err}</p>}
            <button type="submit" className="mk-onb-btn justify-self-start" disabled={busy}>{busy ? "Сохраняем…" : "Сохранить карточку"}</button>
          </form>
        )}
      </div>
    </main>
  );
}

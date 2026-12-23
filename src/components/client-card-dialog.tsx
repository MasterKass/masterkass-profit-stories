import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { getClientCard, updateClientCard } from "@/lib/client-cards.functions";
import { CLIENT_SERVICES, REGISTER_BRANDS, editClientCardSchema, registerBrandOf, type ClientCard, type ClientCardSection } from "@/lib/client-cards";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";

type Props = { id?: string | undefined; phone?: string | undefined; section: ClientCardSection; onClose: () => void; onSaved?: (() => Promise<void> | void) | undefined };

/** Одна карточка клиента, две области редактирования. Диалог не создаёт клиентов вручную. */
export function ClientCardDialog({ id, phone, section, onClose, onSaved }: Props) {
  const read = useServerFn(getClientCard);
  const query = useQuery({ queryKey: ["client-card", id ?? phone], queryFn: () => read({ data: { ...(id ? { id } : {}), ...(phone ? { phone } : {}) } }), staleTime: 0 });
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent closeLabel="Закрыть карточку" className="mk-client-dialog" onClick={(e) => e.stopPropagation()}>
      <DialogTitle>Карточка клиента</DialogTitle>
      <DialogDescription>Контакт и компания. Подробности доступны только сотрудникам.</DialogDescription>
      {query.isPending ? <p role="status">Загружаем карточку…</p> : query.isError || !query.data?.ok
        ? <div role="alert"><p>{query.data && !query.data.ok ? query.data.error : "Не удалось загрузить карточку."}</p><button type="button" className="mk-onb-btn mt-3" onClick={() => void query.refetch()}>Повторить загрузку</button></div>
        : query.data.card ? <CardEditor key={query.data.card.id} card={query.data.card} initialSection={section} onSaved={onSaved} />
        : <p>Карточка этого клиента ещё не создана. Отправьте клиенту ссылку из раздела «Клиенты»: он самостоятельно оставит обращение и согласие.</p>}
    </DialogContent>
  </Dialog>;
}
function CardEditor({ card, initialSection, onSaved }: { card: ClientCard; initialSection: ClientCardSection; onSaved: Props["onSaved"] }) {
  const [section, setSection] = useState(initialSection);
  const [contact, setContact] = useState({ contactName: card.contactName, email: card.email ?? "", contactAddress: card.contactAddress ?? "", contactNote: card.contactNote ?? "" });
  const [company, setCompany] = useState({ companyName: card.companyName, inn: card.inn ?? "", address: card.address ?? "", note: card.note ?? "", services: card.services, registers: card.registers });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const cache = useQueryClient();
  const save = useServerFn(updateClientCard);
  const mutation = useMutation({ mutationFn: save, onSuccess: async (r) => {
    if (!r.ok) return;
    await Promise.all([cache.invalidateQueries({ queryKey: ["client-cards"] }), cache.invalidateQueries({ queryKey: ["client-card"] }), cache.invalidateQueries({ queryKey: ["tasks"] })]);
    await onSaved?.();
  } });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mutation.isPending) return;
    const parsed = editClientCardSchema.safeParse({ id: card.id, section, ...(section === "contact" ? contact : company) });
    if (!parsed.success) { setMessage({ ok: false, text: parsed.error.issues[0]?.message ?? "Проверьте поля" }); return; }
    setMessage(null);
    try { const r = await mutation.mutateAsync({ data: parsed.data }); setMessage({ ok: r.ok, text: r.ok ? "Изменения сохранены." : r.error }); }
    catch { setMessage({ ok: false, text: "Не удалось сохранить. Ваши изменения остались в форме, попробуйте снова." }); }
  };
  const changeRegister = (index: number, patch: Partial<ClientCard["registers"][number]>) => setCompany((c) => ({ ...c, registers: c.registers.map((r, i) => i === index ? { ...r, ...patch } : r) }));
  return <>
    <div className="mk-crm-tabs" role="tablist" aria-label="Данные клиента">
      {(["contact", "company"] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={section === tab} className="mk-crm-tab" data-active={section === tab} onClick={() => { setSection(tab); setMessage(null); }}>{tab === "contact" ? "Контакт" : "Компания"}</button>)}
    </div>
    <form className="mk-support-form grid gap-4" onSubmit={submit} noValidate>
      <div role="tabpanel" aria-label={section === "contact" ? "Контакт" : "Компания"} className="grid gap-4">
        {section === "contact" ? <>
          <label className="mk-field"><span className="mk-field-label">Имя контакта</span><input maxLength={100} value={contact.contactName} onChange={(e) => setContact({ ...contact, contactName: e.target.value })} /></label>
          <label className="mk-field"><span className="mk-field-label">Телефон</span><input aria-label="Телефон" readOnly value={`+${card.phone}`} /><span className="text-xs opacity-70">Номер неизменяемый: по нему связаны все обращения клиента.</span></label>
          <label className="mk-field"><span className="mk-field-label">Электронная почта</span><input type="email" maxLength={255} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></label>
          <label className="mk-field"><span className="mk-field-label">Адрес контакта</span><input maxLength={300} value={contact.contactAddress} onChange={(e) => setContact({ ...contact, contactAddress: e.target.value })} /></label>
          <label className="mk-field"><span className="mk-field-label">Заметка о контакте</span><textarea rows={3} maxLength={1000} value={contact.contactNote} onChange={(e) => setContact({ ...contact, contactNote: e.target.value })} /></label>
          <button type="button" className="mk-client-link justify-self-start" onClick={() => { setSection("company"); setMessage(null); }}>{company.companyName ? `Компания: ${company.companyName}` : "Указать компанию"}</button>
        </> : <>
          <label className="mk-field"><span className="mk-field-label">Название компании / ИП</span><input maxLength={200} value={company.companyName} onChange={(e) => setCompany({ ...company, companyName: e.target.value })} /></label>
          <label className="mk-field"><span className="mk-field-label">ИНН</span><input inputMode="numeric" maxLength={12} value={company.inn} onChange={(e) => setCompany({ ...company, inn: e.target.value })} /></label>
          <label className="mk-field"><span className="mk-field-label">Адрес компании</span><input maxLength={300} value={company.address} onChange={(e) => setCompany({ ...company, address: e.target.value })} /></label>
          <section className="grid gap-3" aria-label="Кассы компании">
            <h3 className="font-semibold">Кассы</h3>
            {company.registers.map((r, i) => <fieldset key={i} className="mk-client-register grid gap-3">
              <legend>Касса {i + 1}</legend>
              <label className="mk-field"><span className="mk-field-label">Марка кассы {i + 1}</span><select value={registerBrandOf(r)} onChange={(e) => { const brand = REGISTER_BRANDS.find((b) => b === e.target.value); if (brand) changeRegister(i, { brand, model: brand }); }}>{REGISTER_BRANDS.map((b) => <option key={b}>{b}</option>)}</select></label>
              <label className="mk-field"><span className="mk-field-label">Модель кассы {i + 1}</span><input maxLength={100} placeholder="Например, Эвотор 10 или АТОЛ 91Ф" value={r.model} onChange={(e) => changeRegister(i, { model: e.target.value })} /></label>
              <label className="mk-field"><span className="mk-field-label">Заводской номер кассы {i + 1}</span><input maxLength={40} value={r.serial ?? ""} onChange={(e) => changeRegister(i, { serial: e.target.value })} /></label>
              <label className="mk-field"><span className="mk-field-label">Регистрационный номер кассы {i + 1} (РНМ)</span><input maxLength={40} value={r.registrationNumber ?? ""} onChange={(e) => changeRegister(i, { registrationNumber: e.target.value })} /></label>
              <label className="mk-field"><span className="mk-field-label">Место установки кассы {i + 1}</span><input maxLength={200} value={r.place ?? ""} onChange={(e) => changeRegister(i, { place: e.target.value })} /></label>
              <button type="button" className="mk-client-link justify-self-start" onClick={() => setCompany({ ...company, registers: company.registers.filter((_, n) => n !== i) })}><Trash2 size={14} aria-hidden="true" />Удалить кассу {i + 1}</button>
            </fieldset>)}
            <button type="button" className="mk-onb-btn justify-self-start gap-2" disabled={company.registers.length >= 20} onClick={() => setCompany({ ...company, registers: [...company.registers, { model: "Эвотор", brand: "Эвотор" }] })}><Plus size={16} aria-hidden="true" />Добавить кассу</button>
          </section>
          <fieldset className="grid gap-2"><legend className="mb-2 font-semibold">Сервисы</legend>{CLIENT_SERVICES.map((s) => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={company.services.includes(s.id)} onChange={(e) => setCompany({ ...company, services: e.target.checked ? [...company.services, s.id] : company.services.filter((v) => v !== s.id) })} />{s.label}</label>)}</fieldset>
          <label className="mk-field"><span className="mk-field-label">Комментарий компании</span><textarea rows={3} maxLength={1000} value={company.note} onChange={(e) => setCompany({ ...company, note: e.target.value })} /></label>
        </>}
      </div>
      {message && <p role={message.ok ? "status" : "alert"} className="text-sm">{message.text}</p>}
      <button type="submit" className="mk-support-submit justify-self-start" disabled={mutation.isPending}>{mutation.isPending ? "Сохраняем…" : section === "contact" ? "Сохранить контакт" : "Сохранить компанию"}</button>
    </form>
  </>;
}

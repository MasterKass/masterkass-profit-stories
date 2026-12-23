import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Paperclip, X } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { AppInstall } from "@/components/app-install";
import { PersonalDataConsent } from "@/components/personal-data-consent";
import { SUPPORT_CATEGORIES, supportSchema, type SupportContact } from "@/lib/support";
import { submitSupport } from "@/lib/support.functions";
import { attachmentError } from "@/lib/task-attachments";
import { REGISTER_BRANDS } from "@/lib/client-cards";
import { FormHoneypot } from "@/components/form-honeypot";

export const Route = createFileRoute("/support")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { ref?: string } => typeof search["ref"] === "string" ? { ref: search["ref"] } : {},
  head: () => ({ meta: [
    { title: "Обратиться в сервис · Мастер Касс" },
    { name: "description", content: "Выберите вид обращения и оставьте имя и телефон — передадим обращение мастеру." },
    { property: "og:title", content: "Обратиться в сервис · Мастер Касс" },
    { property: "og:description", content: "Короткая анкета обращения в сервис: проблема, имя и телефон для связи." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Support,
});
function Support() {
  const hydrated = useHydrated();
  const { ref } = Route.useSearch();
  const short = ref !== undefined;
  const send = useServerFn(submitSupport);
  const cache = useQueryClient();
  const mutation = useMutation({ mutationFn: send, onSuccess: (result) => { if (result.ok) void cache.invalidateQueries({ queryKey: ["tasks"] }); } });
  const [form, setForm] = useState({ category: "", name: "", phone: "", registerBrand: "" });
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<SupportContact | null>(null);
  const requestId = useRef("");
  const photoInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current || sent) return;
    requestId.current ||= crypto.randomUUID();
    const parsed = supportSchema.safeParse({ ...form, registerBrand: form.registerBrand || undefined, ...(short ? { name: "", ref } : {}), consent, requestId: requestId.current });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте поля анкеты"); return; }
    const data = new FormData();
    data.set("company", honeypot);
    Object.entries(parsed.data).forEach(([key, value]) => { if (value !== undefined) data.set(key, String(value)); });
    if (photo) data.set("photo", photo);
    submitting.current = true; setError("");
    try {
      const result = await mutation.mutateAsync({ data });
      if (result.ok) setSent({ name: parsed.data.name, phone: parsed.data.phone });
      else setError(result.error);
    } catch { setError("Не удалось отправить обращение. Проверьте поля, фото и интернет и попробуйте снова."); }
    finally { submitting.current = false; }
  };
  return <main className="mk-page min-h-screen">
    <BackHome />
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-24">
      <h1 className="mb-2 text-3xl font-semibold">Обратиться в сервис</h1>
      <p className="mb-8 opacity-75">Расскажите, что случилось с кассой. Передадим обращение мастеру, он свяжется с вами в кратчайшие сроки.</p>
      {sent ? <><div className="mk-card mk-acc-block" role="status">
        <p className="flex items-center gap-2 text-lg font-medium"><Check size={20} aria-hidden="true" />Обращение отправлено</p>
        <p className="mt-3">Мы получили ваше обращение. Мастер свяжется с вами по указанному телефону.</p>
        <Link to="/login" className="mk-onb-btn mt-5">Посмотреть мои обращения</Link>
      </div><AppInstall description="Будьте в курсе статуса вашей заявки — установите приложение МастерКасс на телефон, чтобы следить за обращением и знать, кто из мастеров им занимается." /></> : <form onSubmit={onSubmit} noValidate className="mk-card mk-acc-block mk-support-form">
        <div className="grid gap-5">
          <FormHoneypot value={honeypot} onChange={setHoneypot} />
          <label className="mk-field"><span className="mk-field-label">Тип обращения</span><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="" disabled>Выберите вид обращения</option>{SUPPORT_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="mk-field"><span className="mk-field-label">Марка кассы (необязательно)</span><select value={form.registerBrand} onChange={(e) => setForm({ ...form, registerBrand: e.target.value })}><option value="">Не знаю / не указана</option>{REGISTER_BRANDS.map((brand) => <option key={brand} value={brand}>{brand}</option>)}</select></label>
          {!short && <label className="mk-field"><span className="mk-field-label">Ваше имя</span><input autoComplete="name" placeholder="Введите ваше имя" maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
          <label className="mk-field"><span className="mk-field-label">Телефон для связи</span><input type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="+7 900 000-00-00" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          {!short && <div className="mk-field"><span className="mk-field-label flex items-center gap-2"><Paperclip size={16} />Фото ошибки (необязательно)</span><button type="button" className="mk-support-file" onClick={() => photoInput.current?.click()}>Выбрать файл</button><input ref={photoInput} hidden aria-label="Фото ошибки (необязательно)" type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.heic,.heif" onChange={(e) => {
            const file = e.target.files?.[0]; e.target.value = "";
            if (!file) return;
            const issue = attachmentError(file.name, file.size);
            if (issue) { setError(issue); return; }
            setPhoto(file); setError("");
          }} /><span className="text-sm opacity-65">Одно фото, до 5 МБ. Его увидит только сотрудник сервиса.</span></div>}
          {photo && <div className="flex min-w-0 items-center gap-2 text-sm"><span className="min-w-0 break-all">{photo.name}</span><button type="button" aria-label="Убрать фото" onClick={() => setPhoto(null)}><X size={18} /></button></div>}
          <PersonalDataConsent id="support-consent" checked={consent} onChange={(checked) => { setConsent(checked); setError(""); }} />
          {error && <p className="mk-field-error" role="alert">{error}</p>}
          <button type="submit" className="mk-support-submit justify-self-start" disabled={!hydrated || mutation.isPending}>{mutation.isPending ? "Отправляем…" : "Отправить обращение"}</button>
        </div>
      </form>}
    </div>
  </main>;
}

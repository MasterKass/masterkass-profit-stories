import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SUPPORT_CATEGORIES } from "@/lib/support";
import { clientSupportSchema } from "@/lib/client-cabinet";
import { submitClientSupport } from "@/lib/client-cabinet.functions";
import { REGISTER_BRANDS } from "@/lib/client-cards";
import { PersonalDataConsent } from "./personal-data-consent";

export function ClientSupportForm({ phone }: { phone: string }) {
  const [registerBrand, setRegisterBrand] = useState("");
  const [category, setCategory] = useState("");
  const [problem, setProblem] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const requestId = useRef("");
  const sending = useRef(false);
  const send = useServerFn(submitClientSupport);
  const cache = useQueryClient();
  const mutation = useMutation({ mutationFn: send, onSuccess: (result) => {
    if (result.ok) {
      void cache.invalidateQueries({ queryKey: ["my-client-work"] });
      void cache.invalidateQueries({ queryKey: ["tasks"] });
      void cache.invalidateQueries({ queryKey: ["client-cabinet"] });
    }
  } });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending.current || sent) return;
    requestId.current ||= crypto.randomUUID();
    const parsed = clientSupportSchema.safeParse({ category, registerBrand: registerBrand || undefined, problem, consent, requestId: requestId.current });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте поля"); return; }
    sending.current = true; setError("");
    try {
      const result = await mutation.mutateAsync({ data: parsed.data });
      if (result.ok) setSent(true); else setError(result.error);
    } catch { setError("Не удалось отправить обращение. Проверьте связь и попробуйте снова."); }
    finally { sending.current = false; }
  };
  return <section className="mk-card mk-acc-block" aria-label="Новое обращение">
    <h2 className="mb-3 text-xl font-semibold">Новое обращение</h2>
    {sent ? <div role="status"><p>Обращение отправлено и добавлено в вашу историю. Мастер свяжется с вами.</p>
      <button type="button" className="mk-support-submit mt-4" onClick={() => { setSent(false); setCategory(""); setRegisterBrand(""); setProblem(""); setConsent(false); requestId.current = ""; }}>Отправить ещё обращение</button>
    </div> : <form className="mk-support-form grid gap-5" onSubmit={submit} noValidate>
      <p className="mk-cab-muted">Телефон для связи: {phone}. Обращение будет сохранено в вашей карточке клиента.</p>
      <label className="mk-field"><span className="mk-field-label">Тип обращения</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="" disabled>Выберите вид обращения</option>{SUPPORT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      <label className="mk-field"><span className="mk-field-label">Марка кассы (необязательно)</span><select value={registerBrand} onChange={(e) => setRegisterBrand(e.target.value)}><option value="">Не знаю / не указана</option>{REGISTER_BRANDS.map((brand) => <option key={brand} value={brand}>{brand}</option>)}</select></label>
      <label className="mk-field"><span className="mk-field-label">Подробности (необязательно)</span><textarea rows={3} maxLength={2000} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Что нужно сделать или какая ошибка возникла?" /></label>
      <PersonalDataConsent id="client-support-consent" checked={consent} onChange={setConsent} />
      {error && <p className="mk-field-error" role="alert">{error}</p>}
      <button type="submit" className="mk-support-submit justify-self-start" disabled={mutation.isPending}>{mutation.isPending ? "Отправляем…" : "Отправить обращение"}</button>
    </form>}
  </section>;
}

import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

/** Статусы сотрудников; новые добавляются в этот список. */
const STATUSES = [{ value: "engineer", label: "Мастер" }] as const;
const statusLabel = (role: string) => STATUSES.find((s) => s.value === role)?.label ?? role;
import { formatPhone } from "@/lib/login";
import { newEmployeeSchema } from "@/lib/employees";
import { listEmployees, registerEngineer, setEmployeeAccess } from "@/lib/employees.functions";
import { logoutSession } from "@/lib/session.functions";
import { clearPreviewSession } from "@/lib/preview-session";
import { useNavigate } from "@tanstack/react-router";

/** Если сервер не узнал владельца, ничего не показываем «как будто сохранено»: только честное сообщение и повторный вход. */
const NO_SESSION = "Сервер не узнал ваш вход, поэтому сотрудник не сохранён. Нажмите «Войти заново» и войдите под своим номером.";

export function OwnerEmployees() {
  const load = useServerFn(listEmployees);
  const save = useServerFn(registerEngineer);
  const changeAccess = useServerFn(setEmployeeAccess);
  const queryClient = useQueryClient();
  const logout = useServerFn(logoutSession);
  const navigate = useNavigate();
  const { data } = useSuspenseQuery({ queryKey: ["owner-employees"], queryFn: () => load(), staleTime: 0 });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<string>("engineer");
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openPhone, setOpenPhone] = useState<string | null>(null);
  const employees: { phone: string; name: string; active: boolean; role: string }[] = data.ok ? data.employees : [];
  /** «Не узнал вход» — только когда сервер прямо отказал по сессии; сбой базы показывается своим текстом. */
  const notOwner = !data.ok && data.error.startsWith("Добавлять сотрудников");
  const opened = employees.find((e) => e.phone === openPhone) ?? null;
  const relogin = async () => { await logout().catch(() => null); clearPreviewSession(); await navigate({ to: "/login" }); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setMessage("");
    const parsed = newEmployeeSchema.safeParse({ name, phone });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте имя и телефон"); return; }
    setBusy(true);
    try {
      const result = await save({ data: parsed.data });
      if (!result.ok) { setError(result.error.startsWith("Добавлять сотрудников") ? NO_SESSION : result.error); return; }
      setName(""); setPhone("");
      await queryClient.invalidateQueries({ queryKey: ["owner-employees"] });
      setMessage("Сотрудник добавлен. Теперь он может входить по этому номеру в кабинет мастера.");
    } catch { setError("Не удалось сохранить сотрудника. Попробуйте ещё раз."); }
    finally { setBusy(false); }
  }

  async function toggle(employeePhone: string, active: boolean) {
    if (changing) return;
    setChanging(employeePhone); setError(""); setMessage("");
    try {
      const result = await changeAccess({ data: { phone: employeePhone, active } });
      if (!result.ok) { setError(result.error); return; }
      await queryClient.invalidateQueries({ queryKey: ["owner-employees"] });
    } catch { setError("Не удалось изменить доступ. Попробуйте ещё раз."); }
    finally { setChanging(null); }
  }

  return <section className="mk-staff" aria-labelledby="staff-title">
    <header className="mk-staff-heading"><h2 id="staff-title">Сотрудники</h2><span>{employees.length}</span></header>
    {employees.length > 0 && <ul className="mk-staff-list">
      {employees.map((employee) => <li key={employee.phone}>
        <button type="button" className="mk-staff-person mk-staff-open" onClick={() => setOpenPhone(employee.phone)}><b>{employee.name} — {statusLabel(employee.role)}</b><span>{formatPhone(employee.phone)}</span></button>
        <div className="mk-staff-access"><Label htmlFor={`access-${employee.phone}`}>{employee.active ? "Активен" : "Доступ закрыт"}</Label>
          <Switch id={`access-${employee.phone}`} className="mk-staff-switch" checked={employee.active} disabled={changing !== null} onCheckedChange={(active) => { void toggle(employee.phone, active); }} aria-label={`Доступ в кабинет: ${employee.name}`} />
        </div>
      </li>)}
    </ul>}
    <h3 className="mk-staff-subtitle">Добавить сотрудника</h3>
    <form onSubmit={submit} className="mk-staff-form">
      <div className="mk-staff-field"><Label htmlFor="employee-name">Фамилия, имя, отчество</Label>
        <Input id="employee-name" autoComplete="off" placeholder="Иванов Иван Иванович" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} disabled={busy} required />
      </div>
      <div className="mk-staff-field"><Label htmlFor="employee-phone">Номер телефона</Label>
        <Input id="employee-phone" type="tel" autoComplete="off" placeholder="+7 900 123-45-67" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} disabled={busy} required />
      </div>
      <div className="mk-staff-field"><Label htmlFor="employee-status">Статус</Label>
        <Select value={status} onValueChange={setStatus} disabled={busy}>
          <SelectTrigger id="employee-status"><SelectValue /></SelectTrigger>
          <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Button type="submit" variant="outline" className="mk-staff-button" disabled={busy}><UserPlus aria-hidden="true" />{busy ? "Сохраняем…" : "Добавить сотрудника"}</Button>
    </form>
    {error && <p className="mk-staff-error" role="alert">{error}</p>}
    {message && <p className="mk-staff-message" role="status">{message}</p>}
    {!data.ok && !error && !notOwner && <p className="mk-staff-error" role="alert">{data.error}</p>}
    {(error === NO_SESSION || notOwner) && <>
      {!error && <p className="mk-staff-error" role="alert">Сервер не узнал ваш вход. Нажмите «Войти заново» и войдите под своим номером.</p>}
      <Button type="button" variant="outline" className="mk-staff-button" onClick={() => { void relogin(); }}>Войти заново</Button>
    </>}
    <Dialog open={opened !== null} onOpenChange={(o) => { if (!o) setOpenPhone(null); }}>
      <DialogContent className="mk-staff-card">
        <DialogHeader><DialogTitle>Карточка сотрудника</DialogTitle><DialogDescription>{opened ? `${statusLabel(opened.role)} · ${opened.active ? "Активен" : "Доступ закрыт"}` : ""}</DialogDescription></DialogHeader>
        {opened && <dl className="mk-staff-card-list">
          {([
            ["ФИО", opened.name], ["Телефон", formatPhone(opened.phone)], ["Дата рождения", ""], ["Паспорт", ""],
            ["ИНН", ""], ["СНИЛС", ""], ["Трудовой договор", ""],
          ] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}
        </dl>}
      </DialogContent>
    </Dialog>

  </section>;
}
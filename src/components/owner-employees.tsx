import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LockKeyhole, UserPlus, Wrench } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { formatPhone } from "@/lib/login";
import { newEmployeeSchema } from "@/lib/employees";
import { listEmployees, registerEngineer, setEmployeeAccess } from "@/lib/employees.functions";

export function OwnerEmployees() {
  const load = useServerFn(listEmployees);
  const save = useServerFn(registerEngineer);
  const changeAccess = useServerFn(setEmployeeAccess);
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery({ queryKey: ["owner-employees"], queryFn: () => load(), staleTime: 0 });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setMessage("");
    const parsed = newEmployeeSchema.safeParse({ name, phone });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте имя и телефон"); return; }
    setBusy(true);
    try {
      const result = await save({ data: parsed.data });
      if (!result.ok) { setError(result.error); return; }
      setName(""); setPhone("");
      await queryClient.invalidateQueries({ queryKey: ["owner-employees"] });
      setMessage("Инженер зарегистрирован");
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

  if (!data.ok) return <section className="mk-staff" aria-label="Сотрудники">
    <h2><LockKeyhole aria-hidden="true" />Сотрудники</h2>
    <p role="alert">{data.error}</p>
    <Button asChild variant="outline" className="mk-staff-button"><Link to="/login">Войти</Link></Button>
  </section>;

  return <section className="mk-staff" aria-labelledby="staff-title">
    <header className="mk-staff-heading"><h2 id="staff-title">Сотрудники</h2><span>{data.employees.length}</span></header>
    <form onSubmit={submit} className="mk-staff-form">
      <div className="mk-staff-field"><Label htmlFor="employee-name">Имя сотрудника</Label>
        <Input id="employee-name" autoComplete="off" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} disabled={busy} required />
      </div>
      <div className="mk-staff-field"><Label htmlFor="employee-phone">Телефон</Label>
        <Input id="employee-phone" type="tel" autoComplete="off" placeholder="+7 900 123-45-67" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} disabled={busy} required />
      </div>
      <p className="mk-staff-role"><Wrench size={16} aria-hidden="true" />Сервисный инженер</p>
      <Button type="submit" variant="outline" className="mk-staff-button" disabled={busy}><UserPlus aria-hidden="true" />{busy ? "Сохраняем…" : "Зарегистрировать инженера"}</Button>
    </form>
    {error && <p className="mk-staff-error" role="alert">{error}</p>}
    {message && <p className="mk-staff-message" role="status">{message}</p>}
    {data.employees.length === 0 ? <p className="mk-staff-empty">Сотрудников пока нет</p> : <ul className="mk-staff-list">
      {data.employees.map((employee) => <li key={employee.phone}>
        <div className="mk-staff-person"><b>{employee.name}</b><a href={`tel:+${employee.phone}`}>{formatPhone(employee.phone)}</a><small>Сервисный инженер</small></div>
        <div className="mk-staff-access"><Label htmlFor={`access-${employee.phone}`}>{employee.active ? "Доступ открыт" : "Доступ закрыт"}</Label>
          <Switch id={`access-${employee.phone}`} className="mk-staff-switch" checked={employee.active} disabled={changing !== null} onCheckedChange={(active) => { void toggle(employee.phone, active); }} aria-label={`Доступ в кабинет: ${employee.name}`} />
        </div>
      </li>)}
    </ul>}
  </section>;
}
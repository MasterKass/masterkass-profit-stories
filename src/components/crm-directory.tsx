import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Building2, Phone, Search, Users } from "lucide-react";
import { crmDirectory } from "@/lib/crm.functions";
import type { CrmCompany, CrmContact } from "@/lib/crm";

/** Справочник CRM: все контакты и компании с поиском по имени, телефону, ИНН. */
export function CrmDirectory() {
  const load = useServerFn(crmDirectory);
  const [tab, setTab] = useState<"contacts" | "companies">("contacts");
  const [q, setQ] = useState("");
  const [contacts, setContacts] = useState<CrmContact[]>([]);
  const [companies, setCompanies] = useState<CrmCompany[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const h = setTimeout(async () => {
      const r = await load({ data: q.trim() ? { q: q.trim() } : {} });
      if (r.ok) { setContacts(r.contacts); setCompanies(r.companies); setErr(null); } else setErr(r.error);
    }, 250);
    return () => clearTimeout(h);
  }, [q]);

  return (
    <section className="mk-card mk-acc-block" aria-label="Контакты и компании">
      <p className="mk-cab-kicker"><Users size={14} aria-hidden="true" />Контакты и компании</p>
      <div className="mk-crm-tabs" role="tablist" aria-label="Справочник">
        <button type="button" role="tab" aria-selected={tab === "contacts"} data-active={tab === "contacts"} className="mk-crm-tab" onClick={() => setTab("contacts")}>Контакты · {contacts.length}</button>
        <button type="button" role="tab" aria-selected={tab === "companies"} data-active={tab === "companies"} className="mk-crm-tab" onClick={() => setTab("companies")}>Компании · {companies.length}</button>
      </div>
      <label className="mk-crm-search">
        <Search size={14} aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя, телефон, название или ИНН" aria-label="Поиск по контактам и компаниям" />
      </label>
      {err && <p className="mk-cp-err" role="alert">{err}</p>}
      <ul className="mk-crm-list">
        {tab === "contacts" && contacts.map((c) => (
          <li key={c.id} className="mk-crm-row">
            <div className="min-w-0">
              <p className="truncate font-medium">{c.name || "Без имени"}</p>
              <p className="truncate text-xs opacity-70">{[c.phone && `+${c.phone}`, c.email, c.companyName].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="shrink-0 text-right text-xs">
              <p>Сделок: {c.deals}{c.open ? ` · в работе ${c.open}` : ""}</p>
              {c.phone && <a href={`tel:+${c.phone}`} className="mk-crm-call"><Phone size={12} aria-hidden="true" />Позвонить</a>}
            </div>
          </li>
        ))}
        {tab === "companies" && companies.map((c) => (
          <li key={c.id} className="mk-crm-row">
            <div className="min-w-0">
              <p className="truncate font-medium"><Building2 size={13} className="mr-1 inline" aria-hidden="true" />{c.name || "Без названия"}</p>
              <p className="truncate text-xs opacity-70">{[c.inn && `ИНН ${c.inn}`, c.address].filter(Boolean).join(" · ")}</p>
              {c.contacts.length > 0 && <p className="truncate text-xs opacity-70">Контакты: {c.contacts.join(", ")}</p>}
            </div>
            <p className="shrink-0 text-right text-xs">Сделок: {c.deals}{c.open ? ` · в работе ${c.open}` : ""}</p>
          </li>
        ))}
        {!err && (tab === "contacts" ? contacts : companies).length === 0 && <li className="text-sm opacity-70">{q ? "Ничего не найдено." : "Пока пусто: записи появятся с первой заявкой."}</li>}
      </ul>
    </section>
  );
}

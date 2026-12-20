import { createFileRoute, redirect } from "@tanstack/react-router";
import { getMyName, getMySession } from "@/lib/session.functions";
import { useEffect, useState } from "react";
import { Cpu, Phone, Wrench } from "lucide-react";
import { BackHome, LogoutButton } from "@/components/back-home";
import { EventCalendar } from "@/components/event-calendar";
import { TaskBoard } from "@/components/task-board";
import { ClientCardsList } from "@/components/client-cards-list";
import { clientCardsOptions } from "@/lib/client-cards.query";

export const Route = createFileRoute("/engineer")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { clientSearch?: string; task?: string } => ({
    ...(typeof search["clientSearch"] === "string" && search["clientSearch"] ? { clientSearch: search["clientSearch"] } : {}),
    ...(typeof search["task"] === "string" && /^\d+$/.test(search["task"]) ? { task: search["task"] } : {}),
  }),
  loaderDeps: ({ search }) => ({ q: search.clientSearch ?? "" }),
  // Проверка входа идёт в браузере: в предпросмотре Lovable ключ входа есть только там (заголовок X-MK-Session).
  ssr: false,
  beforeLoad: async () => {
    const session = await getMySession();
    if (!session || (session.role !== "engineer" && session.role !== "owner")) throw redirect({ to: "/login" });
  },
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(clientCardsOptions(deps.q.slice(0, 200))),
  errorComponent: () => <p role="alert">Не удалось открыть кабинет. Обновите страницу и попробуйте снова.</p>,
  notFoundComponent: () => <p>Кабинет не найден.</p>,
  head: () => ({
    meta: [
      { title: "Кабинет мастера · Мастер Касс" },
      { name: "description", content: "Рабочий кабинет мастера: задачи, клиенты и паспорт кассы." },
      { property: "og:title", content: "Кабинет мастера · Мастер Касс" },
      { property: "og:description", content: "Задачи и клиенты мастера в одном месте." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Engineer,
});

type Link = "ok" | "warn" | "bad";

/** Вымышленная касса: только образец оформления паспорта, настоящих данных здесь нет. */
const SAMPLE = {
  client: "Кофейня «Утро», точка №2", owner: "Алексей Морозов", phone: "+7 918 555-12-34", inn: "616100123456",
  model: "Эвотор 7.2", serial: "00307209876543", firmware: "4.9.8", link: "warn" as Link, lastDoc: "смена закрыта 2 дня назад",
  fn: "7281440500654321", fnDays: 24, fnDate: "1 декабря 2026", ofd: "Первый ОФД", ofdUntil: "20 ноября 2026", rnm: "0006543210067890",
};

const LINK_TEXT: Record<Link, string> = { ok: "На связи", warn: "Давно не было чеков", bad: "Нет связи" };

function fnTone(d: number) { return d < 30 ? "bad" : d <= 60 ? "warn" : "ok"; }

function Engineer() {
  const [name, setName] = useState<string | null>(null);
  const [notifySlot, setNotifySlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    let alive = true;
    getMyName().then((n) => { if (alive && n) setName(n); });
    return () => { alive = false; };
  }, []);

  const k = SAMPLE;

  return (
    <main className="mk-page mk-cab min-h-screen">
      <BackHome><EventCalendar /></BackHome>
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-24">
        <header className="mk-cab-head">
          <p className="mk-cab-org">{name ? `Мастер Касс — ${name}` : "Кабинет мастера"}</p>
        </header>

        <TaskBoard notifySlot={notifySlot} />
        <ClientCardsList />

        <section className="mk-card mk-acc-block" aria-label="Паспорт кассы">
          <p className="mk-cab-kicker"><Cpu size={14} aria-hidden="true" />Паспорт кассы · образец оформления</p>
          <p className="mk-cab-org">{k.client}</p>
          <p className="mk-cab-muted">{k.owner} · ИНН {k.inn}</p>
          <a className="mk-eng-call" href={`tel:${k.phone.replace(/[^\d+]/g, "")}`}><Phone size={15} aria-hidden="true" />{k.phone}</a>

          <div className="mk-eng-grid">
            <div className="mk-eng-tile" data-tone={k.link}><small>Связь</small><b>{LINK_TEXT[k.link]}</b><span>{k.lastDoc}</span></div>
            <div className="mk-eng-tile" data-tone={fnTone(k.fnDays)}><small>Ресурс ФН</small><b>{k.fnDays} дн.</b><span>замена до {k.fnDate}</span></div>
          </div>

          <ul className="mk-acc-list">
            {[["Модель", k.model], ["Заводской номер", k.serial], ["Прошивка", k.firmware], ["Номер ФН", k.fn],
              ["ОФД", `${k.ofd}, до ${k.ofdUntil}`], ["РН ККТ", k.rnm]].map(([a, b]) => (
              <li key={a}><span className="mk-acc-name">{a}</span><b className="mk-acc-date">{b}</b></li>
            ))}
          </ul>
          <p className="mk-cab-muted" style={{ fontSize: 12 }}>Пример с вымышленной кассой: так будет выглядеть паспорт, когда подключим данные Эвотора.</p>
        </section>

        <div ref={setNotifySlot} className="mk-card mk-acc-block mk-cab-notify" role="region" aria-label="Уведомления мастера" />

        <div className="mk-cab-foot">
          <span className="mk-csh-status"><Wrench size={14} aria-hidden="true" />На смене</span>
          <LogoutButton className="mk-account-logout" />
        </div>
      </div>
    </main>
  );
}

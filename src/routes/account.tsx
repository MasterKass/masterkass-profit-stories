import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Building2, CreditCard, MonitorSmartphone, ShieldCheck, UserRound, ArrowUpRight } from "lucide-react";
import { BackHome, LogoutButton } from "@/components/back-home";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Учётная запись клиента · Мастер Касс" },
      { name: "description", content: "Учётная запись клиента Мастер Касс: контакты, реквизиты организации, подписка и кассы Эвотор." },
      { property: "og:title", content: "Учётная запись клиента · Мастер Касс" },
      { property: "og:description", content: "Контакты, организация, подписка и оборудование клиента." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  return (
    <main className="mk-page mk-account min-h-screen">
      <BackHome />
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-24">
        <header className="mk-account-header">
          <div className="flex items-center gap-3"><BrandMark /><span>Мастер Касс</span></div>
          <Button asChild variant="ghost" className="mk-account-link"><Link to="/cabinet"><ArrowLeft />Кабинет директора</Link></Button>
        </header>
        <div className="mk-account-title">
          <span className="mk-account-avatar"><UserRound size={28} aria-hidden="true" /></span>
          <div><p className="mk-account-eyebrow">Личные данные и обслуживание</p><h1>Учётная запись</h1></div>
        </div>
        <nav className="mk-account-nav" aria-label="Разделы учётной записи">
          <a href="#contacts">Контакты</a><a href="#company">Организация</a><a href="#subscription">Подписка</a><a href="#devices">Кассы</a>
        </nav>

        <section className="mk-account-section" id="contacts">
          <h2><UserRound size={20} aria-hidden="true" />Контактные данные</h2>
          <dl className="mk-account-details">
            <div><dt>ФИО</dt><dd>Не указано</dd></div>
            <div><dt>Телефон для входа</dt><dd>Нет данных</dd></div>
            <div><dt>Электронная почта</dt><dd>Не указана</dd></div>
          </dl>
        </section>
        <section className="mk-account-section" id="company">
          <h2><Building2 size={20} aria-hidden="true" />Организация</h2>
          <dl className="mk-account-details">
            <div><dt>Наименование ИП или ООО</dt><dd>Не указано</dd></div>
            <div><dt>ИНН</dt><dd>Не указан</dd></div>
            <div><dt>Торговая точка</dt><dd>Не указана</dd></div>
            <div><dt>Адрес точки</dt><dd>Не указан</dd></div>
          </dl>
        </section>
        <section className="mk-account-section" id="subscription">
          <h2><CreditCard size={20} aria-hidden="true" />Тариф и подписка</h2>
          <div className="mk-account-empty"><p className="mk-account-empty-title">Нет данных о подписке</p><p>Тариф и срок обслуживания не указаны.</p>
            <Button asChild variant="outline" className="mk-account-link"><Link to="/onboarding">Подключение к сервису<ArrowUpRight /></Link></Button>
          </div>
          <dl className="mk-account-details">
            <div><dt>Следующий платёж</dt><dd>Нет данных</dd></div>
            <div><dt>Баланс ИИ-юнитов</dt><dd>Нет данных</dd></div>
            <div><dt>Фонд «Новая касса»</dt><dd>Нет данных</dd></div>
          </dl>
        </section>
        <section className="mk-account-section" id="devices">
          <h2><MonitorSmartphone size={20} aria-hidden="true" />Кассы Эвотор</h2>
          <div className="mk-account-empty"><p className="mk-account-empty-title">Нет данных о привязанных кассах</p><p>Оборудование этой учётной записи пока не отображается.</p></div>
        </section>
        <section className="mk-account-section" id="access">
          <h2><ShieldCheck size={20} aria-hidden="true" />Вход и доступ</h2>
          <dl className="mk-account-details"><div><dt>Способ входа</dt><dd className="mk-account-value">Звонок через SMS.ru</dd></div><div><dt>Доступы сотрудников</dt><dd>Нет данных</dd></div></dl>
          <div className="mk-account-access">
            <LogoutButton className="mk-account-logout" />
            <p>После выхода вход на этом устройстве придётся проходить заново — по звонку.</p>
          </div>
          <Button asChild variant="ghost" className="mk-account-link mt-5"><Link to="/login">Перейти на страницу входа<ArrowUpRight /></Link></Button>
        </section>
      </div>
    </main>
  );
}
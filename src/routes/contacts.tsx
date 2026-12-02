import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Phone, Building2 } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { SiteFooter } from "@/components/home-sections";

/** Наши настоящие данные: они же стоят в подвале и в письмах клиентам. */
const REQUISITES = {
  entity: "ИП Иващенко Д.П.",
  inn: "616843619334",
  address: "Ростов-на-Дону, ул. Максима Горького 151",
  phoneDigits: "79614223383",
  phoneShown: "+7 961 422-33-83",
};

export const Route = createFileRoute("/contacts")({
  head: () => ({
    meta: [
      { title: "Контакты и реквизиты · Мастер Касс" },
      {
        name: "description",
        content:
          "Мастер Касс, ИП Иващенко Д.П.: ИНН 616843619334, Ростов-на-Дону, ул. Максима Горького 151, телефон +7 961 422-33-83.",
      },
      { property: "og:title", content: "Контакты и реквизиты · Мастер Касс" },
      {
        property: "og:description",
        content: "ИП Иващенко Д.П., ИНН 616843619334, Ростов-на-Дону, улица Максима Горького 151, телефон +7 961 422-33-83.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ContactsPage,
});

function ContactsPage() {
  return (
    <div className="mk-page min-h-screen">
      <BackHome />
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-24">
        <p className="mk-account-eyebrow">Компания</p>
        <h1 className="mt-2 text-[2.25rem] font-semibold leading-[1.08] tracking-[-0.035em] md:text-5xl">
          Контакты и реквизиты
        </h1>
        <p className="mt-5 text-[15px] leading-relaxed" style={{ color: "var(--mk-muted)" }}>
          Сервисный центр «Мастер Касс» работает в Ростове-на-Дону. Позвоните — подскажем по подключению касс
          Эвотор, обслуживанию и тарифам.
        </p>

        <section className="mk-card mt-10" aria-label="Реквизиты">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.02em]">
            <Building2 size={20} aria-hidden="true" />
            Реквизиты
          </h2>
          <dl className="mk-req-list">
            <div>
              <dt>ИП или ООО</dt>
              <dd>{REQUISITES.entity}</dd>
            </div>
            <div>
              <dt>ИНН</dt>
              <dd className="mk-req-mono">{REQUISITES.inn}</dd>
            </div>
            <div>
              <dt>Адрес</dt>
              <dd>
                <span className="mk-req-line">
                  <MapPin size={16} aria-hidden="true" />
                  {REQUISITES.address}
                </span>
              </dd>
            </div>
            <div>
              <dt>Телефон</dt>
              <dd>
                <a className="mk-req-tel" href={`tel:+${REQUISITES.phoneDigits}`}>
                  <Phone size={16} aria-hidden="true" />
                  {REQUISITES.phoneShown}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <p className="mt-8 text-[14px] leading-relaxed" style={{ color: "var(--mk-muted)" }}>
          Эти же данные указаны в подвале сайта. Если нужно получить договор, счёт или закрывающие документы,
          назовите номер телефона при звонке — подготовим и пришлём.
        </p>
      </main>
      <div className="px-4 pb-6">
        <SiteFooter />
      </div>
    </div>
  );
}

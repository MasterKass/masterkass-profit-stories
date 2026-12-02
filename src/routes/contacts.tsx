import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Phone, ArrowUpRight } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { SiteFooter } from "@/components/home-sections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const REQUISITES = {
  entity: "ИП Иващенко Д.П.",
  inn: "616843619334",
  address: "Ростов-на-Дону, ул. Максима Горького 151",
  phoneDigits: "79614223383",
  phoneShown: "+7 961 422-33-83",
};

const REGIONS = [
  {
    name: "Ростовская область",
    cities: ["Ростов-на-Дону", "Батайск", "Аксай", "Азов", "Таганрог", "Новочеркасск", "Шахты", "Новошахтинск", "Каменск-Шахтинский", "Белая Калитва", "Волгодонск", "Сальск", "Зерноград", "Егорлыкская", "Семикаракорск"],
  },
  { name: "Краснодарский край", cities: ["Кущёвская", "Каневская", "Ейск", "Краснодар"] },
];

export const Route = createFileRoute("/contacts")({
  head: () => ({
    meta: [
      { title: "Контакты · Мастер Касс — города и станицы" },
      {
        name: "description",
        content:
          "Контакты Мастер Касс в Ростовской области и Краснодарском крае. Подключение онлайн-касс, выезд инженера и поддержка. Телефон +7 961 422-33-83.",
      },
      { property: "og:title", content: "Контакты · Мастер Касс — города и станицы" },
      {
        property: "og:description",
        content: "Ростовская область и Краснодарский край. Подключение онлайн-касс, выезд инженера и поддержка. Телефон +7 961 422-33-83.",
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
      <main className="mk-contacts mx-auto max-w-4xl px-5 pb-20 pt-24">
        <p className="mk-account-eyebrow">Компания</p>
        <h1 className="mt-2 text-4xl font-semibold leading-tight md:text-5xl">
          Контакты
        </h1>
        <p className="mk-contacts-intro mt-5 text-base leading-relaxed">
          Подключение онлайн-касс, выезд инженера и поддержка
        </p>
        <a className="mk-req-tel mk-contacts-phone" href={`tel:+${REQUISITES.phoneDigits}`}>
          <Phone size={20} aria-hidden="true" />
          {REQUISITES.phoneShown}
        </a>
        {REGIONS.map((region) => (
          <section key={region.name} className="mk-contacts-region" aria-label={region.name}>
            <h2 className="text-xl font-semibold">{region.name}</h2>
            <div className="mk-contacts-grid">
              {region.cities.map((city) => (
                <Dialog key={city}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="mk-contacts-city">
                      <MapPin aria-hidden="true" />
                      <span>{city}</span>
                      <ArrowUpRight aria-hidden="true" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="mk-page mk-contacts-dialog">
                    <DialogTitle className="mk-contacts-dialog-title">{city}</DialogTitle>
                    <DialogDescription className="mk-contacts-intro">
                      Подключение онлайн-касс, выезд инженера и поддержка
                    </DialogDescription>
                    {city === "Ростов-на-Дону" && (
                      <div className="mk-contacts-address">
                        <MapPin size={20} aria-hidden="true" />
                        <p>{REQUISITES.address}</p>
                      </div>
                    )}
                    <Button asChild variant="outline" className="mk-contacts-call">
                      <a href={`tel:+${REQUISITES.phoneDigits}`}>
                        <Phone aria-hidden="true" /> {REQUISITES.phoneShown}
                      </a>
                    </Button>
                  </DialogContent>
                </Dialog>
              ))}
            </div>
          </section>
        ))}
        <section className="mk-contacts-requisites" aria-label="Реквизиты">
          <p>{REQUISITES.entity}</p>
          <p>ИНН <span className="mk-req-mono">{REQUISITES.inn}</span></p>
        </section>
      </main>
      <div className="px-4 pb-6">
        <SiteFooter />
      </div>
    </div>
  );
}

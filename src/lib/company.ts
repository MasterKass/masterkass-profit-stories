// Реквизиты и география сервиса: один источник для страницы контактов,
// разметки для поисковиков и карты сайта.
import { SERVICE_TARIFFS } from "./tariffs";

/** Адрес живого сайта (мастеркасс.рф в машинной записи). */
export const SITE_URL = "https://xn--80aaouh0afeae.xn--p1ai";

export const REQUISITES = {
  entity: "ИП Иващенко Д.П.",
  inn: "616843619334",
  address: "Ростов-на-Дону, ул. Максима Горького 151",
  phoneDigits: "79614223383",
  phoneShown: "+7 961 422-33-83",
};

export const REGIONS = [
  {
    name: "Ростовская область",
    cities: ["Ростов-на-Дону", "Батайск", "Аксай", "Азов", "Таганрог", "Новочеркасск", "Шахты", "Новошахтинск", "Каменск-Шахтинский", "Белая Калитва", "Волгодонск", "Сальск", "Зерноград", "Егорлыкская", "Семикаракорск"],
  },
  { name: "Краснодарский край", cities: ["Краснодар", "Ейск", "Каневская", "Кущёвская"] },
];

/** Описание компании для поисковиков и нейросетей (schema.org, JSON-LD). */
export function companyJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    "@id": `${SITE_URL}/#company`,
    name: "Мастер Касс",
    legalName: REQUISITES.entity,
    taxID: REQUISITES.inn,
    description: "Сервисный центр кассовой техники: первичная помощь владельцам любых касс, абонентское сопровождение касс Эвотор и AI-помощник для бизнеса в Ростове-на-Дону и на юге России.",
    url: SITE_URL,
    telephone: `+${REQUISITES.phoneDigits}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "ул. Максима Горького, 151",
      addressLocality: "Ростов-на-Дону",
      addressRegion: "Ростовская область",
      addressCountry: "RU",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "00:00",
      closes: "23:59",
    },
    areaServed: REGIONS.flatMap((r) => r.cities.map((city) => ({ "@type": "City", name: city }))),
    makesOffer: SERVICE_TARIFFS.map((t) => ({
      "@type": "Offer",
      name: `Тариф «${t.name}»`,
      description: `Абонентское сопровождение кассы Эвотор. ${t.who}`,
      price: t.price.replace(/\D/g, ""),
      priceCurrency: "RUB",
    })),
  };
}

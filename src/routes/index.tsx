import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { WelcomeHero } from "@/components/welcome-hero";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { companyJsonLd } from "@/lib/company";
import { AiReveal, AskAi, Benefit, CashHelp, ClientStories, GeoMap, HomeTariffs, JoinCta, OneTimeServices, Partners, QuickActions, ServiceFaq, SiteFooter } from "@/components/home-sections";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Мастер Касс · кассовый сервис в Ростове-на-Дону и на юге" },
      { name: "description", content: "Заботимся о технологиях, пока вы заботитесь о клиентах. Сопровождение касс и AI-наставник с 9-летним опытом инженеров." },
      { property: "og:title", content: "Мастер Касс · кассовый сервис" },
      { property: "og:description", content: "Сопровождение касс, AI-наставник и 9 лет опыта сервисных инженеров." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(companyJsonLd()) }],
  }),
  component: Index,
});

function Index() {
  // Без ссылки на раздел главная открывается с первого экрана.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!location.hash) window.scrollTo(0, 0);
  }, []);
  return (
    <div className="mk-page min-h-screen">
      <Header />
      <WelcomeHero />
      <AiReveal />
      <QuickActions />
      <CashHelp />
      <HomeTariffs />
      <OneTimeServices />
      <Benefit />
      <JoinCta />
      <GeoMap />
      <ClientStories />
      <div className="mk-tail">
        <Partners />
        <ServiceFaq />
        <AskAi />
        <SiteFooter />
      </div>
    </div>
  );
}

function Header() {
  return (
    <header className="welcome-header sticky top-0 z-30">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 md:px-8">
        <span className="welcome-brand flex items-center gap-1"><BrandMark />Мастер Касс</span>
        <Button asChild variant="outline" className="welcome-login"><Link to="/login"><LogIn />Войти</Link></Button>
      </div>
    </header>
  );
}

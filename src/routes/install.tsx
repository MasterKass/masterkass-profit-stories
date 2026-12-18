import { createFileRoute, Link } from "@tanstack/react-router";
import { BackHome } from "@/components/back-home";
import { AppInstall } from "@/components/app-install";

export const Route = createFileRoute("/install")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Установить приложение · Мастер Касс" },
    { name: "description", content: "Установите МастерКасс на телефон, чтобы следить за своими обращениями и быть на связи с мастером." },
    { property: "og:title", content: "Установить приложение · Мастер Касс" },
    { property: "og:description", content: "МастерКасс на телефоне: статус обращений и связь с мастером." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Install,
});

function Install() {
  return <main className="mk-page mk-cab min-h-screen"><BackHome /><div className="mx-auto max-w-xl px-5 pb-20 pt-24">
    <h1 className="mb-3 text-3xl font-semibold">Установить МастерКасс</h1>
    <p className="mb-6 leading-relaxed">Приложение открывается с экрана телефона одним касанием и показывает ваши обращения в сервис.</p>
    <AppInstall description="Нажмите кнопку ниже и подтвердите установку — значок МастерКасс появится на экране телефона." />
    <Link to="/cabinet" className="mk-onb-btn mt-5">Открыть кабинет клиента</Link>
  </div></main>;
}

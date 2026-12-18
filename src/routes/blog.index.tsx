import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Rss } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { SiteFooter } from "@/components/home-sections";
import { BlogCard, BlogEmpty } from "@/components/blog-cards";
import { blogPageOptions } from "@/lib/blog.query";
import { SITE_URL } from "@/lib/company";

export const Route = createFileRoute("/blog/")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { page?: number } => {
    const page = Number(s["page"]);
    return Number.isFinite(page) && page > 1 ? { page: Math.min(10000, Math.floor(page)) } : {};
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(blogPageOptions(deps.page)),
  head: () => ({ meta: [
    { title: "Инженерный блог · Мастер Касс" },
    { name: "description", content: "Практические инструкции по кассам, ОФД и маркировке. Разбираемся в причинах ошибок и объясняем безопасные первые шаги." },
    { property: "og:title", content: "Инженерный блог · Мастер Касс" },
    { property: "og:description", content: "Понятные разборы ошибок кассы, ОФД и маркировки." },
    { property: "og:type", content: "website" }, { property: "og:url", content: `${SITE_URL}/blog` },
    { name: "twitter:card", content: "summary" },
  ], links: [{ rel: "canonical", href: `${SITE_URL}/blog` }, { rel: "alternate", type: "application/rss+xml", title: "Блог Мастер Касс", href: "/feed.xml" }] }),
  component: BlogPage,
  errorComponent: () => <div className="mk-page mk-blog-empty"><BackHome /><h1>Не удалось загрузить статьи</h1><p>Обновите страницу и попробуйте снова.</p></div>,
  notFoundComponent: () => <div className="mk-page mk-blog-empty"><BackHome /><h1>Страница не найдена</h1></div>,
});
function BlogPage() {
  const { page = 1 } = Route.useSearch();
  const { data } = useSuspenseQuery(blogPageOptions(page));
  return <div className="mk-page min-h-screen"><BackHome brand />
    <main className="mk-blog-main"><nav className="mk-blog-breadcrumbs" aria-label="Навигация"><Link to="/">Главная</Link><span>/</span><span>Блог</span></nav>
      <header className="mk-blog-heading"><div><p className="mk-home-kicker">Знания, которые помогают работать</p><h1>Инженерный<br /><em>блог.</em></h1></div><div className="mk-blog-heading-aside"><p>Что происходит с кассой, почему это важно и что делать дальше. Объясняем по делу.</p><a href="/feed.xml" className="mk-home-text-link"><Rss size={16} aria-hidden="true" /> RSS опубликованных статей</a></div></header>
      <div className="mk-blog-topics"><span>Кассы и сервис</span><span>ОФД</span><span>54-ФЗ</span><span>Маркировка</span></div>
      <div className="mk-blog-list-label"><h2>Инженерные разборы</h2><span>Безопасные шаги · проверенные источники</span></div>
      {data.posts.length ? <div className="mk-blog-list">{data.posts.map(p => <BlogCard key={p.slug} post={p} />)}</div> : <BlogEmpty />}
      {(page > 1 || data.hasMore) && <nav className="mk-blog-pagination" aria-label="Страницы блога">{page > 1 && <Link to="/blog" search={{ page: page - 1 }}>Назад</Link>}<span>Страница {page}</span>{data.hasMore && <Link to="/blog" search={{ page: page + 1 }}>Дальше</Link>}</nav>}
      <aside className="mk-blog-callout"><div><p className="mk-home-kicker">Не обязательно разбираться одному</p><h2>Есть вопрос по кассе?</h2><p>Принимаем первичные обращения по любым кассам. Работаем 24/7.</p></div><Link to="/support" className="mk-tile-btn">Обратиться в сервис <ArrowUpRight size={18} aria-hidden="true" /></Link></aside>
    </main><SiteFooter /></div>;
}

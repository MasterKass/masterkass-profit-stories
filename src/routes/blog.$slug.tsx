import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, ArrowLeft } from "lucide-react";
import { BackHome } from "@/components/back-home";
import { SiteFooter } from "@/components/home-sections";
import { OfdDiagram } from "@/components/blog-cards";
import { blogPostOptions } from "@/lib/blog.query";
import { blogDate, blogIndexable, blogJsonLd } from "@/lib/blog";
import { SITE_URL } from "@/lib/company";
import denisPortrait from "@/assets/service-face.jpg";

export const Route = createFileRoute("/blog/$slug")({
  staticData: { sitemap: true },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(blogPostOptions(params.slug)),
  head: ({ loaderData: post, params }) => ({
    meta: [ { title: post ? `${post.title} · Мастер Касс` : "Статья · Мастер Касс" },
      { name: "description", content: post?.excerpt ?? "Практические инструкции по кассам." },
      { property: "og:title", content: post?.title ?? "Инженерный блог · Мастер Касс" },
      { property: "og:description", content: post?.excerpt ?? "Практические инструкции по кассам." },
      { property: "og:type", content: "article" }, { property: "og:url", content: `${SITE_URL}/blog/${params.slug}` },
      { name: "twitter:card", content: "summary" },
      ...(!post || !blogIndexable(post) ? [{ name: "robots", content: "noindex, follow" }] : []),
    ], links: [{ rel: "canonical", href: `${SITE_URL}/blog/${params.slug}` }],
    scripts: post && blogIndexable(post) ? [ { type: "application/ld+json", children: JSON.stringify(blogJsonLd(post, SITE_URL)).replace(/</g, "\\u003c") },
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Главная", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "Блог", item: `${SITE_URL}/blog` }, { "@type": "ListItem", position: 3, name: post.title, item: `${SITE_URL}/blog/${post.slug}` }] }).replace(/</g, "\\u003c") } ] : [],
  }),
  component: BlogArticle,
  errorComponent: () => <div className="mk-page mk-blog-empty"><BackHome /><h1>Не удалось загрузить статью</h1><p>Обновите страницу и попробуйте снова.</p></div>,
  notFoundComponent: () => <div className="mk-page mk-blog-empty"><BackHome /><h1>Статья не найдена</h1><Link to="/blog">Вернуться в блог</Link></div>,
});
function BlogArticle() {
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(blogPostOptions(slug));
  return <div className="mk-page min-h-screen"><BackHome brand /><main className="mk-blog-main mk-blog-article">
    <nav className="mk-blog-breadcrumbs" aria-label="Навигация"><Link to="/">Главная</Link><span>/</span><Link to="/blog">Блог</Link><span>/</span><span>{post.category}</span></nav>
    <header className="mk-blog-article-heading"><div className="mk-blog-meta"><span className="mk-blog-topic">{post.category}</span><span>{post.reading_minutes} минут чтения</span><time dateTime={post.published_at}>{blogDate(post.published_at)}</time></div><h1>{post.title}</h1><p>{post.excerpt}</p></header>
    {!post.reviewed && <aside className="mk-blog-review" role="note"><b>Редакционный черновик — для согласования Денисом</b><p>Текст подготовлен с помощью ИИ по указанным источникам. До проверки автором не отправляем статью в поисковую индексацию и RSS.</p></aside>}
    <div className="mk-blog-article-layout"><aside className="mk-blog-sidebar"><div className="mk-blog-author">{post.author_name === "Денис Иващенко" ? <img className="mk-blog-avatar mk-blog-avatar-photo" src={denisPortrait} alt="Денис Иващенко" width={64} height={64} /> : <span className="mk-blog-avatar">{post.author_name.split(" ").map(name => name[0]).slice(0, 2).join("")}</span>}<div><b>{post.author_name}</b><p>{post.reviewed ? "Главный сервисный инженер Мастер Касс" : "Предполагаемый автор · требуется проверка"}</p></div></div><nav aria-label="Содержание статьи"><p>В этом разборе</p>{post.sections.map((s, i) => <a key={s.id} href={`#${s.id}`}><span>{String(i + 1).padStart(2, "0")}</span>{s.title}</a>)}</nav></aside>
      <article className="mk-blog-body"><OfdDiagram category={post.category} /><section className="mk-blog-quick"><p className="mk-home-kicker">Короткий ответ</p><p>{post.quick_answer}</p></section>
        {post.sections.map((s, i) => <section key={s.id} id={s.id} className="mk-blog-text-section"><span className="mk-blog-section-number">{String(i + 1).padStart(2, "0")}</span><h2>{s.title}</h2>{s.paragraphs.map((p, n) => <p key={n}>{p}</p>)}{s.table && <div className="mk-blog-table-wrap"><table className="mk-blog-table"><caption className="sr-only">{s.title}</caption><thead><tr>{s.table.headers.map((header, n) => <th key={n} scope="col">{header}</th>)}</tr></thead><tbody>{s.table.rows.map((row, n) => <tr key={n}>{row.map((cell, m) => <td key={m}>{cell}</td>)}</tr>)}</tbody></table></div>}{s.steps && <ol className="mk-blog-steps">{s.steps.map((step, n) => <li key={step.title}><span>{n + 1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>}{s.note && <aside className="mk-blog-note">{s.note}</aside>}</section>)}
        <section className="mk-blog-sources"><h2>Источники и проверка фактов</h2><p>Сведения проверены при подготовке черновика. Настройки и условия оператора сверяйте перед подключением.</p><ul>{post.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ArrowUpRight size={14} aria-hidden="true" /></a></li>)}</ul><p>Последнее обновление: <time dateTime={post.updated_at}>{blogDate(post.updated_at)}</time></p></section>
        {post.category === "ОФД" ? (
          <aside className="mk-blog-callout"><div><p className="mk-home-kicker">Помощь с вашей кассой</p><h2>Не передаются чеки?</h2><p>Расскажите о проблеме. Стоимость и сроки согласуем до начала работ.</p></div><Link to="/support" className="mk-tile-btn">Обратиться в сервис <ArrowUpRight size={18} aria-hidden="true" /></Link></aside>
        ) : (
          <aside className="mk-blog-callout"><div><p className="mk-home-kicker">Запуск торговой точки</p><h2>Хотите запустить свой магазин?</h2><p>Обращайтесь к нам. В форме выберите вид обращения: комплексная услуга «Подготовка магазина к работе». Подскажем и рассчитаем проект запуска.</p></div><Link to="/support" className="mk-tile-btn">Оставить заявку <ArrowUpRight size={18} aria-hidden="true" /></Link></aside>
        )}
        <Link to="/blog" className="mk-home-text-link"><ArrowLeft size={16} aria-hidden="true" /> Все статьи блога</Link>
      </article></div></main><SiteFooter /></div>;
}

import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, Check, Radio } from "lucide-react";
import { blogDate, type BlogSummary } from "@/lib/blog";

export function OfdDiagram({ compact = false, category = "ОФД" }: { compact?: boolean; category?: string }) {
  if (category !== "ОФД") {
    return <div className={`mk-blog-diagram ${compact ? "mk-blog-diagram-compact" : ""}`} aria-label="Этапы запуска: ФНС — Честный знак — ЭДО">
      <div className="mk-blog-diagram-label"><Radio size={14} aria-hidden="true" /> Запуск под ключ</div>
      <div className="mk-blog-chain"><span>ФНС</span><i aria-hidden="true">→</i><span className="mk-blog-ofd">Честный знак</span><i aria-hidden="true">→</i><span>ЭДО</span></div>
      <div className="mk-blog-receipt"><span>Эвотор 10 · Маркировка</span><b>Готов <Check size={14} aria-hidden="true" /></b></div>
      <p>От регистрации кассы<br />до приёма накладных.</p>
      <span className="mk-blog-diagram-corner" aria-hidden="true">02 / {category}</span>
    </div>;
  }
  return <div className={`mk-blog-diagram ${compact ? "mk-blog-diagram-compact" : ""}`} aria-label="Передача данных: касса — ОФД — ФНС">
    <div className="mk-blog-diagram-label"><Radio size={14} aria-hidden="true" /> Связь под контролем</div>
    <div className="mk-blog-chain"><span>Касса</span><i aria-hidden="true">→</i><span className="mk-blog-ofd">ОФД</span><i aria-hidden="true">→</i><span>ФНС</span></div>
    <div className="mk-blog-receipt"><span>Фискальный документ</span><b>Передан <Check size={14} aria-hidden="true" /></b></div>
    <p>От чека на кассе<br />до подтверждения оператора.</p>
    <span className="mk-blog-diagram-corner" aria-hidden="true">01 / ОФД</span>
  </div>;
}
export function BlogCard({ post }: { post: BlogSummary }) {
  return <article className="mk-blog-card">
    <OfdDiagram compact category={post.category} />
    <div className="mk-blog-card-copy"><div className="mk-blog-meta"><span className="mk-blog-topic">{post.category}</span><span>{post.reading_minutes} минут чтения</span></div>
      <h2><Link to="/blog/$slug" params={{ slug: post.slug }}>{post.title}</Link></h2>
      <p>{post.excerpt}</p>
      <div className="mk-blog-card-bottom"><span>{post.reviewed ? post.author_name : "На согласовании у Дениса"}<small>{blogDate(post.published_at)}</small></span><Link to="/blog/$slug" params={{ slug: post.slug }} aria-label={`Читать: ${post.title}`} className="mk-blog-read"><ArrowUpRight aria-hidden="true" /></Link></div>
    </div>
  </article>;
}
export function FreshBlog({ posts }: { posts: BlogSummary[] }) {
  return <section id="blog" className="mk-section mk-blog-home" aria-labelledby="fresh-blog-title"><div className="mk-home-heading"><div><p className="mk-home-kicker">Инженерный блог</p><h2 className="mk-h2" id="fresh-blog-title">Разбираемся.<br />Объясняем. Помогаем.</h2></div><div className="mk-home-intro"><p>Понятные инструкции по кассам — без лишних терминов и опасных советов.</p><Link to="/blog" className="mk-home-text-link">Все статьи <ArrowUpRight size={17} aria-hidden="true" /></Link></div></div>
    {posts.length ? <div className="mk-blog-home-grid">{posts.slice(0, 3).map(p => <BlogCard key={p.slug} post={p} />)}</div> : <p>Готовим первые инженерные разборы. <Link to="/blog" className="underline">Открыть блог</Link></p>}
  </section>;
}
export function BlogEmpty() { return <div className="mk-blog-empty"><BookOpen size={30} aria-hidden="true" /><h2>Готовим первые материалы</h2><p>Здесь появятся практические инструкции по работе с кассами.</p></div>; }

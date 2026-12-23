import { z } from "zod";

export const blogSectionSchema = z.object({
  id: z.string(), title: z.string(), paragraphs: z.array(z.string()),
  steps: z.array(z.object({ title: z.string(), text: z.string() })).optional(),
  table: z.object({ headers: z.array(z.string()), rows: z.array(z.array(z.string())) }).optional(),
  note: z.string().optional(),
});
export type BlogSection = z.infer<typeof blogSectionSchema>;
export const blogSummarySchema = z.object({
  slug: z.string(), title: z.string(), excerpt: z.string(), category: z.string(),
  author_name: z.string(), reviewed: z.boolean(), published_at: z.string(),
  updated_at: z.string(), reading_minutes: z.number(),
});
export const blogPostSchema = blogSummarySchema.extend({
  quick_answer: z.string(), sections: z.array(blogSectionSchema),
  sources: z.array(z.object({ title: z.string(), url: z.string().url() })),
});
export type BlogSummary = z.infer<typeof blogSummarySchema>;
export type BlogPost = z.infer<typeof blogPostSchema>;
export const blogDate = (date: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }).format(new Date(date));
export const blogIndexable = (post: Pick<BlogSummary, "reviewed">) => post.reviewed;
export function blogJsonLd(post: BlogPost, origin: string) {
  const url = `${origin}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title,
    description: post.excerpt, datePublished: post.published_at, dateModified: post.updated_at,
    mainEntityOfPage: url, url, inLanguage: "ru-RU",
    ...(post.reviewed ? { author: { "@type": "Person", name: post.author_name } } : {}),
    publisher: { "@type": "Organization", name: "Мастер Касс", url: origin },
  };
}
export const xmlEscape = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
export function blogFeed(posts: BlogSummary[], origin: string) {
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Инженерный блог · Мастер Касс</title><link>${xmlEscape(origin)}/blog</link><description>Практические инструкции по кассам и ОФД</description><language>ru</language>${posts.filter(blogIndexable).map(p => `<item><title>${xmlEscape(p.title)}</title><link>${xmlEscape(origin)}/blog/${p.slug}</link><guid isPermaLink="true">${xmlEscape(origin)}/blog/${p.slug}</guid><description>${xmlEscape(p.excerpt)}</description><pubDate>${new Date(p.published_at).toUTCString()}</pubDate></item>`).join("")}</channel></rss>`;
}

/** Канал в Дзене, куда уходит лента /dzen.xml. */
export const DZEN_CHANNEL_URL = "https://dzen.ru/masterkass";
/** Сколько материалов Дзен требует в ленте при первом подключении. */
export const DZEN_MIN_ITEMS = 10;
const htmlText = (value: string) => value.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** Полный текст статьи для Дзена: только разметка из его справки (p, b, h2, ol/li без вложенного оформления, blockquote, a). */
export function dzenContent(post: BlogPost, origin: string) {
  const parts = [`<p><b>${htmlText(post.quick_answer)}</b></p>`];
  for (const s of post.sections) {
    parts.push(`<h2 id="${htmlText(s.id)}">${htmlText(s.title)}</h2>`, ...s.paragraphs.map(p => `<p>${htmlText(p)}</p>`));
    if (s.steps?.length) parts.push(`<ol>${s.steps.map(step => `<li>${htmlText(`${step.title}. ${step.text}`)}</li>`).join("")}</ol>`);
    // Дзен не принимает table: передаём каждую строку отдельным абзацем, сохраняя название и цену.
    if (s.table?.rows.length) parts.push(...s.table.rows.map(row => `<p><b>${htmlText(row[0] ?? "")}:</b> ${htmlText(row.slice(1).join(": "))}</p>`));
    if (s.note) parts.push(`<blockquote>${htmlText(s.note)}</blockquote>`);
  }
  if (post.sources.length) parts.push("<h3>Источники</h3>", ...post.sources.map(s => `<p><a href="${htmlText(s.url)}">${htmlText(s.title)}</a></p>`));
  parts.push(`<p>Оригинал статьи и другие инструкции мастера на сайте <a href="${htmlText(origin)}/blog/${post.slug}">Мастер Касс</a>.</p>`);
  return parts.join("");
}
/** Лента для канала в Дзене: полный текст утверждённых статей. guid не зависит от адреса сайта, чтобы смена домена не создала дубликаты. */
export function dzenFeed(posts: BlogPost[], origin: string) {
  const items = posts.filter(blogIndexable).map(p => `<item><title>${xmlEscape(p.title)}</title><link>${xmlEscape(origin)}/blog/${p.slug}</link><guid isPermaLink="false">masterkass-blog-${p.slug}</guid><pubDate>${new Date(p.published_at).toUTCString()}</pubDate><media:rating scheme="urn:simple">nonadult</media:rating><category>format-article</category><category>noindex</category><category>comment-all</category><description>${xmlEscape(p.excerpt)}</description><content:encoded><![CDATA[${dzenContent(p, origin).replaceAll("]]>", "]]]]><![CDATA[>")}]]></content:encoded></item>`);
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:georss="http://www.georss.org/georss"><channel><title>Мастер Касс</title><link>${xmlEscape(origin)}/blog</link><description>Практические инструкции по кассам Эвотор и ОФД</description><language>ru</language>${items.join("")}</channel></rss>`;
}

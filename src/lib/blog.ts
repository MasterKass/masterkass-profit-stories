import { z } from "zod";

export const blogSectionSchema = z.object({
  id: z.string(), title: z.string(), paragraphs: z.array(z.string()),
  steps: z.array(z.object({ title: z.string(), text: z.string() })).optional(),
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

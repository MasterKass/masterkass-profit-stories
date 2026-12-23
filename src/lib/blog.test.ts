import { describe, expect, it } from "vitest";
import { blogFeed, blogIndexable, blogJsonLd, dzenFeed, type BlogPost } from "./blog";
const post: BlogPost = { slug: "ofd-test", title: "ОФД & касса", excerpt: "Проверка <связи>", category: "ОФД", author_name: "Денис Иващенко", reviewed: false, published_at: "2026-12-18T18:23:00Z", updated_at: "2026-12-18T18:23:00Z", reading_minutes: 7, quick_answer: "Проверить связь", sections: [], sources: [] };
describe("blog editorial review", () => {
  it("keeps unapproved material out of indexing and RSS", () => {
    expect(blogIndexable(post)).toBe(false);
    expect(blogFeed([post], "https://example.com")).not.toContain("<item>");
    expect(blogJsonLd(post, "https://example.com")).not.toHaveProperty("author");
  });
  it("includes approved material and actual author in search and RSS", () => {
    const approved = { ...post, reviewed: true };
    expect(blogIndexable(approved)).toBe(true);
    expect(blogFeed([approved], "https://example.com")).toContain("<item>");
    expect(blogJsonLd(approved, "https://example.com").author?.name).toBe("Денис Иващенко");
  });
  it("escapes feed text and links the specific article", () => {
    const rss = blogFeed([{ ...post, reviewed: true }], "https://example.com");
    expect(rss).toContain("ОФД &amp; касса");
    expect(rss).toContain("Проверка &lt;связи&gt;");
    expect(rss).toContain("https://example.com/blog/ofd-test");
  });
  it("sends only approved articles to Dzen, with the full text and a link back to the site", () => {
    const full = { ...post, quick_answer: "Запас <30> дней", sections: [{ id: "first", title: "Что проверить", paragraphs: ["Интернет & касса"], table: { headers: ["Услуга", "Цена"], rows: [["Запуск & настройка ПИОТ", "2 500 ₽"]] }, steps: [{ title: "Первое", text: "Связь" }], note: "Не спешите ]]> менять" }] };
    expect(dzenFeed([full], "https://example.com")).not.toContain("<item>");
    const rss = dzenFeed([{ ...full, reviewed: true }], "https://example.com");
    expect(rss).toContain("<category>format-article</category>");
    expect(rss).toContain('<guid isPermaLink="false">masterkass-blog-ofd-test</guid>');
    expect(rss).toContain("<p><b>Запас &lt;30&gt; дней</b></p>");
    expect(rss).toContain('<h2 id="first">Что проверить</h2><p>Интернет &amp; касса</p><ol><li>Первое. Связь</li></ol>');
    expect(rss).toContain("<p><b>Запуск &amp; настройка ПИОТ:</b> 2 500 ₽</p>");
    expect(rss).not.toContain("<table>");
    expect(rss).toContain('<a href="https://example.com/blog/ofd-test">Мастер Касс</a>');
    expect(rss).toContain("<blockquote>Не спешите ]]&gt; менять</blockquote>");
    expect(rss.match(/\]\]>/g)).toHaveLength(1);
  });
});

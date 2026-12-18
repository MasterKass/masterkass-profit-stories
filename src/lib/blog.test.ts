import { describe, expect, it } from "vitest";
import { blogFeed, blogIndexable, blogJsonLd, type BlogPost } from "./blog";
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
});

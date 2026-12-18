import { createFileRoute } from "@tanstack/react-router";
import { readBlogPage } from "@/lib/blog.server";
import { blogFeed } from "@/lib/blog";
import { SITE_URL } from "@/lib/company";
export const Route = createFileRoute("/feed.xml")({
  staticData: { sitemap: false },
  server: { handlers: { GET: async () => {
    const { posts } = await readBlogPage(1, true);
    return new Response(blogFeed(posts, SITE_URL), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  } } },
});

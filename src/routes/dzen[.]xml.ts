import { createFileRoute } from "@tanstack/react-router";
import { readDzenPosts } from "@/lib/blog.server";
import { dzenFeed } from "@/lib/blog";
import { SITE_URL } from "@/lib/company";
// Лента для канала в Дзене: полный текст утверждённых статей. Обычная лента для читателей остаётся на /feed.xml.
export const Route = createFileRoute("/dzen.xml")({
  staticData: { sitemap: false },
  server: { handlers: { GET: async () => new Response(dzenFeed(await readDzenPosts(), SITE_URL), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } }) } },
});

import { createClient } from "@supabase/supabase-js";
import { local, usesLocalDb } from "./staff-db.server";
import { blogPostSchema, blogSummarySchema } from "./blog";

const SUMMARY = "slug,title,excerpt,category,author_name,reviewed,published_at,updated_at,reading_minutes";
// Only public editorial content belongs here. Never use an admin client for these reads.
function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Blog public connection is not configured");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}
export async function readBlogPage(page = 1, reviewedOnly = false) {
  const offset = (page - 1) * 12;
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql`SELECT slug,title,excerpt,category,author_name,reviewed,published_at::text,updated_at::text,reading_minutes
      FROM mk_blog_posts WHERE (${reviewedOnly} = false OR reviewed = true) ORDER BY published_at DESC, slug LIMIT 13 OFFSET ${offset}`;
    return { posts: rows.slice(0, 12).map(r => blogSummarySchema.parse(r)), hasMore: rows.length > 12 };
  }
  // Read in small pages and continue by actual count if the API cap is below 13.
  const rows: unknown[] = [];
  const client = publicClient();
  while (rows.length < 13) {
    let query = client.from("mk_blog_posts").select(SUMMARY).order("published_at", { ascending: false }).order("slug").range(offset + rows.length, offset + 12);
    if (reviewedOnly) query = query.eq("reviewed", true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    rows.push(...data);
  }
  return { posts: rows.slice(0, 12).map(r => blogSummarySchema.parse(r)), hasMore: rows.length > 12 };
}
export async function readBlogPost(slug: string) {
  if (usesLocalDb()) {
    const sql = await local();
    const [row] = await sql`SELECT slug,title,excerpt,category,author_name,reviewed,published_at::text,updated_at::text,reading_minutes,quick_answer,sections,sources FROM mk_blog_posts WHERE slug = ${slug} LIMIT 1`;
    return row ? blogPostSchema.parse(row) : null;
  }
  const { data, error } = await publicClient().from("mk_blog_posts").select(`${SUMMARY},quick_answer,sections,sources`).eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? blogPostSchema.parse(data) : null;
}
/** Утверждённые статьи целиком для ленты Дзена: не больше 30 последних, чтобы ответ оставался небольшим. */
export async function readDzenPosts() {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql`SELECT slug,title,excerpt,category,author_name,reviewed,published_at::text,updated_at::text,reading_minutes,quick_answer,sections,sources
      FROM mk_blog_posts WHERE reviewed = true ORDER BY published_at DESC, slug LIMIT 30`;
    return rows.map(r => blogPostSchema.parse(r));
  }
  const { data, error } = await publicClient().from("mk_blog_posts").select(`${SUMMARY},quick_answer,sections,sources`).eq("reviewed", true).order("published_at", { ascending: false }).order("slug").limit(30);
  if (error) throw new Error(error.message);
  return (data ?? []).map(r => blogPostSchema.parse(r));
}

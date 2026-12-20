import { local, usesLocalDb } from "./staff-db.server";
import type { BlogTopic, TopicStatus } from "./blog-topics";

/** Темы блога общие для владельцев: доступ проверяется в blog-topics.functions.ts, здесь только хранение. */
type Row = { id: number | string; title: string; notes: string; status: string; updated_at: string | Date };
const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const COLS = "id, title, notes, status, updated_at";
const LIMIT = 200;
const toTopic = (r: Row): BlogTopic => ({
  id: Number(r.id), title: r.title, notes: r.notes, status: r.status as TopicStatus, updatedAt: new Date(r.updated_at).toISOString(),
});

export async function listTopics(): Promise<BlogTopic[]> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_blog_topics").select(COLS)
      .order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(LIMIT);
    if (error) throw new Error(error.message);
    return (data ?? []).map(toTopic);
  }
  const sql = await local();
  const rows = await sql<Row[]>`SELECT id, title, notes, status, updated_at FROM mk_blog_topics ORDER BY updated_at DESC, id DESC LIMIT ${LIMIT}`;
  return rows.map(toTopic);
}

export async function addTopic(phone: string, title: string): Promise<BlogTopic> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_blog_topics").insert({ title, created_by_phone: phone }).select(COLS).single();
    if (error) throw new Error(error.message);
    return toTopic(data);
  }
  const sql = await local();
  const [r] = await sql<Row[]>`INSERT INTO mk_blog_topics (title, created_by_phone) VALUES (${title}, ${phone}) RETURNING id, title, notes, status, updated_at`;
  if (!r) throw new Error("Blog topic insert returned no row");
  return toTopic(r);
}

/** null — темы уже нет. */
export async function saveTopic(t: { id: number; title: string; notes: string; status: TopicStatus }): Promise<BlogTopic | null> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_blog_topics")
      .update({ title: t.title, notes: t.notes, status: t.status, updated_at: new Date().toISOString() }).eq("id", t.id).select(COLS).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toTopic(data) : null;
  }
  const sql = await local();
  const [r] = await sql<Row[]>`UPDATE mk_blog_topics SET title = ${t.title}, notes = ${t.notes}, status = ${t.status}, updated_at = now()
    WHERE id = ${t.id} RETURNING id, title, notes, status, updated_at`;
  return r ? toTopic(r) : null;
}

export async function deleteTopic(id: number): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_blog_topics").delete().eq("id", id).select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  const rows = await sql`DELETE FROM mk_blog_topics WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

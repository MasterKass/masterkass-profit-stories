import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { local, usesLocalDb } from "./staff-db.server";
import type { KbChunk } from "./site-ai-kb";

const chunk = z.object({ id: z.string(), topic: z.number(), official: z.boolean(), title: z.string(), source_url: z.string(), part: z.number(), body: z.string() });
const KB_PARTS = 5;

// Открытые инструкции Эвотора: читаем обычным публичным доступом, только через поиск, без привилегированного клиента.
function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Knowledge base connection is not configured");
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

/** Части статей базы знаний, подходящие к вопросу. Сбой поиска не должен ломать разговор: помощник просто ответит без базы. */
export async function searchKb(query: string): Promise<KbChunk[]> {
  if (!query.trim()) return [];
  try {
    if (usesLocalDb()) {
      const sql = await local();
      const rows = await sql`SELECT id, topic, official, title, source_url, part, body FROM mk_kb_search(${query}, ${KB_PARTS})`;
      return z.array(chunk).parse(rows);
    }
    const { data, error } = await publicClient().rpc("mk_kb_search", { q: query, n: KB_PARTS });
    if (error) throw new Error(error.code);
    return z.array(chunk).parse(data);
  } catch (error) {
    console.error("site-ai: knowledge base lookup failed", error instanceof Error ? error.message.slice(0, 80) : "");
    return [];
  }
}

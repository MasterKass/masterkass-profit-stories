import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { linkState, type LinkState } from "./points";
import { local, usesLocalDb } from "./staff-db.server";

export async function pointState(phone: string): Promise<LinkState> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql<{ status: string | null; evotor_user_id: string | null }[]>`SELECT status, evotor_user_id FROM mk_subscriptions WHERE client_phone = ${phone}`;
    return linkState(rows[0] ?? null);
  }
  const { data } = await supabaseAdmin.from("mk_subscriptions").select("status, evotor_user_id").eq("client_phone", phone).maybeSingle();
  return linkState(data);
}

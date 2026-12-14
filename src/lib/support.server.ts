import { Buffer } from "node:buffer";
import { local, usesLocalDb } from "./staff-db.server";
import { initialTaskMaster } from "./task-board";
import { supportDestination, type SupportData } from "./support";
export type SupportPhoto = { name: string; mime: string; bytes: Uint8Array };

/** One transaction and a durable submission key prevent retry duplicates. */
export async function saveSupport(d: SupportData, photo?: SupportPhoto): Promise<string> {
  const destination = supportDestination(d.category);
  const assignee = initialTaskMaster();
  if (!assignee) throw new Error("support_master_missing");
  if (!usesLocalDb()) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("mk_submit_support_category", {
      p_request: d.requestId, p_name: d.name, p_phone: d.phone, p_problem: d.problem, p_assignee: assignee, p_category: d.category,
      ...(photo ? { p_photo_name: photo.name, p_photo_mime: photo.mime, p_photo_base64: Buffer.from(photo.bytes).toString("base64") } : {}),
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error("support_save_failed");
    return String(data);
  }
  const sql = await local();
  return sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${d.phone}))`;
    const [old] = await tx<{ id: number }[]>`SELECT id FROM mk_tasks WHERE support_request_id = ${d.requestId}`;
    if (old) return String(old.id);
    const [count] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM mk_tasks WHERE phone=${d.phone} AND support_request_id IS NOT NULL AND created_at > now()-interval '1 hour'`;
    if ((count?.n ?? 0) >= 5) throw new Error("support_rate_limit");
    const [task] = await tx<{ id: number }[]>`INSERT INTO mk_tasks(kind,title,description,source,phone,name,pipeline,stage,assignee_phone,next_action,next_at,support_request_id,consent_at)
      VALUES (${destination.pipeline === "sales" ? "lead" : "task"},${d.problem === destination.label ? destination.label : `${destination.label}: ${d.problem.slice(0, 100)}`},${d.problem},'Сайт · обращение в сервис',${d.phone},${d.name},${destination.pipeline},${destination.stage},${assignee},'Связаться с клиентом',now()+interval '30 minutes',${d.requestId},now()) RETURNING id`;
    if (!task) throw new Error("support_save_failed");
    await tx`INSERT INTO mk_task_events(task_id,by_phone,by_name,text) VALUES (${task.id},'Система','Система','Клиент самостоятельно отправил обращение в сервис. Согласие на обработку персональных данных получено.')`;
    if (photo) await tx`INSERT INTO mk_task_attachments(task_id,name,mime,size,content,by_phone) VALUES (${task.id},${photo.name},${photo.mime},${photo.bytes.length},decode(${Buffer.from(photo.bytes).toString("base64")},'base64'),'Клиент')`;
    return String(task.id);
  });
}

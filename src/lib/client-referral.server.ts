import { listMasters } from "./task-board.server";
import { loginSecret } from "./session.server";
import { getDisplayName, getLoginRole } from "./employees.server";
import { contactPhoneKey } from "./task-board";
import { matchReferral, openReferral, referralToken, sealReferral, type ClientReferral } from "./client-referral";

const referrerName = async (phone: string) => {
  const key = contactPhoneKey(phone);
  return (await getDisplayName(phone)) ?? (key ? `+7 ${key.slice(1, 4)} ${key.slice(4, 7)}-${key.slice(7, 9)}-${key.slice(9)}` : phone);
};

/** Ссылку на короткий запрос выдаёт мастер, владелец или партнёр; ответственным за задачу становится только мастер. */
export async function makeClientInvitation(phone: string, role: string) {
  const master = (await listMasters()).find((m) => m.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""));
  if (master) return { token: await referralToken(loginSecret(), master.phone), name: master.name, kind: "master" as const };
  if (role !== "partner" && role !== "owner") throw new Error("Invitation is not available for this role");
  return { token: await sealReferral(loginSecret(), role, phone), name: await referrerName(phone), kind: role };
}
export async function resolveClientInvitation(token: string): Promise<ClientReferral> {
  const secret = loginSecret();
  const master = /^[a-f0-9]{64}$/.test(token) ? await matchReferral(secret, token, await listMasters()) : null;
  if (master) return master;
  const sealed = await openReferral(secret, token);
  // Приглашение действует, пока у пригласившего сохраняется тот же доступ.
  if (!sealed || (await getLoginRole(sealed.phone)) !== sealed.kind) throw new Error("Invalid invitation");
  return { phone: sealed.phone, name: await referrerName(sealed.phone), kind: sealed.kind };
}

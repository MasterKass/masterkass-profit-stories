import { listMasters } from "./task-board.server";
import { loginSecret } from "./session.server";
import { matchReferral, referralToken } from "./client-referral";

export async function makeClientInvitation(phone: string) {
  const masters = await listMasters();
  const master = masters.find((m) => m.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""));
  if (!master) throw new Error("Only an active master can invite clients");
  return { token: await referralToken(loginSecret(), master.phone), name: master.name };
}
export async function resolveClientInvitation(token: string) {
  const master = await matchReferral(loginSecret(), token, await listMasters());
  if (!master) throw new Error("Invalid master invitation");
  return master;
}

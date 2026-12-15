/** Opaque, domain-separated invitation: no phone or client data in the URL. */
export type ClientReferral = { phone: string; name: string };
export async function referralToken(secret: string, phone: string): Promise<string> {
  if (!secret) throw new Error("Referral signing is not configured");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, enc.encode(`mk-client-referral-v1|${phone.replace(/\D/g, "")}`));
  return [...new Uint8Array(signed)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function matchReferral(secret: string, token: string, masters: ClientReferral[]): Promise<ClientReferral | null> {
  if (!secret || !/^[a-f0-9]{64}$/.test(token)) return null;
  for (const master of masters) {
    const expected = await referralToken(secret, master.phone);
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
    if (!diff) return master;
  }
  return null;
}
/** Existing source field owns origin metadata; first confirmed referrer wins. */
export function referralFromSource(source: string | null | undefined): ClientReferral | null {
  try {
    const value: unknown = JSON.parse(source ?? "");
    if (!value || typeof value !== "object" || !("referral" in value)) return null;
    const ref = value.referral;
    if (!ref || typeof ref !== "object" || !("phone" in ref) || !("name" in ref)) return null;
    return typeof ref.phone === "string" && /^\+7\d{10}$/.test(ref.phone) && typeof ref.name === "string" ? { phone: ref.phone, name: ref.name } : null;
  } catch { return null; }
}
export const referralSource = (referral: ClientReferral) => JSON.stringify({ kind: "site", referral });
export const mergeReferralSource = (old: string, next: string) => referralFromSource(old) ? old : referralFromSource(next) ? next : old;
export const clientIntakeAllowed = (role: string | undefined) => role !== "engineer" && role !== "owner";

/** Opaque, domain-separated invitation: no phone or client data in the URL. */
export type ReferrerKind = "partner" | "owner";
/** kind is absent for a master: only a master becomes responsible for the client's task. */
export type ClientReferral = { phone: string; name: string; kind?: ReferrerKind };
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

/** People without a master record (partners, owners) get a sealed link: the phone is encrypted, so no registry or schema is needed. */
const SEALED = /^p[A-Za-z0-9_-]{40,200}$/;
export const REFERRAL_TOKEN = /^(?:[a-f0-9]{64}|p[A-Za-z0-9_-]{40,200})$/;
async function sealKeys(secret: string) {
  const digest = (label: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mk-client-referral-v2|${label}|${secret}`));
  return {
    aes: await crypto.subtle.importKey("raw", await digest("enc"), "AES-GCM", false, ["encrypt", "decrypt"]),
    mac: await crypto.subtle.importKey("raw", await digest("iv"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
  };
}
export async function sealReferral(secret: string, kind: ReferrerKind, phone: string): Promise<string> {
  if (!secret) throw new Error("Referral signing is not configured");
  const text = new TextEncoder().encode(`${kind}|${phone.replace(/\D/g, "")}`);
  const { aes, mac } = await sealKeys(secret);
  // Derived IV: one person always gets the same link, so it can be published or printed.
  const iv = new Uint8Array(await crypto.subtle.sign("HMAC", mac, text)).slice(0, 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, text));
  const out = new Uint8Array(12 + body.length);
  out.set(iv); out.set(body, 12);
  return `p${btoa(String.fromCharCode(...out)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
export async function openReferral(secret: string, token: string): Promise<{ kind: ReferrerKind; phone: string } | null> {
  if (!secret || !SEALED.test(token)) return null;
  try {
    const bytes = Uint8Array.from(atob(token.slice(1).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const { aes } = await sealKeys(secret);
    const text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, aes, bytes.slice(12)));
    const [, kind, digits] = /^(partner|owner)\|(7\d{10})$/.exec(text) ?? [];
    return (kind === "partner" || kind === "owner") && digits ? { kind, phone: `+${digits}` } : null;
  } catch { return null; }
}

/** Existing source field owns origin metadata; first confirmed referrer wins. */
export function referralFromSource(source: string | null | undefined): ClientReferral | null {
  try {
    const value: unknown = JSON.parse(source ?? "");
    if (!value || typeof value !== "object" || !("referral" in value)) return null;
    const ref = value.referral;
    if (!ref || typeof ref !== "object" || !("phone" in ref) || !("name" in ref)) return null;
    if (typeof ref.phone !== "string" || !/^\+7\d{10}$/.test(ref.phone) || typeof ref.name !== "string") return null;
    const kind = "kind" in ref && (ref.kind === "partner" || ref.kind === "owner") ? ref.kind : null;
    return { phone: ref.phone, name: ref.name, ...(kind ? { kind } : {}) };
  } catch { return null; }
}
export const referralSource = (referral: ClientReferral) => JSON.stringify({ kind: "site", referral });
export const mergeReferralSource = (old: string, next: string) => referralFromSource(old) ? old : referralFromSource(next) ? next : old;
/** «мастер Денис Иващенко», «партнёр Елена», владелец — только имя. */
export const referrerLabel = (r: ClientReferral) => `${r.kind === "partner" ? "партнёр" : r.kind === "owner" ? "" : "мастер"} ${r.name}`.trim();
export const referralNote = (r: ClientReferral) => `По персональной ссылке${r.kind === "partner" ? " партнёра" : r.kind === "owner" ? "" : " мастера"}: ${r.name}.`;
/** Staff never submit for a client; a partner may ask for service himself, but not through an invitation link. */
export const clientIntakeAllowed = (role: string | undefined, invited = false) => role !== "engineer" && role !== "owner" && !(invited && role === "partner");

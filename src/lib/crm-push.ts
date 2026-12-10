import { z } from "zod";

// Only browser push providers: arbitrary URLs would turn delivery into SSRF.
export function validPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (url.hostname === "fcm.googleapis.com" || url.hostname === "updates.push.services.mozilla.com" || url.hostname === "web.push.apple.com" || url.hostname.endsWith(".push.apple.com"));
  } catch { return false; }
}
export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(validPushEndpoint),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}$/), auth: z.string().regex(/^[\w-]{22}$/) }),
});
export const pushEndpointSchema = z.object({ endpoint: z.string().max(2048).refine(validPushEndpoint) });
export const taskPushUrl = (id: string) => `/engineer?task=${encodeURIComponent(id)}`;
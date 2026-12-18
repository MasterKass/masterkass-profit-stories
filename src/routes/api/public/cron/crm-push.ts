import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

export const Route = createFileRoute("/api/public/cron/crm-push")({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const secret = process.env["CRON_SECRET"];
    const provided = request.headers.get("authorization") ?? "";
    if (!secret) return new Response("Unavailable", { status: 503 });
    const expected = Buffer.from(`Bearer ${secret}`), actual = Buffer.from(provided);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return new Response("Unauthorized", { status: 401 });
    const { deliverTaskPush } = await import("@/lib/crm-push.server");
    const result = await deliverTaskPush();
    return Response.json(result, { status: result.ok ? 200 : 503 });
  } } },
});
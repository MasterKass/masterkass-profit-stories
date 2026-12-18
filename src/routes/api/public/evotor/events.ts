import { createFileRoute } from "@tanstack/react-router";

// «События установки/удаления приложения» и «Токен приложения» от Эвотора.
// Формат события: { type: "ApplicationInstalled" | "ApplicationUninstalled", data: { userId } };
// токен пользователя: { userId, token } — хранится только на сервере.
export const Route = createFileRoute("/api/public/evotor/events")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkToken } = await import("@/lib/mk-bonus");
        if (!checkToken(request)) return new Response("Unauthorized", { status: 401 });
        let b: any; try { b = await request.json(); } catch { return new Response("Bad JSON", { status: 400 }); }
        const userId = String(b?.data?.userId ?? b?.userId ?? "").slice(0, 100);
        if (!userId) return new Response("Bad request", { status: 400 });
        const { saveAccountEvent } = await import("@/lib/evotor-accounts.server");
        const type = typeof b?.type === "string" ? b.type : undefined;
        const token = typeof b?.token === "string" ? b.token.slice(0, 500) : undefined;
        if (!(await saveAccountEvent({ userId, type, token }))) return new Response("Error", { status: 500 });
        return Response.json({ ok: true });
      },
    },
  },
});

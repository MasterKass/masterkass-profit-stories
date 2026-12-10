// Messaging only: never cache pages or application bundles.
self.addEventListener("push", (event) => {
  let data;
  try { data = event.data?.json(); } catch { return; }
  if (!data || typeof data.url !== "string" || !/^\/engineer\?task=[0-9]+$/.test(data.url)) return;
  event.waitUntil(self.registration.showNotification("Мастер Касс · CRM", {
    body: typeof data.body === "string" ? data.body : "Новая задача в CRM",
    tag: data.tag, data: { url: data.url },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.url;
  if (typeof path !== "string" || !/^\/engineer\?task=[0-9]+$/.test(path)) return;
  const url = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && "navigate" in client) {
        await client.navigate(url); return client.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});
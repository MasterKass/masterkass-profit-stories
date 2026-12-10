import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCrmPushState, getPushConfig, subscribeCrmPush, unsubscribeCrmPush } from "@/lib/crm-push.functions";

export function CrmPushSettings() {
  const config = useServerFn(getPushConfig), subscribe = useServerFn(subscribeCrmPush), unsubscribe = useServerFn(unsubscribeCrmPush);
  const state = useServerFn(getCrmPushState);
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const available = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(available);
    if (!available) { setMessage("Этот браузер не поддерживает push. На iPhone откройте сайт с главного экрана."); return; }
    void navigator.serviceWorker.getRegistration("/").then(async (r) => {
      const subscription = await r?.pushManager.getSubscription();
      if (subscription) setActive((await state({ data: { endpoint: subscription.endpoint } })).active);
    }).catch(() => {});
  }, []);
  const toggle = async () => {
    setBusy(true); setMessage("");
    try {
      if (window.top !== window.self) { setMessage("Откройте сайт отдельной вкладкой, чтобы подключить уведомления телефона."); return; }
      if (active) {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          const result = await unsubscribe({ data: { endpoint: subscription.endpoint } });
          if (!result.ok) throw new Error("Не удалось отключить уведомления. Войдите заново.");
          await subscription.unsubscribe();
        }
        setActive(false); return;
      }
      // Request synchronously from the user's tap (required by Safari).
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setMessage("Разрешите уведомления для сайта в настройках браузера."); return; }
      const result = await config();
      if (!result.publicKey) { setMessage(result.error ?? "Push пока недоступны."); return; }
      const bytes = Uint8Array.from(atob(result.publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      await navigator.serviceWorker.register("/crm-push-sw.js", { scope: "/" });
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      const saved = await subscribe({ data: subscription.toJSON() });
      if (!saved.ok) { setMessage(saved.error ?? "Не удалось подключить телефон."); return; }
      setActive(true);
    } catch { setMessage("Не удалось подключить push. Проверьте разрешения и попробуйте снова."); }
    finally { setBusy(false); }
  };
  return <div className="mt-3">
    <Button variant="outline" size="sm" disabled={busy || !supported} onClick={() => void toggle()}>{active ? <BellOff /> : <BellRing />}{busy ? "Подключаем…" : active ? "Отключить push на этом телефоне" : "Включить push на телефоне"}</Button>
    {message && <p role="status" className="mt-2 text-sm text-muted-foreground">{message}</p>}
  </div>;
}
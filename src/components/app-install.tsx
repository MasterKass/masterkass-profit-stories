import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download, Smartphone } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { installPlatform } from "@/lib/app-install";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type InstallState = { prompt: InstallPrompt | null; installed: boolean; platform: "ios" | "other" };
const InstallContext = createContext<InstallState>({ prompt: null, installed: false, platform: "other" });

/** Capture the browser offer before the successful-request block mounts. */
export function AppInstallProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InstallState>({ prompt: null, installed: false, platform: "other" });
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const platform = installPlatform(navigator.userAgent, navigator.maxTouchPoints);
    const sync = () => setState((prev) => ({ ...prev, platform, installed: standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true }));
    const offer = (event: Event) => {
      if (!("prompt" in event) || !("userChoice" in event)) return;
      event.preventDefault();
      setState((prev) => ({ ...prev, prompt: event as InstallPrompt }));
    };
    const installed = () => setState((prev) => ({ ...prev, installed: true, prompt: null }));
    sync();
    standalone.addEventListener("change", sync);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    return () => {
      standalone.removeEventListener("change", sync);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return <InstallContext.Provider value={state}>{children}</InstallContext.Provider>;
}

export function AppInstall({ description = 'Следите за статусом ремонта, вызывайте мастера в один клик, установите приложение "МастерКасс" на телефон.' }: { description?: string }) {
  const { prompt, installed, platform } = useContext(InstallContext);
  const [instructions, setInstructions] = useState(false);
  const [usedPrompt, setUsedPrompt] = useState<InstallPrompt | null>(null);
  const [busy, setBusy] = useState(false);
  const install = async () => {
    setInstructions(true);
    if (!prompt || prompt === usedPrompt || busy) return;
    setBusy(true);
    setUsedPrompt(prompt);
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { /* Manual instructions remain available if the browser refuses. */ }
    finally { setBusy(false); }
  };
  if (installed) return null;
  const ios = platform === "ios";
  return <section className="mk-card mk-acc-block mk-app-install" aria-label="Установка приложения">
    <div className="mk-app-install-head"><span className="mk-app-install-mark"><BrandMark size={44} /></span><div className="min-w-0"><p className="mk-app-install-eyebrow"><Smartphone size={14} aria-hidden="true" />Всегда под рукой</p><h2>МастерКасс на вашем телефоне</h2></div></div>
    <p className="mk-app-install-copy">{description}</p>
    <button type="button" className="mk-onb-btn mk-app-install-button" onClick={() => void install()} disabled={busy} aria-expanded={instructions}><Download size={18} aria-hidden="true" />{busy ? "Открываем установку…" : "Установить приложение"}</button>
    {instructions && <div className="mk-app-install-guide">
      <p className="mk-app-install-guide-title">{ios ? "На iPhone" : "На Android"}</p>
      {ios ? <ol><li>Откройте эту страницу в Safari.</li><li>Нажмите «Поделиться» → «На экран „Домой“».</li><li>Нажмите «Добавить».</li></ol> : <ol><li>Нажмите три точки для вызова меню браузера — внизу или вверху экрана.</li><li>Выберите «Добавить ярлык на рабочий стол» или «Установить приложение».</li><li>Нажмите «Добавить» и разрешите создание ярлыка, если телефон запросит.</li></ol>}
      <details><summary>{ios ? "Инструкция для Android" : "Инструкция для iPhone"}</summary>{ios ? <p>Три точки в меню браузера → «Добавить ярлык на рабочий стол» или «Установить приложение» → «Добавить».</p> : <p>Откройте страницу в Safari → «Поделиться» → «На экран „Домой“» → «Добавить».</p>}</details>
      <p className="mk-app-install-note">Если ссылка открылась внутри мессенджера, откройте её в браузере телефона. Способ установки зависит от браузера.</p>
    </div>}
    <p className="mk-app-install-note">Для просмотра обращений войдите по тому же телефону, который указали в заявке. Установка не заменяет вход.</p>
  </section>;
}
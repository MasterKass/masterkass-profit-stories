import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download, ExternalLink, Feather, Smartphone } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { chromeInstallLink, installMode, shortcutBrowserName, type InstallMode } from "@/lib/app-install";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
/** `chrome` is the one-tap link to Chrome, set only where the current browser saves a mere shortcut. */
type InstallState = { prompt: InstallPrompt | null; installed: boolean; mode: InstallMode; browser: string; chrome: string | null };
const INITIAL: InstallState = { prompt: null, installed: false, mode: "other", browser: "", chrome: null };
const InstallContext = createContext<InstallState>(INITIAL);

/** Capture the browser offer before the successful-request block mounts. */
export function AppInstallProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InstallState>(INITIAL);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const mode = installMode(navigator.userAgent, navigator.maxTouchPoints);
    const browser = shortcutBrowserName(navigator.userAgent);
    const chrome = mode === "handoff" ? chromeInstallLink(window.location.host) : null;
    const sync = () => setState((prev) => ({ ...prev, mode, browser, chrome, installed: standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true }));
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
  const { prompt, installed, mode, browser, chrome } = useContext(InstallContext);
  const [instructions, setInstructions] = useState(false);
  const [usedPrompt, setUsedPrompt] = useState<InstallPrompt | null>(null);
  const [busy, setBusy] = useState(false);
  const install = async () => {
    // The phone's own dialog installs in one tap; steps appear only when it is unavailable or declined.
    if (!prompt || prompt === usedPrompt) { setInstructions(true); return; }
    if (busy) return;
    setBusy(true);
    setUsedPrompt(prompt);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome !== "accepted") setInstructions(true);
    }
    catch { setInstructions(true); }
    finally { setBusy(false); }
  };
  if (installed) return null;
  const ios = mode === "ios";
  return <section className="mk-card mk-acc-block mk-app-install" aria-label="Установка приложения">
    <div className="mk-app-install-head"><span className="mk-app-install-mark"><BrandMark size={44} /></span><div className="min-w-0"><p className="mk-app-install-eyebrow"><Smartphone size={14} aria-hidden="true" />Всегда под рукой</p><h2>МастерКасс на вашем телефоне</h2></div></div>
    <p className="mk-app-install-copy">{description}</p>
    <p className="mk-app-install-weight"><Feather size={14} aria-hidden="true" />Весит меньше 2 МБ — легче одной фотографии. Не занимает память, не сажает батарею в фоне и открывается мгновенно.</p>
    {chrome ? <>
      <a href={chrome} className="mk-onb-btn mk-app-install-button"><ExternalLink size={18} aria-hidden="true" />Открыть в Chrome и установить</a>
      <p className="mk-app-install-note">{browser} сохраняет только ярлык, который открывает сайт во вкладке. В Chrome МастерКасс ставится как приложение: откроется страница установки, останется нажать «Установить».</p>
      <details className="mk-app-install-alt"><summary>Chrome не открылся</summary><p>Откройте адрес <b>мастеркасс.рф/install</b> в Chrome или в браузере «Интернет» от Samsung и нажмите «Установить приложение».</p></details>
    </> : <button type="button" className="mk-onb-btn mk-app-install-button" onClick={() => void install()} disabled={busy} aria-expanded={instructions}><Download size={18} aria-hidden="true" />{busy ? "Открываем установку…" : "Установить приложение"}</button>}
    {instructions && !chrome && <div className="mk-app-install-guide">
      <p className="mk-app-install-guide-title">{ios ? "На iPhone" : "На Android"}</p>
      {ios ? <ol><li>Откройте эту страницу в Safari.</li><li>Нажмите «Поделиться» → «На экран „Домой“».</li><li>Нажмите «Добавить».</li></ol> : <ol><li>Нажмите три точки для вызова меню браузера — внизу или вверху экрана.</li><li>Выберите «Установить приложение» или «Добавить на главный экран».</li><li>Нажмите «Установить».</li></ol>}
      <details><summary>{ios ? "Инструкция для Android" : "Инструкция для iPhone"}</summary>{ios ? <p>Три точки в меню браузера → «Установить приложение» или «Добавить на главный экран» → «Установить».</p> : <p>Откройте страницу в Safari → «Поделиться» → «На экран „Домой“» → «Добавить».</p>}</details>
      <p className="mk-app-install-note">Если ссылка открылась внутри мессенджера, откройте её в браузере телефона: на Android — в Chrome, на iPhone — в Safari.</p>
    </div>}
    <p className="mk-app-install-note">Для просмотра обращений войдите по тому же телефону, который указали в заявке. Установка не заменяет вход.</p>
  </section>;
}
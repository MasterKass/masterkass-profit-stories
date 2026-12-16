/** iPadOS may identify itself as a Mac, but still has multiple touch points. */
export function installPlatform(userAgent: string, maxTouchPoints: number): "ios" | "other" {
  return /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) ? "ios" : "other";
}

/** Page that only offers the installation; it is where the Chrome handoff lands. */
export const INSTALL_PATH = "/install";

/**
 * Android browsers that can only save a shortcut opening a browser tab:
 * Yandex Browser and the built-in browsers of messengers and social apps.
 */
const SHORTCUT_ONLY = /YaBrowser|YaApp|; wv\)|Instagram|FBAN|FBAV|VKAndroidApp|OKApp|Telegram/i;

export type InstallMode = "ios" | "handoff" | "android" | "other";

/** How the phone can install the app: natively, or only after a handoff to Chrome. */
export function installMode(userAgent: string, maxTouchPoints: number): InstallMode {
  if (installPlatform(userAgent, maxTouchPoints) === "ios") return "ios";
  if (!/Android/i.test(userAgent)) return "other";
  return SHORTCUT_ONLY.test(userAgent) ? "handoff" : "android";
}

/** Name shown to the client when the current browser cannot install the app. */
export function shortcutBrowserName(userAgent: string): string {
  return /YaBrowser|YaApp/i.test(userAgent) ? "Яндекс Браузер" : "Этот браузер";
}

/**
 * One-tap link that opens the installation page in Chrome on Android.
 * Without Chrome the phone opens the same page in the current browser instead.
 */
export function chromeInstallLink(host: string): string {
  const fallback = encodeURIComponent(`https://${host}${INSTALL_PATH}`);
  return `intent://${host}${INSTALL_PATH}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

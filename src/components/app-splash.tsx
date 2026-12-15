import { useRouter } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";

import { BRAND_FACETS, BRAND_OUTLINE } from "./brand-mark";
import { SPLASH_MAX_MS, splashCanLeave } from "../lib/app-splash";

/**
 * Runs before the first paint: the splash plays once per app launch, so a
 * reload inside the installed app does not replay it. Android draws its own
 * static launch logo first, so there the mark starts already lit and only
 * shimmers, continuing that logo instead of restarting from grey.
 */
export const APP_SPLASH_SCRIPT =
  "try{var d=document.documentElement;if(/Android/i.test(navigator.userAgent))d.classList.add('mk-splash-lit');if(sessionStorage.getItem('mk-splash'))d.classList.add('mk-splash-seen');else sessionStorage.setItem('mk-splash','1')}catch(e){}";

/**
 * Launch splash of the installed app: the hexagon lights its facets one by
 * one and keeps shimmering until the opened screen is loaded, then dissolves.
 * CSS shows it only in standalone display mode, so the site in a regular
 * browser tab never gets it.
 */
export function AppSplash() {
  const router = useRouter();
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const visible =
      window.matchMedia("(display-mode: standalone)").matches &&
      !document.documentElement.classList.contains("mk-splash-seen") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!visible) {
      setGone(true);
      return;
    }

    let fontsReady = false;
    void document.fonts.ready.then(() => {
      fontsReady = true;
    });
    // Screens also load data outside the router (task board, calendar), so
    // count every request in flight while the splash is up.
    let inFlight = 0;
    const nativeFetch = window.fetch;
    const countingFetch: typeof window.fetch = (...args) => {
      inFlight += 1;
      return nativeFetch.apply(window, args).finally(() => {
        inFlight -= 1;
      });
    };
    window.fetch = countingFetch;
    const restoreFetch = () => {
      if (window.fetch === countingFetch) window.fetch = nativeFetch;
    };
    const leave = () => {
      restoreFetch();
      setLeaving(true);
    };
    let calm = 0;
    const timer = window.setInterval(() => {
      const quiet =
        fontsReady &&
        document.readyState === "complete" &&
        router.state.status === "idle" &&
        !router.state.isLoading &&
        router.options.context.queryClient.isFetching() === 0 &&
        inFlight === 0;
      calm = quiet ? calm + 1 : 0;
      if (splashCanLeave(performance.now(), calm)) {
        window.clearInterval(timer);
        leave();
      }
    }, 100);
    // Never trap the user behind the splash if a request hangs.
    const cap = window.setTimeout(leave, SPLASH_MAX_MS);
    return () => {
      restoreFetch();
      window.clearInterval(timer);
      window.clearTimeout(cap);
    };
  }, [router]);

  if (gone) return null;

  return (
    <div
      className={leaving ? "mk-splash mk-splash-leave" : "mk-splash"}
      aria-hidden="true"
      data-testid="app-splash"
      onAnimationEnd={(e) => {
        if (e.animationName === "mk-splash-out" || e.animationName === "mk-splash-leave") setGone(true);
      }}
    >
      <svg className="mk-splash-mark" viewBox="0 0 32 32">
        {BRAND_FACETS.map(([pts, color], i) => (
          <polygon
            key={pts}
            points={`16,16 ${pts}`}
            style={{ "--mk-facet": color, "--mk-facet-i": i } as CSSProperties}
          />
        ))}
        <path d={BRAND_OUTLINE} />
      </svg>
    </div>
  );
}

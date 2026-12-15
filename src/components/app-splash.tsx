import { useEffect, useState, type CSSProperties } from "react";

import { BRAND_FACETS, BRAND_OUTLINE } from "./brand-mark";

/**
 * Runs before the first paint: the splash plays once per app launch, so a
 * reload inside the installed app does not replay it.
 */
export const APP_SPLASH_SCRIPT =
  "try{if(sessionStorage.getItem('mk-splash'))document.documentElement.classList.add('mk-splash-seen');else sessionStorage.setItem('mk-splash','1')}catch(e){}";

/**
 * Launch splash of the installed app: the hexagon lights its facets one by
 * one. CSS shows it only in standalone display mode, so the site in a regular
 * browser tab never gets it.
 */
export function AppSplash() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const visible =
      window.matchMedia("(display-mode: standalone)").matches &&
      !document.documentElement.classList.contains("mk-splash-seen") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!visible) setGone(true);
  }, []);

  if (gone) return null;

  return (
    <div
      className="mk-splash"
      aria-hidden="true"
      data-testid="app-splash"
      onAnimationEnd={(e) => {
        if (e.animationName === "mk-splash-out") setGone(true);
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
      <span className="mk-splash-name">Мастер Касс</span>
    </div>
  );
}

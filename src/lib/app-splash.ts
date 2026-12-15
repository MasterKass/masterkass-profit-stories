/** Shortest splash: long enough for every facet to light up softly. */
export const SPLASH_MIN_MS = 2200;
/** Longest splash: a hung request must not hide the app forever. */
export const SPLASH_MAX_MS = 9000;
/** Consecutive 100 ms checks with nothing loading before the splash leaves. */
export const SPLASH_CALM_TICKS = 3;

/**
 * The splash leaves only after its animation had time to play and the opened
 * screen stayed fully loaded for a moment, so no blank screen follows it.
 */
export function splashCanLeave(elapsedMs: number, calmTicks: number): boolean {
  if (elapsedMs >= SPLASH_MAX_MS) return true;
  return elapsedMs >= SPLASH_MIN_MS && calmTicks >= SPLASH_CALM_TICKS;
}

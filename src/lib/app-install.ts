/** iPadOS may identify itself as a Mac, but still has multiple touch points. */
export function installPlatform(userAgent: string, maxTouchPoints: number): "ios" | "other" {
  return /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) ? "ios" : "other";
}
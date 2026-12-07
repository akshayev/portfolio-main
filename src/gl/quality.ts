/** 0 = no 3D (static fallback), 1 = phone / mid, 2 = desktop / high. Kept tiny: it ships in the first chunk. */
export type Tier = 0 | 1 | 2;

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function qualityTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 0;
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 4;
  if (mem <= 2 || cores <= 2) return 0;
  const phone = matchMedia("(pointer: coarse)").matches || innerWidth < 821;
  if (phone || mem <= 4 || cores <= 4) return 1;
  return 2;
}

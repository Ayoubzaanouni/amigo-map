/** Seuil sous lequel la batterie est signalée comme faible (identique au serveur). */
export const LOW_BATTERY_THRESHOLD = 15;

export interface BatteryInfo {
  label: string;
  low: boolean;
}

/** « Batterie 54 % », « En charge · 80 % » ; null si inconnue. */
export function describeBattery(
  level: number | null,
  charging: boolean | null,
): BatteryInfo | null {
  if (level === null || level < 0 || level > 100) return null;
  if (charging) return { label: `En charge · ${level} %`, low: false };
  const low = level <= LOW_BATTERY_THRESHOLD;
  return { label: `Batterie ${level} %`, low };
}

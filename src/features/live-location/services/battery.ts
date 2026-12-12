/** Seuil sous lequel la batterie est signalée comme faible (identique au serveur). */
export const LOW_BATTERY_THRESHOLD = 15;

export interface BatteryInfo {
  label: string;
  low: boolean;
}

/** « 🔋 54 % », « ⚡ 80 % · en charge », « 🪫 12 % » ; null si inconnue. */
export function describeBattery(
  level: number | null,
  charging: boolean | null,
): BatteryInfo | null {
  if (level === null || level < 0 || level > 100) return null;
  if (charging) return { label: `⚡ ${level} % · en charge`, low: false };
  const low = level <= LOW_BATTERY_THRESHOLD;
  return { label: `${low ? '🪫' : '🔋'} ${level} %`, low };
}

/**
 * Calcule les initiales (2 lettres max) à afficher dans un avatar sans photo.
 * « Marie Curie » → « MC », « léa » → « L », « » → « ? ».
 */
export function getInitials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '?';
  }
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

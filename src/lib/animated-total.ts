export function interpolateKopecks(
  from: number,
  to: number,
  progress: number,
): number {
  const clamped = Math.min(1, Math.max(0, progress));
  return Math.round(from + (to - from) * clamped);
}

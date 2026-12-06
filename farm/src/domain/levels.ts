/** Level from cumulative XP via threshold lookup (index 0 = level 1). XP keeps accruing past the cap. */
export function levelForXp(xp: number, thresholds: readonly number[]): number {
  let level = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (xp >= thresholds[i]!) level = i + 1;
    else break;
  }
  return level;
}

/** Progress inside the current level, for the XP bar. */
export function levelProgress(xp: number, thresholds: readonly number[]): { level: number; into: number; needed: number | null } {
  const level = levelForXp(xp, thresholds);
  const start = thresholds[level - 1] ?? 0;
  const next = thresholds[level];
  return { level, into: xp - start, needed: next === undefined ? null : next - start };
}

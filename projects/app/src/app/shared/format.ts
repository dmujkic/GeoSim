const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** '1948-06' → 'June 1948' */
export function formatYearMonth(ym: string): string {
  const [year, month] = ym.split('-');
  return `${MONTHS[Number(month) - 1] ?? ''} ${year ?? ''}`.trim();
}

/** +5, -3, 0 */
export function formatDelta(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

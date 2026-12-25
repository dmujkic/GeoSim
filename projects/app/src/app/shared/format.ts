import { t } from '../i18n/language';

/** '1948-06' → 'June 1948' */
export function formatYearMonth(ym: string): string {
  const [year = '', month] = ym.split('-');
  return t().month(t().months[Number(month) - 1] ?? '', year).trim();
}

/** As it stands after "in": '1948-06' → 'June 1948', in Croatian 'lipnju 1948.' */
export function inYearMonth(ym: string): string {
  const [year = '', month] = ym.split('-');
  return t().inMonth(Number(month) - 1, year);
}

/** +5, -3, 0 */
export function formatDelta(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

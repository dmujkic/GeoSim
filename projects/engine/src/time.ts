export type YearMonth = string;

const YM = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isYearMonth(v: string): boolean {
  return YM.test(v);
}

export function toIndex(ym: YearMonth): number {
  const m = YM.exec(ym);
  if (!m) throw new Error(`Invalid year-month: "${ym}"`);
  return Number(m[1]) * 12 + Number(m[2]) - 1;
}

export function fromIndex(i: number): YearMonth {
  const year = Math.floor(i / 12);
  const month = (i % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  return fromIndex(toIndex(ym) + n);
}

export function compareYM(a: YearMonth, b: YearMonth): number {
  return toIndex(a) - toIndex(b);
}

export function parseDuration(d: string): number {
  const m = /^(\d+)(m|y)$/.exec(d);
  if (!m) throw new Error(`Invalid duration: "${d}"`);
  return m[2] === 'y' ? Number(m[1]) * 12 : Number(m[1]);
}

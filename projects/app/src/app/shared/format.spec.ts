import { formatDelta, formatYearMonth } from './format';

describe('formatYearMonth', () => {
  it('formats a year-month for players', () => {
    expect(formatYearMonth('1948-06')).toBe('June 1948');
    expect(formatYearMonth('1945-09')).toBe('September 1945');
  });
});

describe('formatDelta', () => {
  it('always shows the sign of a change', () => {
    expect(formatDelta(5)).toBe('+5');
    expect(formatDelta(-3)).toBe('-3');
    expect(formatDelta(0)).toBe('0');
  });
});

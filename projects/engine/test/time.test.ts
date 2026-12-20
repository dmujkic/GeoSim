import { describe, it, expect } from 'vitest';
import { isYearMonth, toIndex, fromIndex, addMonths, compareYM, parseDuration } from '../src/time';

describe('time', () => {
  it('validates year-month strings', () => {
    expect(isYearMonth('1948-06')).toBe(true);
    expect(isYearMonth('1948-13')).toBe(false);
    expect(isYearMonth('1948-6')).toBe(false);
  });

  it('round-trips through month indexes', () => {
    expect(fromIndex(toIndex('1948-06'))).toBe('1948-06');
    expect(toIndex('1948-01') - toIndex('1947-12')).toBe(1);
  });

  it('throws on invalid input', () => {
    expect(() => toIndex('June 1948')).toThrow('Invalid year-month: "June 1948"');
  });

  it('adds months across years', () => {
    expect(addMonths('1948-11', 3)).toBe('1949-02');
    expect(addMonths('1948-01', -1)).toBe('1947-12');
  });

  it('compares dates', () => {
    expect(compareYM('1948-01', '1948-02')).toBeLessThan(0);
    expect(compareYM('1949-01', '1948-12')).toBeGreaterThan(0);
    expect(compareYM('1948-05', '1948-05')).toBe(0);
  });

  it('parses durations in months or years', () => {
    expect(parseDuration('12m')).toBe(12);
    expect(parseDuration('2y')).toBe(24);
    expect(() => parseDuration('12d')).toThrow('Invalid duration: "12d"');
  });
});

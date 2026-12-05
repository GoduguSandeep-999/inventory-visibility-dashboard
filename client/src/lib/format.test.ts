/**
 * lib/format.test.ts
 * Formatting rules: Indian number grouping, compact rupees, signed values, relative time.
 */
import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDaysOfCover,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  formatSignedNumber,
} from './format';

describe('format helpers', () => {
  it('uses Indian digit grouping', () => {
    expect(formatNumber(1234567)).toBe('12,34,567');
    expect(formatCurrency(1234567)).toBe('₹12,34,567');
  });

  it('compacts rupees into Cr / L / K', () => {
    expect(formatCurrencyCompact(15_556_237)).toBe('₹1.56 Cr');
    expect(formatCurrencyCompact(420_000)).toBe('₹4.2 L');
    expect(formatCurrencyCompact(12_500)).toBe('₹12.5K');
    expect(formatCurrencyCompact(950)).toBe('₹950');
    expect(formatCurrencyCompact(-250_000)).toBe('−₹2.5 L');
  });

  it('signs changes with + and a true minus sign', () => {
    expect(formatPercent(12.5, true)).toBe('+12.5%');
    expect(formatPercent(-3, true)).toBe('−3%');
    expect(formatPercent(0, true)).toBe('0%');
    expect(formatSignedNumber(12)).toBe('+12');
    expect(formatSignedNumber(-1500)).toBe('−1,500');
  });

  it('formats days of cover, including "no recent sales"', () => {
    expect(formatDaysOfCover(4.25)).toBe('4.3 days');
    expect(formatDaysOfCover(1)).toBe('1 day');
    expect(formatDaysOfCover(null)).toBe('No recent sales');
  });

  it('formats relative times', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    expect(formatRelativeTime('2026-12-05T11:59:45Z', now)).toBe('just now');
    expect(formatRelativeTime('2026-12-05T11:30:00Z', now)).toBe('30 min ago');
    expect(formatRelativeTime('2026-12-05T09:00:00Z', now)).toBe('3 h ago');
    expect(formatRelativeTime('2026-12-03T12:00:00Z', now)).toBe('2 days ago');
  });
});

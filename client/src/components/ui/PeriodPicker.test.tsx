/**
 * components/ui/PeriodPicker.test.tsx  (Phase 2, FR-19)
 * Presets, the Custom range, and the validation rules for custom dates.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Period } from '../../api/products';
import { localDayKey, PeriodPicker, periodDays, periodLabel, validateRange } from './PeriodPicker';

const NOW = new Date(2026, 11, 18, 12);

describe('validateRange', () => {
  it('accepts a valid range and explains every problem', () => {
    expect(validateRange('2026-11-01', '2026-11-30', 90, NOW)).toBeNull();
    expect(validateRange('2026-11-30', '2026-11-01', 90, NOW)).toMatch(/on or before/);
    expect(validateRange('2026-12-01', '2026-12-19', 90, NOW)).toMatch(/future/);
    expect(validateRange('2026-08-01', '2026-08-10', 90, NOW)).toMatch(/at most 90 days back/);
    expect(validateRange('', '2026-12-01', 90, NOW)).toMatch(/both dates/);
  });

  it('labels and counts periods', () => {
    expect(periodLabel(30)).toBe('last 30 days');
    expect(periodDays({ from: '2026-11-01', to: '2026-11-30' })).toBe(30);
    expect(periodDays(60)).toBe(60);
  });
});

function Harness({ onChange }: { onChange: (p: Period) => void }) {
  const [value, setValue] = useState<Period>(90);
  return (
    <PeriodPicker
      label="Trend range"
      value={value}
      presets={[30, 60, 90]}
      maxLookbackDays={180}
      onChange={(p) => {
        setValue(p);
        onChange(p);
      }}
    />
  );
}

describe('PeriodPicker', () => {
  it('switches presets, then applies a valid custom range and rejects an invalid one', async () => {
    const seen: Period[] = [];
    render(<Harness onChange={(p) => seen.push(p)} />);

    await userEvent.click(screen.getByRole('radio', { name: '30d' }));
    expect(seen.at(-1)).toBe(30);

    await userEvent.click(screen.getByRole('radio', { name: 'Custom' }));
    expect(screen.getByRole('radio', { name: 'Custom' })).toHaveAttribute('aria-checked', 'true');
    const last = seen.at(-1) as { from: string; to: string };
    expect(last.to).toBe(localDayKey(new Date()));

    const to = screen.getByLabelText('To');
    await userEvent.clear(to);
    await userEvent.type(to, '2000-01-01');
    expect(await screen.findByRole('alert')).toHaveTextContent(/on or before/);
    expect(to).toHaveAttribute('aria-invalid', 'true');
    expect(seen.at(-1)).toEqual(last); // nothing applied while invalid
  });
});

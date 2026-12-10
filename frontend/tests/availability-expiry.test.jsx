import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useSlotClock } from '../src/state/useSlotClock';
import { clinicDate, isBookableSlot } from '../src/utils/availability';

afterEach(() => vi.useRealTimers());
it('expires an already-loaded slot at its exact clinic-time instant', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-09T19:19:59Z'));
  const slot = { startsAt: '2026-12-10T00:50:00+05:30' };
  const { result, unmount } = renderHook(() => isBookableSlot(slot, useSlotClock([slot])));
  expect(result.current).toBe(true);
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current).toBe(false);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
it('uses absolute time for yesterday, today, noon, midnight and tomorrow', () => {
  const now = Date.parse('2026-12-10T12:00:00+05:30');
  for (const time of ['2026-12-09T12:00:00+05:30', '2026-12-10T00:00:00+05:30', '2026-12-10T12:00:00+05:30']) {
    expect(isBookableSlot({ startsAt: time }, now)).toBe(false);
  }
  for (const time of ['2026-12-10T06:31:00Z', '2026-12-11T00:00:00+05:30']) {
    expect(isBookableSlot({ startsAt: time }, now)).toBe(true);
  }
  for (const flags of [{ isBooked: true }, { started: true }, { status: 'cancelled' }]) {
    expect(isBookableSlot({ startsAt: '2026-12-11T00:00:00+05:30', ...flags }, now)).toBe(false);
  }
});

it('uses the configured clinic calendar day even when UTC is still yesterday', () => {
  const now = Date.parse('2026-12-09T20:00:00Z');
  expect(clinicDate([], now)).toBe('2026-12-10');
  expect(clinicDate([{ clinicTimeZone: 'America/New_York' }], now)).toBe('2026-12-09');
});

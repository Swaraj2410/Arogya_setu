import React from 'react';
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LocaleProvider } from '../src/state/LocaleContext';
import VillageScheduleCard from '../src/components/VillageScheduleCard';

const slot = (extra) => ({
  id: 1, doctorId: 2, availableDate: '2026-12-10', startTime: '00:50', endTime: '01:44', status: 'available',
  state: 'Maharashtra', district: 'Bhandara', taluka: 'Sakoli', village: 'Sakoli', isBooked: false,
  Doctor: { name: 'Doc1', specialization: { name: 'General Medicine' } }, ...extra
});
const wrap = (ui) => render(<LocaleProvider>{ui}</LocaleProvider>);

it('a visit that has already started cannot be booked', () => {
  wrap(<VillageScheduleCard slot={slot({ started: true })} onBook={vi.fn()} />);
  expect(screen.getByText('Visit started')).toBeInTheDocument();
  expect(screen.queryByText('Available')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /book appointment/i })).toBeDisabled();
});

it('an upcoming open visit stays bookable', () => {
  wrap(<VillageScheduleCard slot={slot({ started: false })} onBook={vi.fn()} />);
  expect(screen.getByText('Available')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /book appointment/i })).toBeEnabled();
});

it('a response without the started field behaves as before', () => {
  wrap(<VillageScheduleCard slot={slot({})} onBook={vi.fn()} />);
  expect(screen.getByRole('button', { name: /book appointment/i })).toBeEnabled();
});

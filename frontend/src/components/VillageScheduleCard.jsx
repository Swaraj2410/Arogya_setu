import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from './LocalizedText';
import React from 'react';
import clsx from 'clsx';
import { Clock, MapPin, Stethoscope } from 'lucide-react';
import Badge from './Badge';
import Button from './Button';
import Card from './Card';
import { DateBlock } from './DateBlock';
import { formatLocation, formatTimeRange, getDoctorName, getRelativeDayLabel, getSpecializationName } from '../utils/formatters';

export default function VillageScheduleCard({ slot, onBook, onDelete, deleting = false, showDoctor = true }) {
  const now = useSlotClock([slot]);
  const doctor = slot.Doctor || slot.doctor;
  const doctorName = getDoctorName(doctor);
  const relative = getRelativeDayLabel(slot.availableDate);
  const cancelled = slot.status === 'cancelled';
  // A visit whose start time has passed can no longer be booked (the server rejects past times).
  const started = (Boolean(slot.started) || (slot.startsAt && Date.parse(slot.startsAt) <= now)) && !cancelled;

  return (
    <Card className={clsx('p-4', cancelled && 'border-dashed bg-paper-sunken/60')}>
      {cancelled && <p className="mb-3 rounded-md bg-danger-50 px-3 py-2 text-sm font-semibold text-danger-700"><LocalizedText text="Visit cancelled:" /> <LocalizedText text={slot.cancellationReason} /></p>}
      <div className="flex gap-4">
        <DateBlock date={slot.availableDate} tone={relative === 'Today' ? 'brand' : 'default'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className={clsx('flex items-center gap-1.5 font-semibold text-slate-950', cancelled && 'line-through decoration-slate-400')}>
              <Clock size={15} className="text-brand-700" aria-hidden="true" />
              {formatTimeRange(slot)}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {relative && <Badge label={relative} variant="warm" />}
              <Badge label={slot.isBooked ? 'Fully Booked' : started ? 'Visit started' : 'Available'} variant={slot.isBooked || started ? 'pending' : 'booked'} />
            </div>
          </div>
          {showDoctor && <h3 className="mt-1.5 text-sm font-semibold text-slate-800">{doctorName}</h3>}
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
            <Stethoscope size={14} className="text-slate-400" aria-hidden="true" />
            <LocalizedText text={getSpecializationName(doctor)} />
          </p>
          <p className="mt-0.5 flex items-start gap-1.5 text-sm text-slate-600">
            <MapPin size={14} className="mt-1 shrink-0 text-field-700" aria-hidden="true" />
            {formatLocation(slot)}
          </p>
        </div>
      </div>

      {(onBook || onDelete) && (
        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
          {onDelete && (
            <Button variant="danger" size="sm" onClick={() => onDelete(slot)} disabled={slot.isBooked || deleting}> <LocalizedText text="Delete Visit" /> </Button>
          )}
          {onBook && (
            <Button size="sm" onClick={() => onBook(slot)} disabled={slot.isBooked || cancelled || started}> <LocalizedText text="Book Appointment" /> </Button>
          )}
        </div>
      )}
    </Card>
  );
}

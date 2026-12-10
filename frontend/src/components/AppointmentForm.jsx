import { clinicDate, isBookableSlot } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from './LocalizedText';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, MapPin, Send } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { fetchDoctors } from '../api/doctors';
import { fetchAvailability } from '../api/availability';
import Button from './Button';
import { useToast } from './Toast';
import EmptyState from './EmptyState';
import { LoadingSpinner } from './LoadingState';
import {
  formatDate,
  formatShortLocation,
  formatTimeRange,
  getDoctorName,
  getSpecializationName,
  normalizeDoctor
} from '../utils/formatters';



export default function AppointmentForm({ onBook, defaultDoctorId = '', defaultDate = '', defaultTime = '', compact = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const [doctors, setDoctors] = useState([]);
  const [loadedSlots, setSlots] = useState([]);
  const slotNow = useSlotClock(loadedSlots);
  const today = clinicDate(loadedSlots);
  const slots = loadedSlots.filter(slot => isBookableSlot(slot, slotNow));
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    specializationId: '',
    doctorId: defaultDoctorId,
    date: defaultDate,
    time: defaultTime,
    reason: ''
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDoctors();
        setDoctors((data || []).map(normalizeDoctor));
      } catch (err) {
        setError(apiError(err, 'We could not load doctors right now.'));
        setDoctors([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      doctorId: defaultDoctorId || current.doctorId,
      date: defaultDate || current.date
    }));
  }, [defaultDoctorId, defaultDate]);

  useEffect(() => {
    const loadSlots = async () => {
      if (!form.doctorId || !form.date) {
        setSlots([]);
        return;
      }
      setSlotsLoading(true);
      setError('');
      try {
        const data = await fetchAvailability({ doctorId: form.doctorId, date: form.date });
        setSlots((data || []).filter((slot) => !slot.isBooked && !slot.started));
      } catch (err) {
        setError(apiError(err, 'We could not load open slots for this doctor.'));
        setSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };
    loadSlots();
  }, [form.doctorId, form.date]);

  const specializationOptions = useMemo(() => {
    const byId = new Map();
    doctors.forEach((doctor) => {
      if (doctor.specializationId) byId.set(doctor.specializationId, doctor.specializationName);
    });
    return Array.from(byId, ([id, name]) => ({ id, name }));
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    if (!form.specializationId) return doctors;
    return doctors.filter((doctor) => String(doctor.specializationId) === String(form.specializationId));
  }, [form.specializationId, doctors]);

  const selectedDoctor = doctors.find((doctor) => String(doctor.id) === String(form.doctorId));
  const selectedSlot = slots.find((slot) => slot.startTime === form.time);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.doctorId || !form.date || !form.time) return;
    if (!slots.some(slot => slot.startTime === form.time && isBookableSlot(slot))) { setError('This slot is no longer available. Please select another slot.'); return; }
    setBooking(true);
    setSuccess(null);
    try {
      const payload = {
        patientId: user?.patientId || user?.id,
        doctorId: Number(form.doctorId),
        appointmentDate: form.date,
        appointmentTime: form.time,
        status: 'booked',
        reason: form.reason || 'General consultation'
      };
      const created = await onBook(payload);
      setSuccess({
        ...payload,
        id: created?.id,
        doctor: selectedDoctor,
        slot: selectedSlot
      });
      setForm({ specializationId: '', doctorId: '', date: '', time: '', reason: '' });
      setSlots([]);
      toast.show('Appointment booked');
    } catch (_) {
      // Parent page exposes the backend error.
    } finally {
      setBooking(false);
    }
  };

  if (success) {
    return (
      <div role="status" className="rounded-lg border border-success-600/25 bg-success-50 p-5">
        <p className="flex items-center gap-2 text-lg font-semibold text-success-700">
          <CalendarCheck size={22} aria-hidden="true" /> <LocalizedText text="Appointment Confirmed" /> </p>
        <div className="mt-3 grid gap-1 text-sm text-success-700">
          <span>{getDoctorName(success.doctor)}</span>
          <span>{formatDate(success.appointmentDate)} at {success.appointmentTime}</span>
          <span>{success.slot ? formatShortLocation(success.slot) : 'Village schedule selected'}</span>
        </div>
        <Button variant="secondary" className="mt-4" onClick={() => setSuccess(null)}> <LocalizedText text="Book another appointment" /> </Button>
      </div>
    );
  }

  return (
    <form className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]" onSubmit={handleSubmit}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700"> <LocalizedText text="Specialization" /> <select
              className="field-control mt-1.5 h-11"
              value={form.specializationId}
              onChange={(event) => setForm((current) => ({ ...current, specializationId: event.target.value, doctorId: '', time: '' }))}
            >
              <option value=""><LocalizedText text="Any specialization" /></option>
              {specializationOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700"> <LocalizedText text="Doctor" /> <select
              className="field-control mt-1.5 h-11"
              value={form.doctorId}
              onChange={(event) => setForm((current) => ({ ...current, doctorId: event.target.value, time: '' }))}
              required
              disabled={loading}
            >
              <option value="">{loading ? 'Loading doctors...' : 'Select doctor'}</option>
              {filteredDoctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {getDoctorName(doctor)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700 sm:col-span-2 sm:max-w-xs"> <LocalizedText text="Visit date" /> <input
              type="date"
              min={today}
              className="field-control mt-1.5 h-11"
              value={form.date}
              onChange={(event) => setForm((current) => ({ ...current, date: event.target.value, time: '' }))}
              required
            />
          </label>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-slate-700"><LocalizedText text="Open slot" /></legend>
          {!form.doctorId || !form.date ? (
            <p className="mt-1.5 rounded-md border border-dashed border-line-strong px-3 py-3 text-sm text-slate-500"><LocalizedText text="Select doctor and date" /></p>
          ) : slotsLoading ? (
            <div className="mt-1.5 flex flex-wrap gap-2" aria-hidden="true">
              {[0, 1, 2].map((i) => <span key={i} className="skeleton h-14 w-40" />)}
            </div>
          ) : slots.length > 0 ? (
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              {slots.map((slot) => (
                <label key={slot.id} className="relative block cursor-pointer">
                  <input
                    type="radio"
                    name="appointment-slot"
                    value={slot.startTime}
                    checked={form.time === slot.startTime}
                    onChange={() => setForm((current) => ({ ...current, time: slot.startTime }))}
                    className="peer sr-only"
                    required
                  />
                  <span className="flex min-h-[56px] flex-col justify-center rounded-lg border border-line bg-white px-3 py-2 transition hover:border-brand-300 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:ring-1 peer-checked:ring-brand-600 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500">
                    <span className="text-sm font-semibold text-slate-950">{formatTimeRange(slot)}</span>
                    <span className="truncate text-xs text-slate-500">{formatShortLocation(slot)}</span>
                  </span>
                  <CheckCircle2 size={16} aria-hidden="true" className="absolute right-2.5 top-2.5 hidden text-brand-700 peer-checked:block" />
                </label>
              ))}
            </div>
          ) : null}
        </fieldset>

        <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Reason for visit" /> <textarea
            className="field-control mt-1.5 py-2.5 leading-6"
            value={form.reason}
            onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
            rows={compact ? 2 : 4}
            placeholder="Describe the concern in simple words"
          />
        </label>

        {error && <p className="text-sm font-medium text-rose-700">{error}</p>}
        {slotsLoading && <LoadingSpinner label="Finding open slots" />}
        {form.doctorId && form.date && !slotsLoading && slots.length === 0 && (
          <EmptyState
            title="No open slots for this date"
            text="Try another date or check the doctor's upcoming village schedule."
          />
        )}
      </div>

      <div className="h-fit rounded-lg border border-line bg-paper-sunken p-4 lg:sticky lg:top-24">
        <p className="text-sm font-semibold text-slate-950"><LocalizedText text="Booking summary" /></p>
        <div className="mt-4 space-y-3 text-sm text-slate-700">
          <p>
            <span className="font-semibold text-slate-950"><LocalizedText text="Doctor:" /> </span>
            {selectedDoctor ? `${getDoctorName(selectedDoctor)} - ${getSpecializationName(selectedDoctor)}` : 'Select doctor'}
          </p>
          <p>
            <span className="font-semibold text-slate-950">Date and time: </span>
            {form.date ? formatDate(form.date) : 'Select date'} {form.time ? `at ${form.time}` : ''}
          </p>
          <p className="flex items-start gap-2">
            <MapPin size={16} className="mt-0.5 text-field-700" aria-hidden="true" />
            {selectedSlot ? formatShortLocation(selectedSlot) : 'Village appears after selecting a slot'}
          </p>
        </div>
        <Button type="submit" icon={Send} loading={booking} disabled={booking || !form.doctorId || !form.date || !form.time} className="mt-5 w-full">
          {booking ? 'Confirming...' : 'Confirm Appointment'}
        </Button>
      </div>
    </form>
  );
}

import { clinicDate, isBookableSlot } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from '../components/LocalizedText';
import { useLocale } from '../state/LocaleContext';
import ConfirmActionModal from '../components/ConfirmActionModal';
import { useSearchParams } from 'react-router-dom';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, XCircle } from 'lucide-react';
import AppointmentCard from '../components/AppointmentCard';
import AppointmentForm from '../components/AppointmentForm';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { SkeletonList } from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import DashboardLayout from '../layouts/DashboardLayout';
import { createAppointment, deleteAppointment, fetchAppointments, updateAppointment } from '../api/appointments';
import { fetchAvailability } from '../api/availability';
import { useAuth } from '../state/AuthContext';
import { formatShortLocation, formatTimeRange, getLocalDateISO, sortAppointments } from '../utils/formatters';

const tabs = [
  { key: 'booked', label: 'Upcoming', icon: Clock },
  { key: 'completed', label: 'Completed', icon: CheckCircle2 },
  { key: 'cancelled', label: 'Cancelled', icon: XCircle }
];

export default function AppointmentPage() {
  const { translate } = useLocale();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [confirmation,setConfirmation]=useState(null);
  const [message,setMessage]=useState('');
  const [activeTab, setActiveTab] = useState('booked');
  const [date, setDate] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '' });
  const [loadedSlots, setSlots] = useState([]);
  const slotNow = useSlotClock(loadedSlots);
  const slots = loadedSlots.filter(slot => isBookableSlot(slot, slotNow));
  const [slotsLoading, setSlotsLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAppointments({
        date: date || undefined,
        doctorId: user?.role === 'doctor' ? user?.doctorId : undefined,
        patientId: user?.role === 'patient' ? user?.patientId : undefined
      });
      setItems(sortAppointments(data || []));
    } catch (err) {
      setError(apiError(err, 'We could not load your appointments.'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, user?.id]);

  useEffect(() => {
    const loadSlots = async () => {
      if (!rescheduleTarget || !rescheduleForm.date) {
        setSlots([]);
        return;
      }
      setSlotsLoading(true);
      setError('');
      try {
        const data = await fetchAvailability({ doctorId: rescheduleTarget.doctorId, date: rescheduleForm.date });
        setSlots((data || []).filter((slot) => !slot.isBooked && !slot.started));
      } catch (err) {
        setError(apiError(err, 'We could not load open slots.'));
        setSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };
    loadSlots();
  }, [rescheduleTarget, rescheduleForm.date]);

  const counts = useMemo(
    () =>
      tabs.reduce(
        (acc, tab) => ({
          ...acc,
          [tab.key]: items.filter((item) => item.status === tab.key).length
        }),
        {}
      ),
    [items]
  );

  const visibleItems = useMemo(() => items.filter((item) => item.status === activeTab), [items, activeTab]);

  const handleBook = async (appointment) => {
    setError('');
    try {
      const created = await createAppointment(appointment);
      setItems((list) => sortAppointments([created, ...list]));
      return created;
    } catch (err) {
      setError(apiError(err, 'We could not book this appointment.'));
      throw err;
    }
  };

  const handleDelete = async (appointment) => {

    setDeletingId(appointment.id);
    setError('');
    try {
      await deleteAppointment(appointment.id);
      setItems((list) => list.map((item) => item.id === appointment.id ? { ...item, status: 'cancelled' } : item));
    } catch (err) {
      setError(apiError(err, 'We could not cancel this appointment.'));
      throw err;
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancel = async (appointment) => {

    setUpdatingId(appointment.id);
    setError('');
    try {
      const updated = await updateAppointment(appointment.id, { status: 'cancelled' });
      setMessage('Appointment cancelled. Its history is retained.');
      setItems((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(apiError(err, 'We could not cancel this appointment.'));
      throw err;
    } finally {
      setUpdatingId(null);
    }
  };

  const startReschedule = (appointment) => {
    setRescheduleTarget(appointment);
    setRescheduleForm({ date: appointment.appointmentDate, time: '' });
  };

  const handleReschedule = async (event) => {
    event.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.date || !rescheduleForm.time) return;
    if (!slots.some(slot => slot.startTime === rescheduleForm.time && isBookableSlot(slot))) { setError('This slot is no longer available. Please select another slot.'); return; }
    setUpdatingId(rescheduleTarget.id);
    setError('');
    try {
      const updated = await updateAppointment(rescheduleTarget.id, {
        appointmentDate: rescheduleForm.date,
        appointmentTime: rescheduleForm.time
      });
      setItems((list) => sortAppointments(list.map((item) => (item.id === updated.id ? updated : item))));
      setMessage('Appointment rescheduled successfully.');
      setRescheduleTarget(null);
      setRescheduleForm({ date: '', time: '' });
    } catch (err) {
      setError(apiError(err, 'We could not reschedule this appointment.'));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <DashboardLayout role={user?.role || 'patient'} title="Appointments" subtitle="Book, reschedule, and track care visits">
      <PageHeader
        eyebrow="Appointment booking"
        title={user?.role === 'patient' ? 'Book and manage your appointments' : 'Appointment queue'}
        text={
          user?.role === 'patient'
            ? 'Choose a doctor, date, and open village visit slot. You will see a confirmation summary before booking.'
            : 'Review patient appointments by status and date.'
        }
      />

      {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}
      {message && <p role="status" className="rounded-md border border-success-600/20 bg-success-50 px-3 py-2 text-sm font-medium text-success-700">{message}</p>}

      {user?.role === 'patient' && (
        <SectionCard
          title="Book Appointment"
          action={<Badge label={`${items.filter((item) => item.status === 'booked').length} active`} variant="booked" />}
        >
          <AppointmentForm defaultDoctorId={searchParams.get('doctorId')||''} defaultDate={searchParams.get('date')||''} defaultTime={searchParams.get('time')||''} onBook={handleBook} />
        </SectionCard>
      )}

      {rescheduleTarget && (
        <SectionCard
          title="Reschedule Appointment"
          action={
            <Button variant="secondary" size="sm" onClick={() => setRescheduleTarget(null)}> <LocalizedText text="Close" /> </Button>
          }
        >
          <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={handleReschedule}>
            <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Date" /> <input
                type="date"
                min={clinicDate(loadedSlots)}
                value={rescheduleForm.date}
                onChange={(event) => setRescheduleForm({ date: event.target.value, time: '' })}
                className="field-control mt-1.5 h-11"
                required
              />
            </label>
            <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Slot" /> <select
                value={rescheduleForm.time}
                onChange={(event) => setRescheduleForm((current) => ({ ...current, time: event.target.value }))}
                className="field-control mt-1.5 h-11"
                disabled={slotsLoading}
                required
              >
                <option value="">{slotsLoading ? 'Loading slots...' : 'Select slot'}</option>
                {slots.map((slot) => (
                  <option key={slot.id} value={slot.startTime}>
                    {formatTimeRange(slot)} - {formatShortLocation(slot)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <Button type="submit" loading={updatingId === rescheduleTarget.id} disabled={updatingId === rescheduleTarget.id}> <LocalizedText text="Save" /> </Button>
            </div>
          </form>
        </SectionCard>
      )}

      <SectionCard
        title="My Appointments"
        action={
          <label className="block text-sm font-medium text-slate-700">
            <span className="sr-only"><LocalizedText text="Filter by date" /></span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="field-control h-9 w-auto"
            />
          </label>
        }
      >
        <div className="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-paper-sunken p-1" role="group" aria-label={translate('Filter by status')}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                aria-pressed={activeTab === tab.key}
                className={`inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold ${
                  activeTab === tab.key ? 'bg-white text-slate-950 shadow-card ring-1 ring-line' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <LocalizedText text={tab.label} />
                <span className={`min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-center text-xs ${activeTab === tab.key ? 'bg-brand-100 text-brand-800' : 'bg-white/70 text-slate-500'}`}>{counts[tab.key] || 0}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <SkeletonList rows={3} label="Loading appointments..." />
        ) : visibleItems.length > 0 ? (
          <div className="grid gap-3">
            {visibleItems.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                role={user?.role}
                onCancel={user?.role === 'patient' ? a=>setConfirmation({appointment:a,action:handleCancel}) : undefined}
                onDelete={undefined}
                onReschedule={user?.role === 'patient' ? startReschedule : undefined}
                deleting={deletingId === appointment.id}
                updating={updatingId === appointment.id}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title={`No ${tabs.find((tab) => tab.key === activeTab)?.label.toLowerCase()} appointments`}
            text="Appointments will appear here when they match the selected status and date."
          />
        )}
      </SectionCard>
      {confirmation&&<ConfirmActionModal title="Cancel appointment" message="Cancel this booking? The slot becomes available again and historical records remain." onConfirm={()=>confirmation.action(confirmation.appointment)} onClose={()=>setConfirmation(null)}/>}
    </DashboardLayout>
  );
}

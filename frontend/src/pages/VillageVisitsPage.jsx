import { clinicDate, isBookableSlot } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import ConfirmActionModal from '../components/ConfirmActionModal';
import LocalizedText from '../components/LocalizedText';
import { useLocale } from '../state/LocaleContext';
import DoctorLeavePanel from '../components/DoctorLeavePanel';
import DoctorVerificationPanel from '../components/DoctorVerificationPanel';
import api from '../api/client';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, MapPinned, Plus, Trash2 } from 'lucide-react';
import Button from '../components/Button';
import { DayStrip, RelativeDay, daysFromToday } from '../components/DateBlock';
import { SkeletonList } from '../components/LoadingState';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import LocationSelect from '../components/LocationSelect';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import VillageScheduleCard from '../components/VillageScheduleCard';
import DashboardLayout from '../layouts/DashboardLayout';
import { createAvailability, deleteAvailability, fetchAvailability } from '../api/availability';
import { useAuth } from '../state/AuthContext';
import {
  formatDate,
  formatLocation,
  formatTime,
  hasCompleteLocation,
  locationParams,
  sortSlots
} from '../utils/formatters';

export default function VillageVisitsPage({ mode }) {
  const { translate } = useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'patient';
  const isDoctor = mode === 'doctor' || role === 'doctor';
  const patientLocation = locationParams(user?.patientProfile || {});
  const [slots, setSlots] = useState([]);
  const slotNow = useSlotClock(slots);
  const today = clinicDate(slots);
  const [filters, setFilters] = useState(() => { try { return JSON.parse(sessionStorage.getItem('arogya-visit-filters') || '{}'); } catch { return {}; } });
  const [providerStatus,setProviderStatus] = useState(null);
  const [specializations,setSpecializations] = useState([]);
  useEffect(()=>{ if(isDoctor) api.get('/doctors/verification/me').then(r=>setProviderStatus(r.data.verificationStatus)).catch(e=>setError(apiError(e))); else api.get('/doctors').then(r=>setSpecializations([...new Map(r.data.map(d=>[d.Specialization.id,d.Specialization])).values()])).catch(()=>{}); },[isDoctor]);
  useEffect(()=>sessionStorage.setItem('arogya-visit-filters',JSON.stringify(filters)),[filters]);
  const [form, setForm] = useState({
    state: '',
    district: '',
    taluka: '',
    village: '',
    availableDate: today,
    startTime: '',
    endTime: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cancelTarget,setCancelTarget]=useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        date: filters.date || undefined,
        from: filters.from || undefined, to: filters.to || undefined, specialization: filters.specialization || undefined,
        doctorId: isDoctor ? user?.doctorId : undefined,
        ...(!isDoctor && hasCompleteLocation(filters.location || patientLocation) ? (filters.location || patientLocation) : {})
      };
      const data = await fetchAvailability(params);
      setSlots(sortSlots(data || []));
    } catch (err) {
      setError(apiError(err, 'We could not load village visits.'));
      setSlots([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, isDoctor, user?.doctorId]);

  const grouped = useMemo(() => {
    const upcoming = slots.filter((slot) => isDoctor ? !slot.started && (!slot.startsAt || Date.parse(slot.startsAt) > slotNow) : isBookableSlot(slot, slotNow));
    const past = slots.filter((slot) => slot.started || (slot.startsAt ? Date.parse(slot.startsAt) <= slotNow : slot.availableDate < today));
    return {
      today: upcoming.filter((slot) => slot.availableDate === today),
      upcoming: upcoming.filter((slot) => slot.availableDate !== today),
      past
    };
  }, [slots, slotNow, isDoctor, today]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = await createAvailability({ doctorId: user?.doctorId, ...form });
      setSlots((current) => sortSlots([created, ...current]));
      setForm((current) => ({ ...current, state: '', district: '', taluka: '', village: '', startTime: '', endTime: '' }));
    } catch (err) {
      setError(apiError(err, 'We could not publish this village visit.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slot) => {
    setDeletingId(slot.id);
    setError('');
    try {
      await deleteAvailability(slot.id);
      await load();
    } catch (err) {
      setError(apiError(err, 'We could not cancel this village visit.'));
      throw err;
    } finally {
      setDeletingId(null);
    }
  };

  const scheduleList = (items, emptyTitle, emptyText) =>
    loading ? (
      <SkeletonList rows={2} label="Loading village visits..." />
    ) : items.length > 0 ? (
      <div className="grid gap-5">
        {Object.entries(items.reduce((days,slot)=>{(days[slot.availableDate]??=[]).push(slot);return days;},{})).map(([date,visits],groupIndex)=>{
          const diff = daysFromToday(date);
          return (
            <section key={date} className="space-y-3">
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                {formatDate(date)}
                <RelativeDay date={date} className="text-xs font-medium text-slate-500" />
                {diff === 0 && <span className="rounded-full bg-turmeric-100 px-2 py-0.5 text-xs font-semibold text-turmeric-800"><LocalizedText text="Today" /></span>}
                {diff > 0 && groupIndex === 0 && <span className="rounded-full bg-turmeric-100 px-2 py-0.5 text-xs font-semibold text-turmeric-800"><LocalizedText text="Next" /></span>}
              </h3>
              {visits.map((slot) => (
                <VillageScheduleCard
                  key={slot.id}
                  slot={slot}
                  showDoctor={!isDoctor}
                  onBook={!isDoctor ? () => navigate(`/appointments?doctorId=${slot.doctorId}&date=${slot.availableDate}&time=${slot.startTime}`) : undefined}
                  onDelete={isDoctor && slot.status !== 'cancelled' ? setCancelTarget : undefined}
                  deleting={deletingId === slot.id}
                />
              ))}
            </section>
          );
        })}
      </div>
    ) : (
      <EmptyState icon={MapPinned} motif="village" title={emptyTitle} text={emptyText} />
    );

  return (
    <DashboardLayout
      role={role}
      title={isDoctor ? 'Village Schedule' : 'Doctors Visiting Your Village'}
      subtitle={isDoctor ? 'Plan and manage dynamic village visits' : 'Published doctor visits for your registered village'}
    >
      <PageHeader
        eyebrow={isDoctor ? 'Core doctor workflow' : 'Village schedule'}
        title={isDoctor ? 'Plan a Village Visit' : 'Doctors Visiting Your Village'}
        text={
          isDoctor
            ? 'Publish exactly where and when you will visit. Patients in that village can discover and book open slots.'
            : 'Your registered village location is used to find doctor visit schedules.'
        }
        meta={
          !isDoctor && (
            <span className="inline-flex items-center gap-2 rounded-full bg-field-50 px-3 py-1.5 text-sm font-semibold text-field-700 ring-1 ring-field-100">
              <MapPinned size={16} aria-hidden="true" />
              {formatLocation(patientLocation)}
            </span>
          )
        }
      />

      {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}

      {isDoctor && providerStatus !== 'verified' && <DoctorVerificationPanel onStatus={setProviderStatus} />}
      {isDoctor && providerStatus === 'verified' && <DoctorLeavePanel onChanged={load} />}
      {!isDoctor && (
        <section aria-label={translate('Filters')} className="grid gap-4 rounded-panel border border-line bg-white p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
          <LocationSelect
            value={filters.location || patientLocation}
            onChange={location=>setFilters({...filters,location})}
            inputClassName="field-control mt-1.5 h-11 disabled:cursor-not-allowed disabled:bg-paper-sunken disabled:text-slate-400"
            labelClassName="text-sm font-medium text-slate-700"
          />
          {['from','to'].map(key=><label key={key} className="text-sm font-medium text-slate-700"><LocalizedText text={key==='from'?'From':'To'} /><input className="field-control mt-1.5 h-11" type="date" value={filters[key]||''} onChange={e=>setFilters({...filters,date:'',[key]:e.target.value})}/></label>)}
          <label className="text-sm font-medium text-slate-700"><LocalizedText text="Specialization" /><select className="field-control mt-1.5 h-11" value={filters.specialization||''} onChange={e=>setFilters({...filters,specialization:e.target.value})}><option value=""><LocalizedText text="All specializations" /></option>{specializations.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <div className="flex items-end"><Button variant="secondary" className="w-full" onClick={()=>setFilters({date:''})}><LocalizedText text="Reset to my village" /></Button></div>
        </section>
      )}
      {!isDoctor && hasCompleteLocation(patientLocation) && !loading && (
        <section aria-label={translate('Next 14 days')} className="rounded-panel border border-line bg-white p-3 sm:p-4">
          <DayStrip days={14} marked={slots.map((slot) => slot.availableDate)} label="Doctor visits in the next 14 days" />
        </section>
      )}
      {isDoctor && providerStatus === 'verified' && (
        <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <SectionCard title="Publish Village Visit">
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
              <LocationSelect
                value={form}
                onChange={(location) => setForm((current) => ({ ...current, ...location }))}
                required
                inputClassName="field-control mt-1.5 h-11 disabled:cursor-not-allowed disabled:bg-paper-sunken disabled:text-slate-400"
                labelClassName="text-sm font-medium text-slate-700"
              />
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Date" /> <input
                  type="date"
                  min={today}
                  value={form.availableDate}
                  onChange={(event) => setForm((current) => ({ ...current, availableDate: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Start Time" /> <input
                  type="time"
                  value={form.startTime}
                  onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="End Time" /> <input
                  type="time"
                  value={form.endTime}
                  onChange={(event) => setForm((current) => ({ ...current, endTime: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                  required
                />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" icon={Plus} loading={saving} disabled={saving || !hasCompleteLocation(form)}>
                  <LocalizedText text={saving ? 'Publishing...' : 'Publish Schedule'} />
                </Button>
              </div>
            </form>
          </SectionCard>

          <Card className="p-5">
            <p className="text-sm font-semibold text-brand-700"><LocalizedText text="Preview" /></p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-slate-950"><LocalizedText text="You are planning to visit" /></h3>
            <div className="mt-5 rounded-lg border border-field-100 bg-field-50 p-4">
              <p className="flex items-center gap-2 font-semibold text-field-700">
                <MapPinned size={18} aria-hidden="true" />
                {formatLocation(form, translate('Select village location'))}
              </p>
              <p className="mt-3 text-sm text-slate-700">{formatDate(form.availableDate)}</p>
              <p className="text-sm text-slate-700">
                {form.startTime ? formatTime(form.startTime) : translate('Start time')} - {form.endTime ? formatTime(form.endTime) : translate('End time')}
              </p>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              <LocalizedText text="Check the village and timing before publishing. Patients use this schedule for bookings." />
            </p>
          </Card>
        </section>
      )}

      <SectionCard
        title={isDoctor ? 'Schedule List' : 'Upcoming Visits'}
        action={
          <label className="text-sm font-medium text-slate-700">
            <span className="sr-only"><LocalizedText text="Filter by date" /></span>
            <input
              type="date"
              value={filters.date || ''}
              onChange={(event) => setFilters({...filters, date: event.target.value, from:'', to:'' })}
              className="field-control h-9 w-auto"
            />
          </label>
        }
      >
        {isDoctor ? (
          <div className="space-y-5">
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <CalendarDays size={16} aria-hidden="true" /> <LocalizedText text="Today's Visit" /> </h3>
              {scheduleList(grouped.today, 'No visit planned today', 'Today stays open until you publish a village visit.')}
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-700"><LocalizedText text="Upcoming Visits" /></h3>
              {scheduleList(grouped.upcoming, 'No upcoming visits', 'Plan the next village visit when your schedule is ready.')}
            </div>
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Trash2 size={16} aria-hidden="true" /> <LocalizedText text="Past Visits" /> </h3>
              {scheduleList(grouped.past, 'No past visits yet', 'Completed village visit history will appear here.')}
            </div>
          </div>
        ) : !hasCompleteLocation(patientLocation) ? (
          <EmptyState
            icon={MapPinned}
            title="Your village location is missing"
            text="Update your patient profile details during registration so Arogya Rural can show village visits."
          />
        ) : (
          scheduleList(slots, 'No doctor visit is scheduled for your village yet', 'You can explore doctors in nearby locations or check again later.')
        )}
      </SectionCard>
      {cancelTarget&&<ConfirmActionModal title="Cancel village visit" message="Cancel this visit? History is retained. If it has bookings, use the leave preview to review and explicitly cancel affected appointments." onConfirm={()=>handleDelete(cancelTarget)} onClose={()=>setCancelTarget(null)}/>}
    </DashboardLayout>
  );
}

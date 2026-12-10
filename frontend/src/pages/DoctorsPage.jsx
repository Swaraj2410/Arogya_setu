import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from '../components/LocalizedText';
import { useLocale } from '../state/LocaleContext';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, Stethoscope } from 'lucide-react';
import DoctorCard from '../components/DoctorCard';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import { LoadingLabel, SkeletonCard } from '../components/LoadingState';
import { useSlashFocus } from '../components/useSlashFocus';
import DashboardLayout from '../layouts/DashboardLayout';
import { fetchAvailability } from '../api/availability';
import { fetchDoctors } from '../api/doctors';
import { useAuth } from '../state/AuthContext';
import { useSpecializations } from '../state/useSpecializations';
import { firstOpenSlot, formatLocation, normalizeDoctor, sortSlots } from '../utils/formatters';

export default function DoctorsPage() {
  const { translate } = useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();
  const specializations = useSpecializations();
  const [doctors, setDoctors] = useState([]);
  const [slotsByDoctor, setSlotsByDoctor] = useState({});
  const slotNow = useSlotClock(Object.values(slotsByDoctor).flat());
  const [filters, setFilters] = useState({ q: '', specializationId: '', location: '', availableOnly: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const searchRef = useRef(null);
  useSlashFocus(searchRef);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDoctors(filters.specializationId ? { specialization: filters.specializationId } : {});
        const normalized = (data || []).map(normalizeDoctor);
        setDoctors(normalized);
        const pairs = await Promise.all(
          normalized.map(async (doctor) => {
            try {
              const slots = await fetchAvailability({ doctorId: doctor.id });
              return [doctor.id, sortSlots(slots || [])];
            } catch (_) {
              return [doctor.id, []];
            }
          })
        );
        setSlotsByDoctor(Object.fromEntries(pairs));
      } catch (err) {
        setError(apiError(err, 'We could not load doctors.'));
        setDoctors([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [filters.specializationId]);

  const filteredDoctors = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    const location = filters.location.trim().toLowerCase();
    return doctors.filter((doctor) => {
      const next = firstOpenSlot(slotsByDoctor[doctor.id] || []);
      const haystack = `${doctor.name} ${doctor.specializationName}`.toLowerCase();
      if (query && !haystack.includes(query)) return false;
      if (filters.availableOnly && !next) return false;
      if (location && !formatLocation(next || {}).toLowerCase().includes(location)) return false;
      return true;
    });
  }, [doctors, filters, slotsByDoctor, slotNow]);

  return (
    <DashboardLayout role={user?.role || 'patient'} title="Find Doctors" subtitle="Search doctors and view published village schedules">
      <PageHeader
        eyebrow="Doctor discovery"
        title="Find the right doctor for your village visit"
        text="Doctor cards show the next published village visit when one is available."
      />

      <section aria-label={translate('Filters')} className="sticky top-[4.25rem] z-20 -mx-1 rounded-lg border border-line bg-white/95 p-3 shadow-card backdrop-blur sm:p-4">
        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_auto] md:items-end">
          <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Search" /> <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                ref={searchRef}
                value={filters.q}
                onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                className="field-control h-11 pl-10 pr-10"
                placeholder="Doctor name or specialization"
                aria-keyshortcuts="/"
              />
              <span className="kbd absolute right-3 top-3 hidden sm:inline-flex" aria-hidden="true">/</span>
            </div>
          </label>
          <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Location" /> <input
              value={filters.location}
              onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))}
              className="field-control mt-1.5 h-11"
              placeholder="Village or taluka"
            />
          </label>
          <label className="flex h-11 items-center gap-2 rounded-md border border-line px-3 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={filters.availableOnly}
              onChange={(event) => setFilters((current) => ({ ...current, availableOnly: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-brand-700"
            /> <LocalizedText text="Available only" /> </label>
        </div>
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5" role="group" aria-label={translate('Specialization')}>
          {[{ id: '', name: 'All' }, ...specializations].map((item) => {
            const active = String(filters.specializationId) === String(item.id);
            return (
              <button
                key={item.id || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => setFilters((current) => ({ ...current, specializationId: String(item.id) }))}
                className={`h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold ${active ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-white text-slate-700 hover:border-line-strong'}`}
              >
                {item.id ? item.name : <LocalizedText text="All" />}
              </button>
            );
          })}
          <span className="ml-auto hidden shrink-0 items-center gap-1.5 pl-2 text-sm text-slate-500 sm:flex">
            <SlidersHorizontal size={15} aria-hidden="true" />
            {filteredDoctors.length} <LocalizedText text="doctors" />
          </span>
        </div>
      </section>

      {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <LoadingLabel label="Loading doctors and schedules..." />
          {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
        </div>
      ) : filteredDoctors.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredDoctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              nextSlot={firstOpenSlot(slotsByDoctor[doctor.id] || [])}
              onSchedule={() => navigate(`/doctors/${doctor.id}`)}
              onBook={() => navigate('/appointments')}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Stethoscope}
          title="No doctors match these filters"
          text="Try a different specialization, village, or availability filter."
        />
      )}
    </DashboardLayout>
  );
}

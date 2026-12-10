import { isBookableSlot } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from '../components/LocalizedText';
import { apiError } from '../utils/apiError';
import ProviderIdentification from '../components/ProviderIdentification';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, IndianRupee, MapPin, Stethoscope } from 'lucide-react';
import AppointmentForm from '../components/AppointmentForm';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { SkeletonList } from '../components/LoadingState';
import PageHeader from '../components/PageHeader';
import ProfileAvatar from '../components/ProfileAvatar';
import SectionCard from '../components/SectionCard';
import VillageScheduleCard from '../components/VillageScheduleCard';
import DashboardLayout from '../layouts/DashboardLayout';
import { createAppointment } from '../api/appointments';
import { fetchAvailability } from '../api/availability';
import { fetchDoctors } from '../api/doctors';
import { useAuth } from '../state/AuthContext';
import { firstOpenSlot, formatCurrency, formatShortLocation, getDoctorName, getSpecializationName, normalizeDoctor, sortSlots } from '../utils/formatters';

// Presentation only: groups already-loaded slots by village, keeping their order.
const groupByVillage = (items) => {
  const groups = new Map();
  items.forEach((slot) => {
    const key = formatShortLocation(slot);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(slot);
  });
  return [...groups.entries()];
};

export default function DoctorDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [loadedSlots, setSlots] = useState([]);
  const slotNow = useSlotClock(loadedSlots);
  const slots = loadedSlots.filter(slot => isBookableSlot(slot, slotNow));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [doctorData, slotData] = await Promise.all([fetchDoctors(), fetchAvailability({ doctorId: id })]);
        const found = (doctorData || []).map(normalizeDoctor).find((item) => String(item.id) === String(id));
        setDoctor(found || null);
        setSlots(sortSlots(slotData || []));
      } catch (err) {
        setError(apiError(err, 'We could not load this doctor profile.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const openSlots = useMemo(() => slots.filter((slot) => !slot.isBooked && !slot.started), [slots]);
  const nextSlot = firstOpenSlot(openSlots);

  const handleBook = async (payload) => {
    const created = await createAppointment(payload);
    return created;
  };

  return (
    <DashboardLayout role={user?.role || 'patient'} title="Doctor Profile" subtitle="Doctor details and village visit schedule">
      {loading ? (
        <SkeletonList rows={3} label="Loading doctor profile..." />
      ) : error ? (
        <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>
      ) : !doctor ? (
        <EmptyState
          icon={Stethoscope}
          title="Doctor not found"
          text="The doctor profile may no longer be available."
          action={
            <Button variant="secondary" onClick={() => navigate('/doctors')}> <LocalizedText text="Back to doctors" /> </Button>
          }
        />
      ) : (
        <>
          <PageHeader
            eyebrow="Doctor details"
            title={getDoctorName(doctor)}
            text="Review specialization, professional details, and published village visits before booking."
          />

          <section className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
            <Card className="h-fit p-5 xl:sticky xl:top-24">
              <div className="flex items-start gap-4">
                <ProfileAvatar name={getDoctorName(doctor)} role="doctor" size="lg" shape="circle" />
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-950">{getDoctorName(doctor)}</h2>
                  <p className="mt-1 flex items-center gap-2 text-sm text-slate-700">
                    <Stethoscope size={16} className="text-brand-700" aria-hidden="true" />
                    {getSpecializationName(doctor)}
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 border-t border-line pt-4 text-sm text-slate-700">
                <p>{doctor.qualification || 'Qualification not provided'}</p>
          <ProviderIdentification doctor={doctor} />
                <p>{doctor.experienceYears || 0} years of experience</p>
                <p className="flex items-center gap-2">
                  <IndianRupee size={16} className="text-slate-500" aria-hidden="true" />
                  {formatCurrency(doctor.consultationFee || 0)}
                </p>
              </div>
              {nextSlot && (
                <div className="mt-5 rounded-lg border border-field-100 bg-field-50 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-field-700">
                    <MapPin size={16} aria-hidden="true" />
                    Next village visit is available
                  </p>
                </div>
              )}
            </Card>

            <SectionCard title="Upcoming Village Visits">
              {slots.length > 0 ? (
                <div className="space-y-5">
                  {groupByVillage(slots.slice(0, 5)).map(([village, villageSlots]) => (
                    <div key={village}>
                      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <MapPin size={15} className="text-field-700" aria-hidden="true" /> {village}
                        <span className="text-xs font-normal text-slate-500">· {villageSlots.length}</span>
                      </h3>
                      <div className="space-y-3">
                        {villageSlots.map((slot) => (
                          <VillageScheduleCard key={slot.id} slot={slot} showDoctor={false} onBook={() => navigate('/appointments')} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="No upcoming village visits"
                  text="This doctor has not published a village visit schedule yet."
                />
              )}
            </SectionCard>
          </section>

          {user?.role === 'patient' && (
            <SectionCard title="Book Appointment">
              <AppointmentForm onBook={handleBook} defaultDoctorId={id} defaultDate={nextSlot?.availableDate || ''} />
            </SectionCard>
          )}
        </>
      )}
    </DashboardLayout>
  );
}

import { isBookableSlot } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import LocalizedText from '../components/LocalizedText';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Bot, CalendarDays, ChevronRight, Clock, FileText, MapPin, Pill, Phone, ReceiptText, Stethoscope } from 'lucide-react';
import AiSymptomAssistant from '../components/AiSymptomAssistant';
import AppointmentCard from '../components/AppointmentCard';
import Button from '../components/Button';
import { DateBlock, DayStrip, RelativeDay } from '../components/DateBlock';
import { SkeletonList } from '../components/LoadingState';
import DoctorCard from '../components/DoctorCard';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import StatCard from '../components/StatCard';
import VillageScheduleCard from '../components/VillageScheduleCard';
import DashboardLayout from '../layouts/DashboardLayout';
import { fetchAppointments } from '../api/appointments';
import { fetchAvailability } from '../api/availability';
import { fetchDoctors } from '../api/doctors';
import { fetchNotifications } from '../api/notifications';
import { fetchRecords } from '../api/records';
import { useAuth } from '../state/AuthContext';
import {
  firstOpenSlot,
  formatDate,
  formatLocation,
  formatTime,
  formatTimeRange,
  getAppointmentLocation,
  getDoctorName,
  getSpecializationName,
  hasCompleteLocation,
  locationParams,
  normalizeDoctor,
  sortAppointments,
  sortSlots
} from '../utils/formatters';

export default function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loadedSchedules, setVillageSchedules] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [doctorSlots, setDoctorSlots] = useState({});
  const [loading, setLoading] = useState(true);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [error, setError] = useState('');
  const slotNow = useSlotClock([...loadedSchedules, ...Object.values(doctorSlots).flat()]);
  const villageSchedules = loadedSchedules.filter(slot => isBookableSlot(slot, slotNow));

  const patientProfile = user?.patientProfile || {};
  const patientId = user?.patientId || patientProfile.id;
  const patientLocation = useMemo(() => locationParams(patientProfile), [patientProfile]);
  const patientHasLocation = hasCompleteLocation(patientLocation);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [apptData, recordData, doctorData, notificationData] = await Promise.all([
          fetchAppointments({ patientId }),
          fetchRecords({ patientId }),
          fetchDoctors(),
          fetchNotifications().catch(() => [])
        ]);
        const normalizedDoctors = (doctorData || []).map(normalizeDoctor);
        setAppointments(sortAppointments(apptData || []));
        setRecords(recordData || []);
        setDoctors(normalizedDoctors);
        setNotifications(notificationData || []);

        const slotPairs = await Promise.all(
          normalizedDoctors.slice(0, 6).map(async (doctor) => {
            try {
              const slots = await fetchAvailability({ doctorId: doctor.id });
              return [doctor.id, sortSlots(slots || [])];
            } catch (_) {
              return [doctor.id, []];
            }
          })
        );
        setDoctorSlots(Object.fromEntries(slotPairs));
      } catch (err) {
        setError(apiError(err, 'We could not load your patient workspace.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [patientId]);

  useEffect(() => {
    const loadVillageSchedules = async () => {
      setScheduleLoading(true);
      if (!patientHasLocation) {
        setVillageSchedules([]);
        setScheduleLoading(false);
        return;
      }
      try {
        const data = await fetchAvailability(patientLocation);
        setVillageSchedules(sortSlots(data || []));
      } catch (_) {
        setVillageSchedules([]);
      } finally {
        setScheduleLoading(false);
      }
    };
    loadVillageSchedules();
  }, [patientHasLocation, patientLocation.state, patientLocation.district, patientLocation.taluka, patientLocation.village]);

  const upcomingAppointments = appointments.filter((item) => item.status === 'booked');
  const unread = notifications.filter((item) => !item.isRead).length;
  const prioritySlot = firstOpenSlot(villageSchedules);
  const priorityDoctor = prioritySlot?.Doctor;

  const nextAppointment = upcomingAppointments[0];
  const prescriptionCount = records.reduce((total, record) => total + ((record.Prescriptions || record.prescriptions || []).length), 0);
  const recentRecords = [...records]
    .sort((x, y) => String(y.visitDate || y.createdAt || '').localeCompare(String(x.visitDate || x.createdAt || '')))
    .slice(0, 3);

  const statCards = [
    { label: 'Village visits', value: villageSchedules.length, icon: MapPin, hint: patientProfile.village || 'Your village', to: '/village-visits' },
    { label: 'Upcoming appointments', value: upcomingAppointments.length, icon: CalendarDays, to: '/appointments' },
    { label: 'Medical records', value: records.length, icon: FileText, to: '/records' },
    { label: 'Unread notifications', value: unread, icon: Bell, color: 'bg-earth-50 text-earth-600', to: '/notifications' }
  ];

  return (
    <DashboardLayout role="patient" title="Healthcare around your village" subtitle="Find visits, book care, and view records">
      <PageHeader
        title="Your care, close to home"
        text="Village visits, your next appointment and your records."
        meta={
          <span className="inline-flex items-center gap-2 rounded-full bg-field-50 px-3 py-1.5 text-sm font-semibold text-field-700 ring-1 ring-field-100">
            <MapPin size={15} aria-hidden="true" />
            {formatLocation(patientLocation)}
          </span>
        }
      />

      {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}

      {/* Next for you */}
      <section aria-labelledby="next-for-you" className="overflow-hidden rounded-panel bg-brand-950 text-white">
        <div className="grid gap-0 lg:grid-cols-[1.25fr_1fr]">
          <div className="p-5 sm:p-7">
            <p id="next-for-you" className="text-xs font-semibold uppercase tracking-[0.14em] text-turmeric-100"><LocalizedText text="Next for you" /></p>
            {loading ? (
              <div className="mt-4 space-y-3" aria-hidden="true">
                <div className="h-7 w-2/3 rounded bg-white/10" />
                <div className="h-4 w-1/2 rounded bg-white/10" />
                <div className="h-4 w-1/3 rounded bg-white/10" />
              </div>
            ) : nextAppointment ? (
              <div className="mt-4 flex gap-4">
                <DateBlock date={nextAppointment.appointmentDate} tone="dark" />
                <div className="min-w-0">
                  <p className="text-sm text-brand-100"><LocalizedText text="Your appointment" /> · <RelativeDay date={nextAppointment.appointmentDate} className="font-semibold text-white" /></p>
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">{getDoctorName(nextAppointment.Doctor || nextAppointment.doctor)}</h2>
                  <p className="mt-1 text-sm text-brand-100">{getSpecializationName(nextAppointment.Doctor || nextAppointment.doctor)}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-50">
                    <span className="inline-flex items-center gap-1.5"><Clock size={15} aria-hidden="true" />{formatDate(nextAppointment.appointmentDate)}, {formatTime(nextAppointment.appointmentTime)}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden="true" />{getAppointmentLocation(nextAppointment)}</span>
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button as={Link} to="/appointments" variant="warm"> <LocalizedText text="View appointment" /> </Button>
                    <Button as={Link} to="/appointments" variant="secondary" className="border-white/25 bg-white/10 text-white hover:bg-white/15"> <LocalizedText text="Reschedule" /> </Button>
                  </div>
                </div>
              </div>
            ) : prioritySlot ? (
              <div className="mt-4 flex gap-4">
                <DateBlock date={prioritySlot.availableDate} tone="dark" />
                <div className="min-w-0">
                  <p className="text-sm text-brand-100"><LocalizedText text="Upcoming Doctor Visit" /> · <RelativeDay date={prioritySlot.availableDate} className="font-semibold text-white" /></p>
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">{priorityDoctor?.User?.name || 'Doctor visiting your village'}</h2>
                  <p className="mt-1 text-sm text-brand-100">{priorityDoctor?.Specialization?.name || 'Healthcare consultation'}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-50">
                    <span className="inline-flex items-center gap-1.5"><Clock size={15} aria-hidden="true" />{formatTimeRange(prioritySlot)}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden="true" />{formatLocation(prioritySlot)}</span>
                  </p>
                  <Button as={Link} to="/appointments" variant="warm" className="mt-5"> <LocalizedText text="Book Appointment" /> </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 max-w-lg">
                <h2 className="font-display text-2xl font-semibold leading-tight">No doctor visit is scheduled for your village yet</h2>
                <p className="mt-3 text-sm leading-6 text-brand-100">
                  Check the village visits page again later or explore doctors and their latest published schedules.
                </p>
                <Button as={Link} to="/doctors" variant="warm" className="mt-5"> <LocalizedText text="Find Doctors" /> </Button>
              </div>
            )}
          </div>
          <div className="border-t border-white/10 bg-white/[0.04] p-5 sm:p-7 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white"><LocalizedText text="Next 14 days in your village" /></p>
              <Link to="/village-visits" className="text-xs font-semibold text-turmeric-100 hover:text-white"><LocalizedText text="View all" /></Link>
            </div>
            <div className="mt-4 rounded-lg bg-paper-raised p-2 text-slate-900">
              <DayStrip days={14} marked={villageSchedules.map((slot) => slot.availableDate)} label="Doctor visits in the next 14 days" />
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-brand-100">
              <span className="h-1.5 w-1.5 rounded-full bg-turmeric-400" aria-hidden="true" /> <LocalizedText text="A doctor visit is posted for this day" />
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((item) => (
          <StatCard key={item.label} {...item} />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard
          title="Upcoming Village Visits"
          action={
            <Button as={Link} to="/village-visits" variant="ghost" size="sm"> <LocalizedText text="View all" /> </Button>
          }
        >
          {scheduleLoading ? (
            <SkeletonList rows={3} label="Loading village visits..." />
          ) : villageSchedules.length > 0 ? (
            <div className="grid gap-3">
              {villageSchedules.slice(0, 3).map((slot) => (
                <VillageScheduleCard key={slot.id} slot={slot} onBook={() => navigate('/appointments')} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MapPin}
              motif="village"
              title="No doctor visit is scheduled for your village yet"
              text="You can explore doctors in nearby areas or check again after doctors publish new village visits."
            />
          )}
        </SectionCard>

        <div className="space-y-5">
          <SectionCard
            title="Recent records"
            action={<Button as={Link} to="/records" variant="ghost" size="sm"> <LocalizedText text="View all" /> </Button>}
          >
            {loading ? (
              <SkeletonList rows={2} label="Loading records..." />
            ) : recentRecords.length > 0 ? (
              <ul className="divide-y divide-line">
                {recentRecords.map((record) => (
                  <li key={record.id}>
                    <Link to="/records" className="flex items-center gap-3 py-3 hover:bg-paper-sunken/60">
                      <DateBlock date={record.visitDate || String(record.createdAt || '').slice(0, 10)} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-950">{record.diagnosis || 'Consultation'}</p>
                        <p className="truncate text-xs text-slate-500">{getDoctorName(record.Doctor || record.doctor)}{(record.Prescriptions || record.prescriptions || []).length ? ` · ${(record.Prescriptions || record.prescriptions).length} ℞` : ''}</p>
                      </div>
                      <ChevronRight size={16} className="text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600"><LocalizedText text="Your visit notes and prescriptions will appear here after a consultation." /></p>
            )}
          </SectionCard>

          <SectionCard title="My Upcoming Appointment">
            {loading ? (
              <SkeletonList rows={1} label="Loading appointments..." />
            ) : upcomingAppointments.length > 0 ? (
              <div className="space-y-3">
                {upcomingAppointments.slice(0, 2).map((appointment) => (
                  <AppointmentCard key={appointment.id} appointment={appointment} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No appointment booked yet"
                text="Book a doctor visit when an open slot is available for your village."
                action={
                  <Button as={Link} to="/appointments" variant="secondary"> <LocalizedText text="Book appointment" /> </Button>
                }
              />
            )}
          </SectionCard>
        </div>
      </section>

      <AiSymptomAssistant compact doctorLimit={2} />

      <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <SectionCard title="Find Doctors" action={<Button as={Link} to="/doctors" variant="ghost" size="sm"> <LocalizedText text="View all" /> </Button>}>
          {loading ? (
            <SkeletonList rows={2} label="Loading doctors..." />
          ) : doctors.length > 0 ? (
            <div className="space-y-3">
              {doctors.slice(0, 2).map((doctor) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  nextSlot={firstOpenSlot(doctorSlots[doctor.id] || [])}
                  onSchedule={() => navigate(`/doctors/${doctor.id}`)}
                  onBook={() => navigate('/appointments')}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon={Stethoscope} title="No doctors available yet" text="Doctor profiles will appear after registration." />
          )}
        </SectionCard>

        <SectionCard title="Shortcuts">
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              { to: '/prescriptions', icon: Pill, title: 'Prescriptions', count: prescriptionCount },
              { to: '/ai-assistant', icon: Bot, title: 'AI Assistant', count: 'Ready' },
              { to: '/notifications', icon: Bell, title: 'Notifications', count: notifications.length },
              { to: '/communications', icon: Phone, title: 'Call Agent', count: 'Request a keypad call' },
              { to: '/receipts', icon: ReceiptText, title: 'Receipts', count: null },
              { to: '/village-visits', icon: MapPin, title: 'Village Visits', count: villageSchedules.length }
            ].map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="link-card flex items-center gap-3 rounded-lg border border-line bg-white p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                    <item.icon size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-950"><LocalizedText text={item.title} /></span>
                    {item.count !== null && (
                      <span className="block truncate text-xs text-slate-500">
                        {typeof item.count === 'number' ? <>{item.count} <LocalizedText text="items" /></> : <LocalizedText text={item.count} />}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      </section>
    </DashboardLayout>
  );
}

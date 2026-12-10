import { clinicDate } from '../utils/availability';
import { useSlotClock } from '../state/useSlotClock';
import { useLocale } from '../state/LocaleContext';
import LocalizedText from '../components/LocalizedText';
import { apiError } from '../utils/apiError';
import DoctorVerificationPanel from '../components/DoctorVerificationPanel';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, ChevronDown, ClipboardList, FileText, MapPinned, Pill, Plus, Stethoscope, Users } from 'lucide-react';
import AiClinicalNoteAssistant from '../components/AiClinicalNoteAssistant';
import AiFollowUpAssistant from '../components/AiFollowUpAssistant';
import AiPrescriptionOcrAssistant from '../components/AiPrescriptionOcrAssistant';
import AppointmentCard from '../components/AppointmentCard';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { DateBlock, RelativeDay } from '../components/DateBlock';
import { SkeletonList } from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import PreVisitSummary from '../components/PreVisitSummary';
import AllergyWarnings from '../components/AllergyWarnings';
import { useFeatures } from '../state/useFeatures';
import RecordCard from '../components/RecordCard';
import SectionCard from '../components/SectionCard';
import StatCard from '../components/StatCard';
import VillageScheduleCard from '../components/VillageScheduleCard';
import DashboardLayout from '../layouts/DashboardLayout';
import { fetchAppointments, updateAppointment } from '../api/appointments';
import { fetchAvailability } from '../api/availability';
import { createPrescription } from '../api/prescriptions';
import { createRecord, fetchRecords } from '../api/records';
import { useAuth } from '../state/AuthContext';
import { formatDate, formatTime, getLocalDateISO, getPatientName, sortAppointments, sortSlots, timeToMinutes } from '../utils/formatters';



export default function DoctorDashboard() {
  const { translate } = useLocale();
  const { user } = useAuth();
  const features = useFeatures();
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [availability, setAvailability] = useState([]);
  const slotNow = useSlotClock(availability);
  const today = clinicDate(availability);
  const [activeVisit, setActiveVisit] = useState(null);
  const [visitForm, setVisitForm] = useState({
    diagnosis: '',
    treatment: '',
    notes: '',
    visitDate: today,
    medicines: '',
    dosageInstructions: ''
  });
  const [loading, setLoading] = useState(true);
  const [savingVisit, setSavingVisit] = useState(false);
  const [error, setError] = useState('');
  const doctorId = user?.doctorId;
  const visitPanel = useRef(null);
  // Bring the visit workspace into view when a visit starts (presentation only).
  useEffect(() => {
    if (activeVisit && visitPanel.current?.scrollIntoView) visitPanel.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeVisit?.id]);

  useEffect(() => {
    const load = async () => {
      if (!doctorId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const [apptData, recordData, availabilityData] = await Promise.all([
          fetchAppointments({ doctorId }),
          fetchRecords({ doctorId }),
          fetchAvailability({ doctorId })
        ]);
        setAppointments(sortAppointments(apptData || []));
        setRecords(recordData || []);
        setAvailability(sortSlots(availabilityData || []));
      } catch (err) {
        setError(apiError(err, 'We could not load your doctor workspace.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [doctorId]);

  const bookedAppointments = appointments.filter((item) => item.status === 'booked');
  const todayAppointments = bookedAppointments.filter((item) => item.appointmentDate === today);
  const upcomingVisits = availability.filter((slot) => slot.status !== 'cancelled' && !slot.started && (!slot.startsAt || Date.parse(slot.startsAt) > slotNow));
  const todayVisits = upcomingVisits.filter((slot) => slot.availableDate === today);

  const stats = [
    { label: "Today's Appointments", value: todayAppointments.length, icon: CalendarCheck, to: '/appointments' },
    { label: 'Upcoming Village Visits', value: upcomingVisits.length, icon: MapPinned, to: '/doctor/schedule' },
    { label: 'Patients Seen', value: records.length, icon: Users, to: '/records' },
    { label: 'Pending Appointments', value: bookedAppointments.length, icon: ClipboardList, to: '/appointments' }
  ];

  const startVisit = (appointment) => {
    setActiveVisit(appointment);
    setVisitForm({
      diagnosis: '',
      treatment: '',
      notes: '',
      visitDate: appointment.appointmentDate || today,
      medicines: '',
      dosageInstructions: ''
    });
  };

  const hasVisitFormContent = ['diagnosis', 'treatment', 'notes', 'medicines', 'dosageInstructions']
    .some((field) => Boolean(visitForm[field]?.trim()));

  const applyClinicalNoteDraft = (draft) => {
    setVisitForm((current) => ({
      ...current,
      diagnosis: draft.diagnosis || '',
      treatment: draft.treatment || '',
      notes: draft.notes || '',
      medicines: draft.medicines || '',
      dosageInstructions: draft.dosageInstructions || ''
    }));
  };

  const hasPrescriptionFormContent = ['medicines', 'dosageInstructions']
    .some((field) => Boolean(visitForm[field]?.trim()));

  const applyPrescriptionOcrDraft = (draft) => {
    setVisitForm((current) => ({
      ...current,
      medicines: draft.medicines || '',
      dosageInstructions: draft.dosageInstructions || ''
    }));
  };

  const handleVisitSubmit = async (event) => {
    event.preventDefault();
    if (!activeVisit) return;
    if ((visitForm.medicines && !visitForm.dosageInstructions) || (!visitForm.medicines && visitForm.dosageInstructions)) {
      setError('Enter both medicines and dosage instructions to create a prescription.');
      return;
    }
    setSavingVisit(true);
    setError('');
    try {
      const record = await createRecord({
        patientId: activeVisit.patientId,
        doctorId,
        diagnosis: visitForm.diagnosis,
        treatment: visitForm.treatment,
        notes: visitForm.notes,
        visitDate: visitForm.visitDate
      });
      let recordForState = record;
      if (visitForm.medicines && visitForm.dosageInstructions) {
        const prescription = await createPrescription({
          medicalRecordId: record.id,
          patientId: activeVisit.patientId,
          doctorId,
          medicines: visitForm.medicines,
          dosageInstructions: visitForm.dosageInstructions
        });
        recordForState = { ...record, Prescriptions: [...(record.Prescriptions || []), prescription] };
      }
      const updated = await updateAppointment(activeVisit.id, { status: 'completed' });
      setAppointments((list) => list.map((item) => (item.id === updated.id ? updated : item)));
      setRecords((list) => [recordForState, ...list]);
      setActiveVisit(null);
    } catch (err) {
      setError(apiError(err, 'We could not complete this visit.'));
    } finally {
      setSavingVisit(false);
    }
  };

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const todayTimeline = [...todayAppointments].sort((x, y) => String(x.appointmentTime).localeCompare(String(y.appointmentTime)));
  const nowIndex = todayTimeline.findIndex((item) => timeToMinutes(item.appointmentTime) > nowMinutes);
  const nextPatient = bookedAppointments[0];

  return (
    <DashboardLayout role="doctor" title="Doctor Dashboard" subtitle="Manage village visits, appointments, and care records">
      <DoctorVerificationPanel onStatus={setVerificationStatus} />
      {verificationStatus === 'verified' && <>

      <PageHeader
        title="Today's clinic"
        text="Publish village visits, see appointment queues, and complete consultations with records and prescriptions."
        meta={<p className="text-sm font-semibold text-slate-700">{formatDate(today)}</p>}
        action={
          <Button as={Link} to="/doctor/schedule" icon={Plus}> <LocalizedText text="Add Village Visit" /> </Button>
        }
      />

      {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((item) => (
          <StatCard key={item.label} {...item} />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard title="Today" description="Booked patients for today, in time order.">
          {loading ? (
            <SkeletonList rows={3} label="Loading today's work..." />
          ) : todayTimeline.length > 0 ? (
            <ol className="relative space-y-1 pl-5 before:absolute before:inset-y-2 before:left-[7px] before:w-px before:bg-line">
              {todayTimeline.map((appointment, index) => (
                <React.Fragment key={appointment.id}>
                  {index === nowIndex && (
                    <li aria-label="Now" className="relative flex items-center gap-2 py-1 text-xs font-semibold text-earth-700">
                      <span className="absolute -left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-earth-600 ring-1 ring-earth-600" aria-hidden="true" />
                      <span className="h-px flex-1 bg-earth-600/40" aria-hidden="true" /> <LocalizedText text="Now" />
                    </li>
                  )}
                  <li className="relative flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-paper-sunken">
                    <span className={`absolute -left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white ring-1 ${index < nowIndex || nowIndex === -1 ? 'bg-slate-300 ring-slate-300' : 'bg-brand-600 ring-brand-600'}`} aria-hidden="true" />
                    <span className="w-16 shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatTime(appointment.appointmentTime)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-950">{getPatientName(appointment.Patient || appointment.patient)}</span>
                      <span className="block truncate text-xs text-slate-500">{appointment.reason || appointment.village || 'Patient visit'}</span>
                    </span>
                    <Badge label={appointment.status} variant={appointment.status} />
                    <Button size="sm" variant="secondary" icon={Stethoscope} onClick={() => startVisit(appointment)} disabled={savingVisit}> <LocalizedText text="Start visit" /> </Button>
                  </li>
                </React.Fragment>
              ))}
            </ol>
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title="No patients booked for today"
              text="Booked visits for today will line up here in time order."
            />
          )}
        </SectionCard>

        <div className="space-y-5">
          <section aria-labelledby="next-patient" className="rounded-panel bg-brand-950 p-5 text-white sm:p-6">
            <p id="next-patient" className="text-xs font-semibold uppercase tracking-[0.14em] text-turmeric-100"><LocalizedText text="Next patient" /></p>
            {loading ? (
              <div className="mt-4 h-16 rounded bg-white/10" aria-hidden="true" />
            ) : nextPatient ? (
              <div className="mt-4 flex gap-4">
                <DateBlock date={nextPatient.appointmentDate} tone="dark" />
                <div className="min-w-0">
                  <p className="font-display text-2xl font-semibold leading-tight">{getPatientName(nextPatient.Patient || nextPatient.patient)}</p>
                  <p className="mt-1 text-sm text-brand-100">
                    <RelativeDay date={nextPatient.appointmentDate} className="font-semibold text-white" /> · {formatTime(nextPatient.appointmentTime)}
                  </p>
                  {nextPatient.reason && <p className="mt-2 line-clamp-2 text-sm text-brand-50">{nextPatient.reason}</p>}
                  <Button variant="warm" size="sm" className="mt-4" icon={Stethoscope} onClick={() => startVisit(nextPatient)} disabled={savingVisit}> <LocalizedText text="Start visit" /> </Button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-brand-100"><LocalizedText text="Booked patient visits will appear here." /></p>
            )}
          </section>

          <SectionCard title="Today's Schedule">
            {loading ? (
              <SkeletonList rows={1} label="Loading today's work..." />
            ) : todayVisits.length > 0 ? (
              <div className="space-y-3">
                {todayVisits.map((slot) => (
                  <VillageScheduleCard key={slot.id} slot={slot} showDoctor={false} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MapPinned}
                motif="route"
                title="No village visit planned for today"
                text="Publish a visit when you know which village you will serve next."
                action={
                  <Button as={Link} to="/doctor/schedule" variant="secondary"> <LocalizedText text="Plan a Village Visit" /> </Button>
                }
              />
            )}
          </SectionCard>
        </div>
      </section>

      {activeVisit && (
        <section ref={visitPanel} aria-labelledby="complete-visit-title" className="scroll-mt-24 rounded-panel border-2 border-brand-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow"><LocalizedText text="Visit in progress" /></p>
              <h2 id="complete-visit-title" className="mt-1 font-display text-xl font-semibold text-slate-950">
                <LocalizedText text="Complete Visit" />: {getPatientName(activeVisit.Patient || activeVisit.patient)}
              </h2>
            </div>
            <p className="text-sm text-slate-600">{formatDate(activeVisit.appointmentDate)}, {formatTime(activeVisit.appointmentTime)}</p>
          </div>
          <div className="grid gap-0 lg:grid-cols-[1.3fr_1fr]">
            <form className="grid content-start gap-4 p-5 md:grid-cols-2" onSubmit={handleVisitSubmit}>
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Visit date" /> <input
                  type="date"
                  value={visitForm.visitDate}
                  onChange={(event) => setVisitForm((current) => ({ ...current, visitDate: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Diagnosis" /> <input
                  value={visitForm.diagnosis}
                  onChange={(event) => setVisitForm((current) => ({ ...current, diagnosis: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-slate-700 md:col-span-2"> <LocalizedText text="Treatment" /> <input
                  value={visitForm.treatment}
                  onChange={(event) => setVisitForm((current) => ({ ...current, treatment: event.target.value }))}
                  className="field-control mt-1.5 h-11"
                />
              </label>
              <fieldset className="grid gap-4 rounded-lg bg-paper-sunken p-4 md:col-span-2 md:grid-cols-2">
                <legend className="sr-only"><LocalizedText text="Prescription" /></legend>
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 md:col-span-2"><Pill size={16} className="text-brand-700" aria-hidden="true" /> <LocalizedText text="Prescription" /> <span className="font-normal text-slate-500">· <LocalizedText text="optional" /></span></p>
                <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Medicines" /> <input
                    value={visitForm.medicines}
                    onChange={(event) => setVisitForm((current) => ({ ...current, medicines: event.target.value }))}
                    className="field-control mt-1.5 h-11"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Dosage instructions" /> <input
                    value={visitForm.dosageInstructions}
                    onChange={(event) => setVisitForm((current) => ({ ...current, dosageInstructions: event.target.value }))}
                    className="field-control mt-1.5 h-11"
                  />
                </label>
                {features.allergyCheck && (
                  <AllergyWarnings
                    allergies={(activeVisit.Patient || activeVisit.patient)?.allergies}
                    medicines={visitForm.medicines}
                  />
                )}
              </fieldset>
              <label className="block text-sm font-medium text-slate-700 md:col-span-2"> <LocalizedText text="Notes" /> <textarea
                  value={visitForm.notes}
                  onChange={(event) => setVisitForm((current) => ({ ...current, notes: event.target.value }))}
                  rows={3}
                  className="field-control mt-1.5 py-2.5 leading-6"
                />
              </label>
              <AiFollowUpAssistant key={`followup-${activeVisit.id}`}
                patientId={activeVisit.patientId}
                sourceAppointmentId={activeVisit.id}
                visitDate={visitForm.visitDate}
                visitForm={visitForm}
                disabled={savingVisit}
              />
              <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end md:col-span-2">
                <Button variant="secondary" onClick={() => setActiveVisit(null)} disabled={savingVisit}> <LocalizedText text="Close" /> </Button>
                <Button type="submit" loading={savingVisit} disabled={savingVisit}>
                  {savingVisit ? 'Saving...' : 'Complete Visit'}
                </Button>
              </div>
            </form>
            <aside aria-label="Visit assistants" className="space-y-3 border-t border-line bg-paper/60 p-5 lg:border-l lg:border-t-0">
              <RailSection title="Pre-visit summary">
                <PreVisitSummary key={`summary-${activeVisit.id}`} appointmentId={activeVisit.id} />
              </RailSection>
              <RailSection title="Clinical note draft">
                <AiClinicalNoteAssistant
                  key={activeVisit.id}
                  onApply={applyClinicalNoteDraft}
                  hasExistingValues={hasVisitFormContent}
                  disabled={savingVisit}
                />
              </RailSection>
              <RailSection title="Read a paper prescription">
                <AiPrescriptionOcrAssistant
                  key={`ocr-${activeVisit.id}`}
                  onApply={applyPrescriptionOcrDraft}
                  hasExistingValues={hasPrescriptionFormContent}
                  disabled={savingVisit}
                />
              </RailSection>
            </aside>
          </div>
        </section>
      )}

      <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <SectionCard title="Recent Appointments" action={<Button as={Link} to="/appointments" variant="ghost" size="sm"> <LocalizedText text="View all" /> </Button>}>
          {loading ? (
            <SkeletonList rows={2} label="Loading appointments..." />
          ) : bookedAppointments.length > 0 ? (
            <div className="space-y-3">
              {bookedAppointments.slice(0, 3).map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  role="doctor"
                  onComplete={startVisit}
                  updating={savingVisit && activeVisit?.id === appointment.id}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon={CalendarCheck} title="No pending appointments" text="Booked patient visits will appear here." />
          )}
        </SectionCard>

        <SectionCard title="Recent Medical Notes" action={<Button as={Link} to="/records" variant="ghost" size="sm"> <LocalizedText text="View all" /> </Button>}>
          {loading ? (
            <SkeletonList rows={2} label="Loading records..." />
          ) : records.length > 0 ? (
            <div className="space-y-3">
              {records.slice(0, 3).map((record) => (
                <RecordCard key={record.id} record={record} />
              ))}
            </div>
          ) : (
            <EmptyState icon={FileText} title="No medical records yet" text="Records appear after you complete a patient visit." />
          )}
        </SectionCard>
      </section>

      <nav aria-label={translate('Quick Actions')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: '/doctor/schedule', icon: MapPinned, title: 'Add Village Visit', text: 'Publish state, district, taluka, village, date, and time.' },
          { to: '/appointments', icon: CalendarCheck, title: 'View Appointments', text: 'Today, upcoming, completed, and cancelled.' },
          { to: '/records', icon: FileText, title: 'Patient Records', text: 'Review and manage consultation notes.' },
          { to: '/prescriptions', icon: Pill, title: 'Prescriptions', text: 'View digital prescription documents.' }
        ].map((item) => (
          <Link key={item.to} to={item.to} className="link-card flex gap-3 rounded-lg border border-line bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700"><item.icon size={18} aria-hidden="true" /></span>
            <span>
              <span className="block text-sm font-semibold text-slate-950"><LocalizedText text={item.title} /></span>
              <span className="mt-0.5 block text-xs leading-5 text-slate-600"><LocalizedText text={item.text} /></span>
            </span>
          </Link>
        ))}
      </nav>
      </>}
    </DashboardLayout>
  );
}

/** Collapsible right-rail section. Native <details> keeps the child mounted, so its state survives collapsing. */
function RailSection({ title, children }) {
  return (
    <details open className="group rounded-lg border border-line bg-white">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
        <LocalizedText text={title} />
        <ChevronDown size={16} className="text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-line p-3">{children}</div>
    </details>
  );
}

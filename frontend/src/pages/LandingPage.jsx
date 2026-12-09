import LocalizedText from '../components/LocalizedText';
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarCheck, Clock, FileHeart, Languages, MapPin, Phone, Pill, ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import Brand from '../components/Brand';
import Button from '../components/Button';
import LanguageSelector from '../components/LanguageSelector';
import { CalendarMotif, RouteMotif, VillageMotif } from '../components/Motifs';
import { useLocale } from '../state/LocaleContext';
import heroImage from '../assets/rural-care-hero.png';

const T = ({ children }) => <LocalizedText text={children} />;

const steps = [
  { day: '1', title: 'Register Your Village', text: 'Pick your village once, when you sign up.' },
  { day: '2', title: 'Find Doctor Visits', text: 'See which doctors visit your village, and when.' },
  { day: '3', title: 'Book Appointment', text: 'Book an open slot from your phone. No queue at the gate.' }
];

const smallFeatures = [
  { icon: FileHeart, title: 'Medical Records', text: 'Visit notes stay with you, so the next doctor sees them.' },
  { icon: Bell, title: 'Notifications', text: 'Booking changes and new records arrive as updates.' },
  { icon: Languages, title: 'Your language', text: 'English, Hindi or Marathi. Switch any time.' },
  { icon: ShieldCheck, title: 'Checked doctors', text: 'Doctors post visits only after an admin review.' }
];

function PostedNotice() {
  return (
    <div className="relative w-[17rem] rotate-[-1.5deg] rounded-lg border border-line bg-paper-raised p-4 shadow-soft">
      <span aria-hidden="true" className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-turmeric-400 ring-4 ring-paper" />
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-slate-500"><T>Village visit notice</T></p>
      <p className="mt-2 font-display text-lg font-semibold leading-snug text-slate-950"><T>General physician visiting</T></p>
      <dl className="mt-3 space-y-1.5 text-sm text-slate-700">
        <div className="flex items-center gap-2"><dt className="sr-only"><T>Where</T></dt><MapPin size={15} className="text-field-700" aria-hidden="true" /><dd><T>Village health centre</T></dd></div>
        <div className="flex items-center gap-2"><dt className="sr-only"><T>When</T></dt><Clock size={15} className="text-field-700" aria-hidden="true" /><dd><T>Thursday, 10:00 am – 1:00 pm</T></dd></div>
      </dl>
      <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-700"><span className="h-1.5 w-1.5 rounded-full bg-success-600" aria-hidden="true" /><T>Open slots</T></span>
        <span className="text-[0.7rem] text-slate-500"><T>Example of a posted visit</T></span>
      </div>
    </div>
  );
}

function ScheduleFragment() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      {[
        ['Mon', '12', '9:00 am – 12:00 pm', 'Open slots'],
        ['Thu', '15', '10:00 am – 1:00 pm', 'Open slots'],
        ['Sat', '17', '2:00 pm – 4:00 pm', 'Fully Booked']
      ].map(([dow, date, time, state]) => (
        <div key={date} className="flex items-center gap-3 rounded-lg border border-line bg-white p-3">
          <div className="flex w-11 shrink-0 flex-col items-center rounded-md bg-paper-sunken py-1">
            <span className="text-[0.65rem] font-semibold uppercase text-slate-500"><T>{dow}</T></span>
            <span className="font-display text-lg font-semibold leading-none text-slate-950">{date}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900"><T>General physician visiting</T></p>
            <p className="text-xs text-slate-500">{time}</p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${state === 'Open slots' ? 'bg-success-50 text-success-700' : 'bg-paper-sunken text-slate-500'}`}><T>{state}</T></span>
        </div>
      ))}
    </div>
  );
}

function PrescriptionFragment() {
  return (
    <div aria-hidden="true" className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-center justify-between border-b border-dashed border-line pb-2">
        <p className="font-display text-base font-semibold text-slate-950">℞</p>
        <p className="text-xs text-slate-500"><T>After the visit</T></p>
      </div>
      {[
        ['Paracetamol 500 mg', 'One tablet after food · morning and night · 3 days'],
        ['ORS sachet', 'One sachet in one litre of water · sip through the day']
      ].map(([name, dose]) => (
        <div key={name} className="flex gap-3 py-2.5">
          <Pill size={16} className="mt-0.5 shrink-0 text-brand-600" />
          <div>
            <p className="text-sm font-semibold text-slate-900">{name}</p>
            <p className="text-xs leading-5 text-slate-600"><T>{dose}</T></p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const { t, translate } = useLocale();

  return (
    <div className="min-h-screen bg-paper text-slate-950">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:shadow-soft"><T>Skip to content</T></a>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link to="/" aria-label={translate('Arogya Rural home')} className="min-w-0"><Brand /></Link>
          <nav aria-label={translate('Sections')} className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#problem" className="hover:text-brand-800"><T>Why</T></a>
            <a href="#how" className="hover:text-brand-800"><T>How it works</T></a>
            <a href="#features" className="hover:text-brand-800"><T>Features</T></a>
            <a href="#ai" className="hover:text-brand-800">AI</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSelector compact />
            <Button as={Link} to="/login" variant="secondary" size="sm"> <T>Login</T> </Button>
            <Button as={Link} to="/register" size="sm" className="hidden sm:inline-flex"> <T>Register</T> </Button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="medical-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:pb-20 lg:pt-16">
            <div className="min-w-0">
              <p className="eyebrow"><T>A notice board for village doctor visits</T></p>
              <h1 className="mt-4 font-display text-[2.4rem] font-semibold leading-[1.08] text-slate-950 sm:text-5xl lg:text-[3.6rem]">
                {t.heroTitle}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-700 sm:text-lg">{t.heroText}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button as={Link} to="/register" size="lg" icon={MapPin}> <T>Find a Doctor</T> </Button>
                <Button as={Link} to="/login" variant="secondary" size="lg" icon={Stethoscope}> <T>Doctor Login</T> </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                {['Visits posted by the doctors themselves', 'Book only real open slots', 'Records stay with you'].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-turmeric-400" aria-hidden="true" />
                    <T>{item}</T>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative min-w-0">
              <img
                src={heroImage}
                alt="Doctor visiting a rural village community health camp"
                className="aspect-[4/3] w-full rounded-panel object-cover object-[50%_40%] ring-1 ring-line sm:aspect-[16/11]"
              />
              <div className="relative z-10 mx-auto -mt-10 w-fit sm:absolute sm:-bottom-8 sm:left-6 sm:mt-0">
                <PostedNotice />
              </div>
            </div>
          </div>
        </section>

        {/* Problem */}
        <section id="problem" className="scroll-mt-20 border-y border-line bg-paper-raised">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:items-center">
            <div>
              <p className="eyebrow"><T>The rural healthcare gap</T></p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950 sm:text-[2.6rem]">
                <T>Nobody should travel 20–30 km to learn the doctor is not coming today.</T>
              </h2>
              <div className="relative mt-8 rounded-panel bg-paper-sunken px-4 pb-3 pt-6">
                <RouteMotif className="h-auto w-full text-brand-700" />
                <div className="mt-1 flex justify-between text-xs font-semibold text-slate-600">
                  <span><T>Your village</T></span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-earth-700 ring-1 ring-line">20–30 km</span>
                  <span><T>Nearest clinic</T></span>
                </div>
              </div>
            </div>
            <div className="space-y-6 text-base leading-7 text-slate-700">
              <p><T>Village doctors change the place, day and hours as needs change.</T></p>
              <p><T>Word of mouth costs people a day's work. Here the doctor posts the visit, and the village sees it first.</T></p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="eyebrow"><T>How Arogya Rural works</T></p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950">
              <T>Village first. Appointment second. Records always available.</T>
            </h2>
          </div>
          <ol className="relative mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
            <span aria-hidden="true" className="absolute left-6 top-6 hidden h-px w-[calc(100%-3rem)] border-t-2 border-dashed border-brand-200 md:block" />
            {steps.map((step) => (
              <li key={step.day} className="relative flex gap-4 md:block">
                <span className="relative z-10 inline-flex rounded-xl bg-paper p-0.5">
                  <CalendarMotif day={step.day} className="h-12 w-12 text-brand-700" />
                </span>
                <div className="md:mt-5">
                  <h3 className="text-lg font-semibold text-slate-950"><T>{step.title}</T></h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600"><T>{step.text}</T></p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Features bento */}
        <section id="features" className="scroll-mt-20 bg-paper-sunken">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="max-w-2xl">
              <p className="eyebrow"><T>Platform features</T></p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950">
                <T>Built for village visits, not generic hospital queues.</T>
              </h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-6">
              <article className="surface p-6 md:col-span-3 md:row-span-2">
                <CalendarCheck size={22} className="text-brand-700" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold text-slate-950"><T>Village Doctor Schedule</T></h3>
                <p className="mt-1 text-sm leading-6 text-slate-600"><T>Village, date and hours for every visit. Full days are marked.</T></p>
                <div className="mt-5"><ScheduleFragment /></div>
              </article>
              <article className="surface p-6 md:col-span-3 md:row-span-2">
                <Pill size={22} className="text-brand-700" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold text-slate-950"><T>Digital Prescriptions</T></h3>
                <p className="mt-1 text-sm leading-6 text-slate-600"><T>Medicine and dose, written once. Read it at home or print it for the chemist.</T></p>
                <div className="mt-5"><PrescriptionFragment /></div>
              </article>
              {smallFeatures.map((item) => (
                <article key={item.title} className="rounded-lg border border-line bg-paper-raised p-5 md:col-span-3 lg:col-span-3 xl:col-span-3">
                  <div className="flex items-start gap-3">
                    <item.icon size={20} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold text-slate-950"><T>{item.title}</T></h3>
                      <p className="mt-1 text-sm leading-6 text-slate-600"><T>{item.text}</T></p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* AI */}
        <section id="ai" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <div className="overflow-hidden rounded-panel bg-brand-950 text-white">
            <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-turmeric-100">
                  <Sparkles size={17} aria-hidden="true" /> <T>Smarter Healthcare Assistance</T>
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold leading-tight"><T>AI support for clearer healthcare choices</T></h2>
                <p className="mt-4 max-w-xl text-sm leading-6 text-brand-100">
                  <T>Say how you feel in your own words. See how urgent it sounds. It does not diagnose.</T>
                </p>
                <p className="mt-6 rounded-lg border border-white/15 bg-white/5 p-4 text-sm leading-6 text-brand-50">{t.aiSafety}</p>
              </div>
              <div className="flex flex-col justify-between gap-4 rounded-lg bg-danger-700 p-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/80"><T>Emergency</T></p>
                  <p className="mt-2 font-display text-2xl font-semibold leading-snug"><T>Chest pain, trouble breathing or someone unconscious? Call 108 now.</T></p>
                </div>
                <a href="tel:108" className="inline-flex h-12 w-fit items-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-danger-700 hover:bg-danger-50">
                  <Phone size={18} aria-hidden="true" /> <T>Call 108</T>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Doctor CTA */}
        <section className="bg-earth-700 text-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="text-sm font-semibold text-earth-100"><T>Are you a doctor serving rural communities?</T></p>
              <h2 className="mt-2 max-w-3xl font-display text-2xl font-semibold leading-snug sm:text-3xl">
                <T>Post your village visits, and patients know when care is near.</T>
              </h2>
            </div>
            <Link to="/register" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-earth-700 hover:bg-earth-50">
              <T>Join as Doctor</T> <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-paper">
        <VillageMotif className="mx-auto h-12 w-full max-w-6xl px-4 text-line-strong sm:px-6" />
        <div className="mx-auto grid max-w-6xl gap-6 border-t border-line px-4 py-8 text-sm text-slate-600 sm:px-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <Brand />
            <p className="max-w-xl leading-6">{t.aiSafety}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 md:justify-end">
            <Link to="/login" className="font-semibold text-slate-800 hover:text-brand-700"><T>Login</T></Link>
            <Link to="/register" className="font-semibold text-slate-800 hover:text-brand-700"><T>Register</T></Link>
            <LanguageSelector />
          </div>
        </div>
      </footer>
    </div>
  );
}

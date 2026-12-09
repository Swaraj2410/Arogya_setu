import { useLocale } from '../state/LocaleContext';
import { registrationErrors, optionalNumber, PASSWORD_MIN, AGE_MAX } from '../utils/registration';
import LocalizedText from '../components/LocalizedText';
import { apiError } from '../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, HeartPulse, Mail, MapPinned, Stethoscope, UserRound } from 'lucide-react';
import Brand from '../components/Brand';
import Button from '../components/Button';
import Card from '../components/Card';
import LanguageSelector from '../components/LanguageSelector';
import LocationSelect from '../components/LocationSelect';
import { useAuth } from '../state/AuthContext';
import { useSpecializations } from '../state/useSpecializations';
import { formatLocation } from '../utils/formatters';



const initialForm = {
  name: '',
  email: '',
  role: 'patient',
  password: '',
  confirmPassword: '',
  specializationId: '',
  specializationName: '',
  medicalCouncilName: '',
  medicalCouncilRegistrationNumber: '',
  registrationState: '',
  registrationYear: '',
  qualification: '',
  experienceYears: '',
  consultationFee: '',
  age: '',
  gender: '',
  phone: '',
  address: '',
  bloodGroup: '',
  state: '',
  district: '',
  taluka: '',
  village: ''
};

// Display-only labels for the review step; the payload keys are unchanged.
const reviewLabels = {
  name: 'Full name',
  email: 'Email',
  role: 'Account type',
  specializationId: 'Specialization ID',
  specializationName: 'Specialization',
  medicalCouncilName: 'Medical council name',
  medicalCouncilRegistrationNumber: 'Claimed medical registration number',
  registrationState: 'Registration state',
  registrationYear: 'Registration year',
  qualification: 'Qualification',
  experienceYears: 'Experience years',
  consultationFee: 'Consultation fee',
  age: 'Age',
  gender: 'Gender',
  phone: 'Phone',
  address: 'Address',
  bloodGroup: 'Blood group',
  state: 'State',
  district: 'District',
  taluka: 'Taluka',
  village: 'Village'
};

export default function RegisterPage() {
  const { translate } = useLocale();
  const { register } = useAuth();
  const navigate = useNavigate();
  const specializations = useSpecializations();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isPatient = form.role === 'patient';
  const isDoctor = form.role === 'doctor';
  const steps = ['Account', isDoctor ? 'Professional Details' : 'Location', 'Profile', 'Review'];
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const locationLabel = useMemo(() => formatLocation(form, 'Select your village location'), [form.state, form.district, form.taluka, form.village]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const canContinue = () => Object.keys(registrationErrors(form,step)).length === 0;
  // Once errors are shown, re-check as the user types so each message disappears when its field is fixed.
  useEffect(() => {
    if (step < steps.length - 1 && Object.keys(errors).length) setErrors(registrationErrors(form, step));
  }, [form]); // eslint-disable-line react-hooks/exhaustive-deps
  // Fields with their own inline message; every other error is listed in the summary box.
  const inlineErrorKeys = step === 0 ? ['name', 'email', 'password', 'confirmPassword'] : step === 2 ? ['age'] : [];
  const summaryErrors = Object.entries(errors).filter(([key]) => !inlineErrorKeys.includes(key));
  const fieldError = (key) => errors[key] && <span role="alert" className="mt-1 block text-xs font-normal text-danger-700"><LocalizedText text={errors[key]} /></span>;

  const buildPayload = () => ({
    name: form.name.trim(),
    email: form.email.trim(),
    role: form.role,
    password: form.password,
    specializationId: isDoctor && form.specializationId ? Number(form.specializationId) : undefined,
    specializationName: isDoctor
      ? specializations.find((item) => String(item.id) === String(form.specializationId))?.name || form.specializationName
      : undefined,
    medicalCouncilName: isDoctor ? form.medicalCouncilName : undefined,
    medicalCouncilRegistrationNumber: isDoctor ? form.medicalCouncilRegistrationNumber : undefined,
    registrationState: isDoctor ? form.registrationState : undefined,
    registrationYear: isDoctor && form.registrationYear ? Number(form.registrationYear) : undefined,
    qualification: isDoctor ? form.qualification : undefined,
    experienceYears: isDoctor ? optionalNumber(form.experienceYears) : undefined,
    consultationFee: isDoctor ? optionalNumber(form.consultationFee) : undefined,
    age: isPatient && form.age ? Number(form.age) : undefined,
    gender: isPatient ? form.gender : undefined,
    phone: isPatient ? form.phone : undefined,
    address: isPatient ? form.address : undefined,
    bloodGroup: isPatient ? form.bloodGroup : undefined,
    state: isPatient ? form.state : undefined,
    district: isPatient ? form.district : undefined,
    taluka: isPatient ? form.taluka : undefined,
    village: isPatient ? form.village : undefined
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (step < steps.length - 1) {
      if (!canContinue()) {
        setErrors(registrationErrors(form,step));
        setError('Please complete the required fields before continuing.');
        return;
      }
      setError('');
      setErrors({});
      setStep((current) => current + 1);
      return;
    }

    if (loading) return;
    setErrors({});
    setError('');
    setLoading(true);
    try {
      const user = await register(buildPayload());
      navigate(`/${user.role}`);
    } catch (err) {
      setErrors(err.response?.data?.fieldErrors || {});
      setError(apiError(err, 'We could not create your account. Please check the details.'));
    } finally {
      setLoading(false);
    }
  };

  const villagePreview = (
    <div className="rounded-lg border border-field-100 bg-field-50 p-4">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-field-700">
        <MapPinned size={15} aria-hidden="true" /> <LocalizedText text="Your village" />
      </p>
      {isPatient && form.village ? (
        <>
          <p className="mt-2 font-display text-2xl font-semibold text-slate-950">{form.village}</p>
          <p className="mt-1 text-sm text-slate-600">{[form.taluka, form.district, form.state].filter(Boolean).join(', ')}</p>
        </>
      ) : (
        <p className="mt-2 text-sm leading-6 text-slate-600">{isPatient ? locationLabel : 'Doctors publish visit locations after login.'}</p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-paper text-slate-950">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link to="/" aria-label={translate('Arogya Rural home')} className="min-w-0">
            <Brand />
          </Link>
          <LanguageSelector compact />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:py-12">
        <aside className="space-y-5">
          <div>
            <p className="eyebrow"><LocalizedText text="Create your account" /></p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950 sm:text-4xl"> <LocalizedText text="Start with your village, then connect to care." /> </h1>
            <p className="mt-4 text-sm leading-6 text-slate-700">
              <LocalizedText text="Your village decides which doctor visits you see." />
            </p>
          </div>
          <div className="hidden lg:block">{villagePreview}</div>
        </aside>

        <section className="rounded-panel border border-line bg-white p-5 sm:p-8">
          <ol className="mb-8 grid grid-cols-4" aria-label={translate('Registration steps')}>
            {steps.map((label, index) => {
              const done = index < step;
              const current = index === step;
              return (
                <li key={label} aria-current={current ? 'step' : undefined} className="relative flex flex-col items-center text-center">
                  {index > 0 && (
                    <span aria-hidden="true" className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${index <= step ? 'bg-brand-500' : 'bg-line'}`} />
                  )}
                  <span
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-white ${
                      current ? 'bg-brand-700 text-white' : done ? 'bg-brand-100 text-brand-800' : 'border border-line-strong bg-white text-slate-500'
                    }`}
                  >
                    {done ? <CheckCircle2 size={16} aria-hidden="true" /> : index + 1}
                  </span>
                  <span className={`mt-2 px-1 text-xs font-semibold leading-tight ${current ? 'text-slate-950' : 'text-slate-500'}`}>
                    <LocalizedText text={label} />
                    {done && <span className="sr-only"> (completed)</span>}
                  </span>
                </li>
              );
            })}
          </ol>

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-950"><LocalizedText text="Basic Information" /></h2>
                  <p className="mt-1 text-sm text-slate-600"><LocalizedText text="Choose the role that matches how you will use Arogya Rural." /></p>
                </div>
                <fieldset>
                  <legend className="sr-only"><LocalizedText text="I am registering as" /></legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      ['patient', UserRound, 'Patient', 'Find village visits and book appointments.'],
                      ['doctor', Stethoscope, 'Doctor', 'Apply for professional verification.']
                    ].map(([role, Icon, title, text]) => (
                      <label key={role} className="relative block cursor-pointer">
                        <input
                          type="radio"
                          name="role"
                          value={role}
                          checked={form.role === role}
                          onChange={() => update({ role })}
                          className="peer sr-only"
                        />
                        <span className="flex h-full gap-3 rounded-lg border border-line bg-white p-4 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:ring-1 peer-checked:ring-brand-500 peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500 hover:border-line-strong">
                          <Icon size={22} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
                          <span>
                            <span className="block font-semibold text-slate-950"><LocalizedText text={title} /></span>
                            <span className="mt-1 block text-sm leading-5 text-slate-600"><LocalizedText text={text} /></span>
                          </span>
                        </span>
                        <span aria-hidden="true" className="absolute right-3 top-3 h-4 w-4 rounded-full border border-line-strong bg-white peer-checked:border-[5px] peer-checked:border-brand-700" />
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Full name" /> <input
                      autoComplete="name"
                      value={form.name}
                      onChange={(event) => update({ name: event.target.value })}
                      className="field-control mt-1.5 h-11"
                      required
                    />
                    {fieldError('name')}
                  </label>
                  <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Email" /> <div className="relative mt-1.5">
                      <Mail className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                      <input
                        type="email"
                        autoComplete="email"
                        value={form.email}
                        onChange={(event) => update({ email: event.target.value })}
                        className="field-control h-11 pl-10"
                        required
                      />
                    </div>
                    {fieldError('email')}
                  </label>
                  <label className="block text-sm font-medium text-slate-700 sm:col-span-2"> <LocalizedText text="Password" /> <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={PASSWORD_MIN}
                      value={form.password}
                      onChange={(event) => update({ password: event.target.value })}
                      className="field-control mt-1.5 h-11"
                      required
                    />
                    <span className="mt-1 block text-xs font-normal text-slate-500"><LocalizedText text="At least 10 characters." /></span>
                    {fieldError('password')}
                  </label>
                  <label className="block text-sm font-medium text-slate-700"><LocalizedText text="Confirm password" /><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.confirmPassword} onChange={e=>update({confirmPassword:e.target.value})} className="field-control mt-1.5 h-11" /></label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)} /><LocalizedText text="Show password" /></label>
                  {form.confirmPassword && form.confirmPassword!==form.password && <p role="alert" className="text-rose-700"><LocalizedText text="Passwords do not match." /></p>}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-950">
                    {isPatient ? 'Your Location' : 'Role Details'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {isPatient
                      ? 'This location is used to show doctors visiting your village.'
                      : 'Doctors must provide professional registration details for manual review.'}
                  </p>
                </div>

                {isPatient && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <LocationSelect
                      value={form}
                      onChange={(location) => update(location)}
                      required
                      inputClassName="field-control mt-1.5 h-11 disabled:cursor-not-allowed disabled:bg-paper-sunken disabled:text-slate-400"
                      labelClassName="text-sm font-medium text-slate-700"
                    />
                  </div>
                )}
                {isPatient && <div className="lg:hidden">{villagePreview}</div>}

                {isDoctor && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {['medicalCouncilName','medicalCouncilRegistrationNumber','registrationState','registrationYear'].map(key => <label key={key} className="block text-sm font-medium text-slate-700">
                      <LocalizedText text={{ medicalCouncilName: 'Medical council name', medicalCouncilRegistrationNumber: 'Claimed medical registration number', registrationState: 'Registration state', registrationYear: 'Registration year (optional)' }[key]} />
                      <input type={key==='registrationYear'?'number':'text'} required={key!=='registrationYear'} maxLength={255} value={form[key]} onChange={e=>update({[key]:e.target.value})} className="field-control mt-1.5 h-11" />
                    </label>)}
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Specialization" /> <select
                        value={form.specializationId}
                        onChange={(event) => update({ specializationId: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        required
                      >
                        <option value=""><LocalizedText text="Select specialization" /></option>
                        {specializations.map((item) => (
                          <option key={item.id} value={item.id}>
                            {translate(item.name)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Qualification" /> <input
                        value={form.qualification}
                        onChange={(event) => update({ qualification: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        placeholder="MBBS, MD"
                        required
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Experience years" /> <input
                        type="number"
                        min="0"
                        value={form.experienceYears}
                        onChange={(event) => update({ experienceYears: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        required
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Consultation fee" /> <input
                        type="number"
                        min="0"
                        value={form.consultationFee}
                        onChange={(event) => update({ consultationFee: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        required
                      />
                    </label>
                  </div>
                )}


              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-950"><LocalizedText text="Optional Health Profile" /></h2>
                  <p className="mt-1 text-sm text-slate-600"> <LocalizedText text="These details help doctors understand the patient context. You can leave optional fields blank." /> </p>
                </div>
                {isPatient ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Age" /> <input
                        type="number"
                        min="0"
                        max={AGE_MAX}
                        step="1"
                        value={form.age}
                        onChange={(event) => update({ age: event.target.value })}
                        className="field-control mt-1.5 h-11"
                      />
                      {fieldError('age')}
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Gender" /> <select
                        value={form.gender}
                        onChange={(event) => update({ gender: event.target.value })}
                        className="field-control mt-1.5 h-11"
                      >
                        <option value=""><LocalizedText text="Select" /></option>
                        <option value="Female"><LocalizedText text="Female" /></option>
                        <option value="Male"><LocalizedText text="Male" /></option>
                        <option value="Other"><LocalizedText text="Other" /></option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Phone" /> <input
                        value={form.phone}
                        onChange={(event) => update({ phone: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        placeholder="+91 98765 12345"
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Blood group" /> <input
                        value={form.bloodGroup}
                        onChange={(event) => update({ bloodGroup: event.target.value })}
                        className="field-control mt-1.5 h-11"
                        placeholder="O+, A-, B+"
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700 sm:col-span-2"> <LocalizedText text="Address" /> <input
                        value={form.address}
                        onChange={(event) => update({ address: event.target.value })}
                        className="field-control mt-1.5 h-11"
                      />
                    </label>
                    <div className="rounded-lg bg-paper-sunken p-4 text-sm leading-6 text-slate-600 sm:col-span-2">
                      You can update your profile and preferred language after creating your account.
                    </div>
                  </div>
                ) : (
                  <Card className="p-4">
                    <p className="font-semibold text-slate-950"><LocalizedText text="Ready to continue" /></p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Your {form.role} workspace will open after account creation.
                    </p>
                  </Card>
                )}
              </div>
            )}

            {step === 3 && (
              <section className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-slate-950"><LocalizedText text="Review your registration" /></h2>
                  <p className="mt-1 text-sm text-slate-600"><LocalizedText text="Check your details. You can go back to change anything." /></p>
                </div>
                <dl className="divide-y divide-line rounded-lg border border-line">
                  {Object.entries(buildPayload())
                    .filter(([key, v]) => key !== 'password' && v !== undefined && v !== '')
                    .map(([key, v]) => (
                      <div key={key} className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
                        <dt className="text-sm text-slate-500"><LocalizedText text={reviewLabels[key] || key.replace(/([A-Z])/g, ' $1')} /></dt>
                        <dd className="break-words text-sm font-medium text-slate-900">{key === 'role' ? <LocalizedText text={v === 'doctor' ? 'Doctor' : 'Patient'} /> : String(v)}</dd>
                      </div>
                    ))}
                </dl>
                {isDoctor && <p className="rounded-lg bg-warning-50 p-3 text-sm leading-6 text-warning-700">Your account starts pending. Complete the certificate submission after signing in; practice services require administrator approval.</p>}
              </section>
            )}
            {summaryErrors.length>0 && <div role="alert" className="space-y-1 rounded-lg border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-700">{summaryErrors.map(([key,message])=><p key={key}><LocalizedText text={reviewLabels[key] || key} />: <LocalizedText text={message} /></p>)}{step === steps.length - 1 && <Button variant="secondary" onClick={()=>setStep(0)}><LocalizedText text="Correct details" /></Button>}</div>}
            {error && <p className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}

            <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-between">
              <Button
                variant="secondary"
                onClick={() => (step === 0 ? navigate('/login') : setStep((current) => current - 1))}
                disabled={loading}
              >
                <LocalizedText text={step === 0 ? 'Back to login' : 'Back'} />
              </Button>
              <Button type="submit" loading={loading} disabled={loading}>
                <LocalizedText text={step === steps.length - 1 ? (loading ? 'Creating account...' : 'Create Account') : 'Continue'} />
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

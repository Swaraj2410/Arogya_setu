import { useLocale } from '../state/LocaleContext';
import LocalizedText from '../components/LocalizedText';
import { apiError } from '../utils/apiError';
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Eye, EyeOff, Lock, Mail, MapPin, ShieldCheck, Stethoscope } from 'lucide-react';
import Brand from '../components/Brand';
import Button from '../components/Button';
import LanguageSelector from '../components/LanguageSelector';
import { useAuth } from '../state/AuthContext';
import heroImage from '../assets/rural-care-hero.png';

export default function LoginPage() {
  const { translate } = useLocale();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const logged = await login(form.email, form.password);
      const redirect = location.state?.from?.pathname || `/${logged.role}`;
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(apiError(err, 'We could not sign you in. Check your email and password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-slate-950 lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-950 lg:block">
        <img src={heroImage} alt="Rural healthcare visit" className="absolute inset-0 h-full w-full object-cover object-[50%_40%] opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/50 to-brand-950/10" aria-hidden="true" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link to="/" aria-label={translate('Arogya Rural home')} className="w-fit rounded-lg bg-paper/95 px-3 py-2">
            <Brand />
          </Link>
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-turmeric-100">
              <MapPin size={16} aria-hidden="true" /> <LocalizedText text="Healthcare closer to every village" />
            </p>
            <p className="mt-4 max-w-lg font-display text-4xl font-semibold leading-tight">
              <LocalizedText text="See doctor visits, appointments and records." />
            </p>
            <ul className="mt-8 grid max-w-lg gap-3 text-sm text-brand-50 sm:grid-cols-3">
              {[
                [Stethoscope, 'Doctors publish visits'],
                [ShieldCheck, 'Secure records'],
                [MapPin, 'Village-first care']
              ].map(([Icon, text]) => (
                <li key={text} className="flex items-center gap-2 border-t border-white/20 pt-3">
                  <Icon size={16} className="shrink-0 text-turmeric-100" aria-hidden="true" />
                  <LocalizedText text={text} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="flex min-h-screen flex-col">
        <div className="bg-brand-950 px-4 pb-8 pt-4 text-white lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" aria-label={translate('Arogya Rural home')} className="rounded-lg bg-paper/95 px-2 py-1.5"><Brand /></Link>
          </div>
          <p className="mt-6 font-display text-2xl font-semibold leading-snug">
            <LocalizedText text="See doctor visits, appointments and records." />
          </p>
        </div>

        <header className="flex justify-end px-4 py-4 sm:px-8">
          <LanguageSelector />
        </header>

        <main className="flex flex-1 items-start justify-center px-4 pb-10 sm:px-8 lg:items-center">
          <section className="w-full max-w-md">
            <p className="eyebrow"><LocalizedText text="Welcome back" /></p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-slate-950"><LocalizedText text="Login to Arogya Rural" /></h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              <LocalizedText text="Patients, doctors and administrators all sign in here." />
            </p>

            <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
              <label className="block text-sm font-medium text-slate-700"> <LocalizedText text="Email" /> <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                    className="field-control h-12 pl-10"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </label>
              <div className="block text-sm font-medium text-slate-700">
                <label htmlFor="login-password"><LocalizedText text="Password" /></label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={form.password}
                    onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                    className="field-control h-12 pl-10 pr-12"
                    placeholder={translate('Enter password')}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={translate(showPassword ? 'Hide password' : 'Show password')}
                    aria-pressed={showPassword}
                    className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:text-slate-900"
                  >
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}
              <Button type="submit" size="lg" className="w-full" loading={loading} disabled={loading}>
                <LocalizedText text={loading ? 'Signing in...' : 'Sign in'} />
              </Button>
            </form>

            <div className="mt-4">
              <button
                type="button"
                aria-expanded={showRecovery}
                aria-controls="login-recovery"
                onClick={() => setShowRecovery((value) => !value)}
                className="flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-800 hover:text-brand-900"
              >
                <ChevronDown size={16} aria-hidden="true" className={showRecovery ? 'rotate-180 transition-transform' : 'transition-transform'} />
                <LocalizedText text="Forgot password?" />
              </button>
              {showRecovery && (
                <p id="login-recovery" className="mt-1 rounded-lg bg-paper-sunken p-3 text-sm leading-6 text-slate-700">Contact your Arogya Rural administrator for assisted account recovery. Identity verification is required. Automated email and SMS resets are not configured.</p>
              )}
            </div>

            <p className="mt-6 border-t border-line pt-5 text-sm text-slate-600">
              <LocalizedText text="New to Arogya Rural?" />{' '}
              <Link to="/register" className="font-semibold text-brand-800 hover:text-brand-900"> <LocalizedText text="Create account" /> </Link>
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}

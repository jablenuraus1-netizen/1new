import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  Moon,
  Phone,
  Sun,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { useAuthStore, AuthUser } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { useLanguage, LanguageToggle } from '../../i18n/LanguageContext';
import { Item, Stagger } from '../../motion';

export type OrbisAuthMode = 'signin' | 'signup';

const signInSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type SignInFormData = z.infer<typeof signInSchema>;

const signUpSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Minimum 8 characters'),
});
type SignUpFormData = z.infer<typeof signUpSchema>;

interface OrbisAuthCardProps {
  defaultMode?: OrbisAuthMode;
}

const INPUT_CLASS =
  'w-full h-11 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50/80 dark:bg-[#151B28] pl-10 pr-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:outline-none focus:bg-white dark:focus:bg-[#192030] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[3px] focus:ring-[#2563EB]/15';

const INPUT_NO_ICON_CLASS =
  'w-full h-11 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50/80 dark:bg-[#151B28] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:outline-none focus:bg-white dark:focus:bg-[#192030] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[3px] focus:ring-[#2563EB]/15';

export function OrbisAuthCard({ defaultMode = 'signin' }: OrbisAuthCardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((s) => s.setSession);
  const darkMode = useUiStore((s) => s.darkMode);
  const toggleDarkMode = useUiStore((s) => s.toggleDarkMode);
  const { t } = useLanguage();

  const routeMode: OrbisAuthMode =
    location.pathname === '/register' ? 'signup' : location.pathname === '/login' ? 'signin' : defaultMode;

  const [mode, setMode] = useState<OrbisAuthMode>(routeMode);
  const [signingIn, setSigningIn] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const [showSignInPw, setShowSignInPw] = useState(false);
  const [showSignUpPw, setShowSignUpPw] = useState(false);

  useEffect(() => {
    setMode(routeMode);
  }, [routeMode]);

  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
  });

  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
  });

  const switchMode = (next: OrbisAuthMode) => {
    setMode(next);
    const target = next === 'signup' ? '/register' : '/login';
    if (location.pathname !== target) {
      navigate(target, { replace: true });
    }
  };

  const handleSignIn = async (values: SignInFormData) => {
    setSigningIn(true);
    try {
      const data = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data.user, data.accessToken, data.refreshToken);
      toast.success(`${t('Welcome back')}, ${data.user.firstName}!`);
      navigate('/');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('Login failed'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignUp = async (values: SignUpFormData) => {
    setSigningUp(true);
    try {
      await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      toast.success(t('Account created! Please sign in.'));
      signInForm.setValue('email', values.email);
      signInForm.setValue('password', '');
      signUpForm.reset();
      switchMode('signin');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('Registration failed'));
    } finally {
      setSigningUp(false);
    }
  };

  const isSignIn = mode === 'signin';

  return (
    <div className="min-h-dvh w-full bg-[#EEF3FB] dark:bg-[#070B14] relative flex flex-col overflow-x-clip">
      {/* Subtle architectural radial backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-[22%] left-[12%] h-[520px] w-[520px] rounded-full bg-[#3B82F6]/[0.11] dark:bg-[#2563EB]/[0.13] blur-3xl" />
        <div className="absolute -bottom-[24%] right-[8%] h-[480px] w-[480px] rounded-full bg-[#1D4ED8]/[0.09] dark:bg-[#1D4ED8]/[0.12] blur-3xl" />
      </div>

      {/* Minimal top header */}
      <Stagger className="relative z-10 flex-1 flex flex-col">
      <Item>
      <header className="relative z-10 w-full max-w-[960px] mx-auto px-5 sm:px-6 pt-6 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#3B82F6] text-white flex items-center justify-center shadow-sm shadow-[#2563EB]/25">
            <HeartPulse className="h-5 w-5" />
          </span>
          <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Evercare HMS
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageToggle />
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-9 w-9 rounded-lg border border-slate-200/80 dark:border-white/[0.1] bg-white/80 dark:bg-[#111827]/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#182132] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>
      </Item>

      {/* Main Orbis split card container */}
      <Item className="relative z-10 flex-1 flex items-center justify-center">
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 pb-10 pt-2 w-full">
        <div
          className="relative w-full max-w-[940px] rounded-[28px] bg-white dark:bg-[#0F1420] border border-slate-200/85 dark:border-white/[0.08] shadow-[0_28px_75px_-22px_rgba(15,43,102,0.20)] dark:shadow-[0_32px_85px_-24px_rgba(0,0,0,0.72)] overflow-hidden md:min-h-[600px]"
          data-orbis-mode={mode}
        >
          {/* MOBILE / TABLET FLUID BLUE TOP BANNER */}
          <div className="md:hidden orbis-surface relative px-6 pt-7 pb-6 text-white rounded-b-[32px] overflow-hidden">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 opacity-25"
              viewBox="0 0 220 220"
              fill="none"
            >
              <circle cx="110" cy="110" r="88" stroke="white" strokeWidth="1" strokeDasharray="6 8" className="orbis-ring-cw" />
              <circle cx="110" cy="110" r="62" stroke="white" strokeWidth="1" opacity="0.7" />
              <circle cx="110" cy="110" r="36" stroke="white" strokeWidth="1" opacity="0.5" />
            </svg>

            <div className="relative z-10 space-y-4">
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight leading-tight">
                  {isSignIn ? t('Welcome back') : t('Join Evercare HMS')}
                </h1>
                <p className="text-sm text-blue-100/90 leading-relaxed">
                  {isSignIn
                    ? 'Enter your staff credentials to continue.'
                    : 'Create your hospital staff profile to request access.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/15 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    isSignIn ? 'bg-white text-[#1D4ED8] shadow-sm' : 'text-white/90 hover:text-white'
                  }`}
                >
                  {t('Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    !isSignIn ? 'bg-white text-[#1D4ED8] shadow-sm' : 'text-white/90 hover:text-white'
                  }`}
                >
                  {t('Create account')}
                </button>
              </div>
            </div>
          </div>

          {/* DESKTOP TWO-PANEL FORM LAYER */}
          <div className="relative md:grid md:grid-cols-2 md:min-h-[600px]">
            {/* LEFT HALF: SIGN IN FORM */}
            <section
              aria-hidden={!isSignIn}
              className={`orbis-form-pane flex flex-col justify-center px-6 py-8 sm:px-10 md:px-12 lg:px-14 ${
                isSignIn
                  ? 'block opacity-100 translate-x-0 pointer-events-auto'
                  : 'hidden md:flex md:opacity-0 md:-translate-x-8 md:pointer-events-none'
              }`}
            >
              <div className="w-full max-w-[350px] mx-auto space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
                    {t('Sign In')}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Use your hospital staff email and password.
                  </p>
                </div>

                <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="orbis-signin-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t('Email Address')}
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <input
                        id="orbis-signin-email"
                        {...signInForm.register('email')}
                        type="email"
                        autoComplete="email"
                        tabIndex={isSignIn ? 0 : -1}
                        placeholder="super_admin@hospital.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                    {signInForm.formState.errors.email && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {signInForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="orbis-signin-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t('Password')}
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <input
                        id="orbis-signin-password"
                        {...signInForm.register('password')}
                        type={showSignInPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        tabIndex={isSignIn ? 0 : -1}
                        placeholder="Enter your password"
                        className={`${INPUT_CLASS} pr-10`}
                      />
                      <button
                        type="button"
                        tabIndex={isSignIn ? 0 : -1}
                        onClick={() => setShowSignInPw((v) => !v)}
                        aria-label={showSignInPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        {showSignInPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {signInForm.formState.errors.password && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {signInForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn}
                    tabIndex={isSignIn ? 0 : -1}
                    className="w-full h-11 mt-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] active:scale-[0.99] text-white text-sm font-semibold shadow-md shadow-[#2563EB]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F1420]"
                  >
                    {signingIn ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t('Signing in...')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('Sign In')}</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  {t('New staff member?')}{' '}
                  <button
                    type="button"
                    tabIndex={isSignIn ? 0 : -1}
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                  >
                    {t('Create account')}
                  </button>
                </p>
              </div>
            </section>

            {/* RIGHT HALF: CREATE ACCOUNT FORM */}
            <section
              aria-hidden={isSignIn}
              className={`orbis-form-pane flex flex-col justify-center px-6 py-8 sm:px-10 md:px-12 lg:px-14 ${
                !isSignIn
                  ? 'block opacity-100 translate-x-0 pointer-events-auto'
                  : 'hidden md:flex md:opacity-0 md:translate-x-8 md:pointer-events-none'
              }`}
            >
              <div className="w-full max-w-[350px] mx-auto space-y-5">
                <div className="space-y-1.5">
                  <h2 className="text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
                    {t('Create account')}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Register your hospital staff profile to request access.
                  </p>
                </div>

                <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-3.5" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="orbis-signup-first"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {t('First Name')}
                      </label>
                      <div className="relative">
                        <User
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 sm:hidden"
                          aria-hidden="true"
                        />
                        <input
                          id="orbis-signup-first"
                          {...signUpForm.register('firstName')}
                          type="text"
                          autoComplete="given-name"
                          tabIndex={!isSignIn ? 0 : -1}
                          placeholder="Jane"
                          className={`${INPUT_NO_ICON_CLASS} pl-10 sm:pl-3.5`}
                        />
                      </div>
                      {signUpForm.formState.errors.firstName && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {signUpForm.formState.errors.firstName.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="orbis-signup-last"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {t('Last Name')}
                      </label>
                      <input
                        id="orbis-signup-last"
                        {...signUpForm.register('lastName')}
                        type="text"
                        autoComplete="family-name"
                        tabIndex={!isSignIn ? 0 : -1}
                        placeholder="Doe"
                        className={INPUT_NO_ICON_CLASS}
                      />
                      {signUpForm.formState.errors.lastName && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {signUpForm.formState.errors.lastName.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="orbis-signup-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t('Email Address')}
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <input
                        id="orbis-signup-email"
                        {...signUpForm.register('email')}
                        type="email"
                        autoComplete="email"
                        tabIndex={!isSignIn ? 0 : -1}
                        placeholder="jane.doe@hospital.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                    {signUpForm.formState.errors.email && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {signUpForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="orbis-signup-phone"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t('Phone Number')}
                    </label>
                    <div className="relative">
                      <Phone
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <input
                        id="orbis-signup-phone"
                        {...signUpForm.register('phone')}
                        type="tel"
                        autoComplete="tel"
                        tabIndex={!isSignIn ? 0 : -1}
                        placeholder="+880 1700 000000"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="orbis-signup-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t('Password')}
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <input
                        id="orbis-signup-password"
                        {...signUpForm.register('password')}
                        type={showSignUpPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        tabIndex={!isSignIn ? 0 : -1}
                        placeholder="Minimum 8 characters"
                        className={`${INPUT_CLASS} pr-10`}
                      />
                      <button
                        type="button"
                        tabIndex={!isSignIn ? 0 : -1}
                        onClick={() => setShowSignUpPw((v) => !v)}
                        aria-label={showSignUpPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        {showSignUpPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {signUpForm.formState.errors.password && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {signUpForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={signingUp}
                    tabIndex={!isSignIn ? 0 : -1}
                    className="w-full h-11 mt-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] active:scale-[0.99] text-white text-sm font-semibold shadow-md shadow-[#2563EB]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F1420]"
                  >
                    {signingUp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t('Creating account...')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('Register Staff Account')}</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  {t('Already have an account?')}{' '}
                  <button
                    type="button"
                    tabIndex={!isSignIn ? 0 : -1}
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                  >
                    {t('Sign in')}
                  </button>
                </p>
              </div>
            </section>
          </div>

          {/* DESKTOP FLUID BLUE SLIDING ORBIS PANEL */}
          <div
            className="hidden md:flex orbis-overlay orbis-surface absolute inset-y-0 left-0 w-1/2 z-20 items-center justify-center overflow-hidden text-white shadow-[0_0_55px_-12px_rgba(29,78,216,0.48)]"
            data-mode={mode}
          >
            {/* Subtle luminous depth highlight & orbital SVG geometry */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/[0.11] blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-[#60A5FA]/[0.20] blur-3xl"
            />
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]"
              viewBox="0 0 470 600"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
            >
              <g className="orbis-ring-cw" style={{ transformOrigin: '235px 300px' }}>
                <circle cx="235" cy="300" r="210" stroke="white" strokeWidth="1" strokeDasharray="8 14" />
                <circle cx="445" cy="300" r="3" fill="white" opacity="0.85" />
              </g>
              <g className="orbis-ring-ccw" style={{ transformOrigin: '235px 300px' }}>
                <circle cx="235" cy="300" r="158" stroke="white" strokeWidth="0.9" opacity="0.65" strokeDasharray="2 10" />
                <circle cx="77" cy="300" r="2.5" fill="#BFDBFE" opacity="0.9" />
              </g>
              <circle cx="235" cy="300" r="268" stroke="white" strokeWidth="0.7" opacity="0.32" />
            </svg>

            {/* Panel Copy: Shown when mode === 'signin' (blue panel rests on RIGHT) */}
            <div
              aria-hidden={!isSignIn}
              className={`orbis-overlay-copy absolute inset-0 flex flex-col items-center justify-center text-center px-10 lg:px-12 ${
                isSignIn
                  ? 'opacity-100 translate-x-0 pointer-events-auto'
                  : 'opacity-0 translate-x-10 pointer-events-none'
              }`}
            >
              <div className="max-w-[300px] space-y-5">
                <div className="space-y-2.5">
                  <h2 className="text-[32px] font-bold tracking-tight leading-tight text-white">
                    Hello, Friend
                  </h2>
                  <p className="text-sm text-blue-100/90 leading-relaxed">
                    New to Evercare HMS? Enter your staff details to request access to clinical and operations workspaces.
                  </p>
                </div>

                <p className="text-xs text-blue-100/75 tracking-wide">
                  OPD &amp; EMR <span aria-hidden="true" className="mx-1.5">·</span> Wards &amp; ICU <span aria-hidden="true" className="mx-1.5">·</span> Billing
                </p>

                <button
                  type="button"
                  tabIndex={isSignIn ? 0 : -1}
                  onClick={() => switchMode('signup')}
                  className="inline-flex items-center justify-center gap-2 h-11 px-8 rounded-full border border-white/80 bg-white/10 hover:bg-white hover:text-[#1D4ED8] text-white text-sm font-semibold backdrop-blur-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1D4ED8]"
                >
                  <span>{t('Create account')}</span>
                </button>
              </div>
            </div>

            {/* Panel Copy: Shown when mode === 'signup' (blue panel rests on LEFT) */}
            <div
              aria-hidden={isSignIn}
              className={`orbis-overlay-copy absolute inset-0 flex flex-col items-center justify-center text-center px-10 lg:px-12 ${
                !isSignIn
                  ? 'opacity-100 translate-x-0 pointer-events-auto'
                  : 'opacity-0 -translate-x-10 pointer-events-none'
              }`}
            >
              <div className="max-w-[300px] space-y-5">
                <div className="space-y-2.5">
                  <h2 className="text-[32px] font-bold tracking-tight leading-tight text-white">
                    {t('Welcome back')}
                  </h2>
                  <p className="text-sm text-blue-100/90 leading-relaxed">
                    Already have your Evercare HMS credentials? Sign in to pick up right where you left off.
                  </p>
                </div>

                <p className="text-xs text-blue-100/75 tracking-wide">
                  Role-based access <span aria-hidden="true" className="mx-1.5">·</span> Audit-ready sessions
                </p>

                <button
                  type="button"
                  tabIndex={!isSignIn ? 0 : -1}
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center justify-center gap-2 h-11 px-8 rounded-full border border-white/80 bg-white/10 hover:bg-white hover:text-[#1D4ED8] text-white text-sm font-semibold backdrop-blur-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1D4ED8]"
                >
                  <span>{t('Sign In')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
      </Item>
      </Stagger>
    </div>
  );
}

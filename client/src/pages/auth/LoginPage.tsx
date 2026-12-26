import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { HeartPulse, Lock, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { useAuthStore, AuthUser } from '../../store/auth.store';
import { useLanguage, LanguageToggle } from '../../i18n/LanguageContext';
import { Button, Card, Input } from '../../components/ui/Primitives';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type FormData = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormData) => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#090E1A] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
            <HeartPulse className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">Evercare HMS</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('Hospital Management System')}</p>
          </div>
        </div>
        <LanguageToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 pb-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="hidden lg:block lg:col-span-6 space-y-6 pr-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Clinical &amp; Operations Platform
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                Calm, unified workspaces for modern hospital teams.
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                Coordinate front desk intake, outpatient scheduling, EMR charting, diagnostics, wards, pharmacy, and billing in one secure workspace.
              </p>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-start gap-3">
                <span className="h-8 w-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Stethoscope className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Front Desk &amp; Clinical Flow</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Unified patient directory, queue transitions, EMR, and vitals.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="h-8 w-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <Users className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Role-Based Access Control</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Tailored views and permissions across clinical and admin staff.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Audit-Ready Operations</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Session-protected access and traceable record updates.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <Card className="p-6 sm:p-8 space-y-6 shadow-sm">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {t('Sign In')}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Enter your hospital staff credentials to continue.
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('Email Address')}
                  </label>
                  <Input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="super_admin@hospital.com"
                  />
                  {errors.email && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('Password')}
                  </label>
                  <Input
                    {...register('password')}
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                  />
                  {errors.password && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  <Lock className="h-4 w-4" />
                  {loading ? t('Signing in...') : t('Sign In')}
                </Button>
              </form>

              <div className="text-center pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('New staff member?')}{' '}
                  <Link
                    to="/register"
                    className="text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                  >
                    {t('Create account')}
                  </Link>
                </p>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

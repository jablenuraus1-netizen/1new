import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { HeartPulse, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { useLanguage, LanguageToggle } from '../../i18n/LanguageContext';
import { Button, Card, Input } from '../../components/ui/Primitives';

const schema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8, 'Minimum 8 characters'),
});
type FormData = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    setLoading(true);
    try {
      await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      toast.success(t('Account created! Please sign in.'));
      navigate('/login');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F4F6F9] dark:bg-[#0B1120] flex flex-col">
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
        <Card className="w-full max-w-md p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t('Staff Registration')}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create your hospital staff profile to request access.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('First Name')}
                </label>
                <Input {...register('firstName')} placeholder="Jane" />
                {errors.firstName && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('Last Name')}
                </label>
                <Input {...register('lastName')} placeholder="Doe" />
                {errors.lastName && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t('Email Address')}
              </label>
              <Input {...register('email')} type="email" placeholder="jane.doe@hospital.com" />
              {errors.email && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t('Phone Number')}
              </label>
              <Input {...register('phone')} placeholder="+880 1700 000000" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t('Password')}
              </label>
              <Input {...register('password')} type="password" placeholder="••••••••" />
              {errors.password && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              <UserPlus className="h-4 w-4" />
              {loading ? t('Creating account...') : t('Register Staff Account')}
            </Button>
          </form>

          <div className="text-center pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Already have an account?')}{' '}
              <Link
                to="/login"
                className="text-teal-700 dark:text-teal-400 font-semibold hover:underline"
              >
                {t('Sign in')}
              </Link>
            </p>
          </div>
        </Card>
      </main>
    </div>
  );
}

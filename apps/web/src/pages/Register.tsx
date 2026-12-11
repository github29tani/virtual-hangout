import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Video } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../components/layout/Toast.tsx';

interface FormValues {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

function validate(v: FormValues): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!v.fullName.trim() || v.fullName.trim().length < 2) errs.fullName = 'Full name must be at least 2 characters';
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(v.username)) errs.username = 'Username must be 3-24 characters, letters, numbers and underscores only';
  if (!v.email.includes('@')) errs.email = 'Enter a valid email address';
  if (v.password.length < 8) errs.password = 'Password must be at least 8 characters';
  else if (!/[a-z]/.test(v.password)) errs.password = 'Password must include a lowercase letter';
  else if (!/[A-Z]/.test(v.password)) errs.password = 'Password must include an uppercase letter';
  else if (!/[0-9]/.test(v.password)) errs.password = 'Password must include a number';
  if (v.password !== v.confirmPassword) errs.confirmPassword = 'Passwords do not match';
  if (!v.acceptTerms) errs.acceptTerms = 'You must accept the terms of service';
  return errs;
}

export function Register() {
  const { register, loading, error: storeError, clearError } = useAuthStore();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [values, setValues] = useState<FormValues>({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const set = (field: keyof FormValues, value: string | boolean) =>
    setValues((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    const errs = validate(values);
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    try {
      await register({ ...values, acceptTerms: true });
      toast('Account created! Welcome to Virtual Hangout 🎉', 'success');
      void navigate('/dashboard');
    } catch {
      // error shown from store
    }
  };

  const field = (name: keyof FormValues) => ({
    className:
      'w-full rounded-lg border border-white/10 bg-card px-3 py-2.5 text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/50' +
      (fieldErrors[name] ? ' border-error/50' : ''),
  });

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-bg-base">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="rounded-xl bg-primary/10 p-3">
              <Video size={28} className="text-primary" />
            </div>
          </div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-sm text-text-muted">Free forever. No credit card.</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          {storeError && (
            <div role="alert" className="rounded-lg bg-error/10 border border-error/30 p-3 text-sm text-error">
              {storeError}
            </div>
          )}

          {/* Full name */}
          <div className="space-y-1">
            <label htmlFor="fullName" className="text-sm font-medium">Full name</label>
            <input
              id="fullName"
              type="text"
              value={values.fullName}
              onChange={(e) => set('fullName', e.target.value)}
              {...field('fullName')}
              placeholder="Alice Smith"
              autoComplete="name"
            />
            {fieldErrors.fullName && <p className="text-xs text-error">{fieldErrors.fullName}</p>}
          </div>

          {/* Username */}
          <div className="space-y-1">
            <label htmlFor="username" className="text-sm font-medium">Username</label>
            <input
              id="username"
              type="text"
              value={values.username}
              onChange={(e) => set('username', e.target.value.toLowerCase())}
              {...field('username')}
              placeholder="alice_123"
              autoComplete="username"
            />
            {fieldErrors.username && <p className="text-xs text-error">{fieldErrors.username}</p>}
          </div>

          {/* Email */}
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium">Email</label>
            <input
              id="email"
              type="email"
              value={values.email}
              onChange={(e) => set('email', e.target.value)}
              {...field('email')}
              placeholder="alice@example.com"
              autoComplete="email"
            />
            {fieldErrors.email && <p className="text-xs text-error">{fieldErrors.email}</p>}
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <input
              id="password"
              type="password"
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              {...field('password')}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            {fieldErrors.password && <p className="text-xs text-error">{fieldErrors.password}</p>}
          </div>

          {/* Confirm Password */}
          <div className="space-y-1">
            <label htmlFor="confirmPassword" className="text-sm font-medium">Confirm password</label>
            <input
              id="confirmPassword"
              type="password"
              value={values.confirmPassword}
              onChange={(e) => set('confirmPassword', e.target.value)}
              {...field('confirmPassword')}
              placeholder="••••••••"
              autoComplete="new-password"
            />
            {fieldErrors.confirmPassword && <p className="text-xs text-error">{fieldErrors.confirmPassword}</p>}
          </div>

          {/* Terms */}
          <div className="flex items-start gap-2">
            <input
              id="acceptTerms"
              type="checkbox"
              checked={values.acceptTerms}
              onChange={(e) => set('acceptTerms', e.target.checked)}
              className="mt-0.5 rounded border-white/20 bg-card text-primary focus:ring-primary/50"
            />
            <label htmlFor="acceptTerms" className="text-sm text-text-muted">
              I agree to the{' '}
              <Link to="/terms" className="text-primary hover:underline">Terms of Service</Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
            </label>
          </div>
          {fieldErrors.acceptTerms && <p className="text-xs text-error">{fieldErrors.acceptTerms}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-2.5 font-semibold text-white hover:bg-primary-soft transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-center text-sm text-text-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-primary hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

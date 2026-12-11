import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../services/api.ts';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; devMode?: boolean; resetToken?: string } | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) { setError('Email is required'); return; }
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-bg-base">
        <div className="max-w-sm w-full space-y-4 text-center">
          <h1 className="text-2xl font-bold">Check your inbox</h1>
          <p className="text-text-muted text-sm">{result.message}</p>
          {result.devMode && result.resetToken && (
            <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-left space-y-2">
              <p className="text-xs font-semibold text-primary">Development mode — no email sent</p>
              <p className="text-xs text-text-muted break-all">Reset token: {result.resetToken}</p>
            </div>
          )}
          <Link to="/reset-password" className="text-primary text-sm hover:underline block">
            Go to reset password →
          </Link>
          <Link to="/login" className="text-text-muted text-sm hover:text-text-main">Back to sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-bg-base">
      <div className="max-w-sm w-full space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Forgot password?</h1>
          <p className="text-text-muted text-sm">We&apos;ll send a reset link to your email.</p>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-lg bg-error/10 border border-error/30 p-3 text-sm text-error">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-card px-3 py-2.5 text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="alice@example.com"
              autoComplete="email"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-2.5 font-semibold text-white hover:bg-primary-soft transition-colors disabled:opacity-50"
          >
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
        <p className="text-center text-sm text-text-muted">
          <Link to="/login" className="text-primary hover:underline">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}

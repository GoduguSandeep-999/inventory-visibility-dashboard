/**
 * pages/LoginPage.tsx
 * Branded sign-in screen.
 *   - Left (desktop only): brand panel explaining what the product does.
 *   - Right: the form, with labelled fields, show/hide password, and clear error messages
 *     (the server's message, e.g. "Invalid email or password", appears in an alert box that
 *     screen readers announce).
 *   - A "Demo accounts" box fills the form with one click per role.
 * After signing in, the user goes back to the page they originally asked for (or the dashboard).
 */
import { AlertCircle, BellRing, Eye, EyeOff, Lock, Mail, Sparkles, Warehouse } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { ROLE_LABELS, useAuth } from '../auth/AuthContext';
import { Logo } from '../components/layout/Logo';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Fields';
import { useToast } from '../components/ui/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { ApiError } from '../lib/api';
import type { Role } from '../lib/types';

/** Demo-only accounts created by the seed script (also listed in the README). */
const DEMO_ACCOUNTS: { role: Role; email: string; password: string; scope: string }[] = [
  { role: 'Planner', email: 'planner@demo.local', password: 'Planner@123', scope: 'All locations' },
  { role: 'Manager', email: 'manager@demo.local', password: 'Manager@123', scope: 'Bengaluru store only' },
  { role: 'OpsHead', email: 'opshead@demo.local', password: 'OpsHead@123', scope: 'All locations, KPIs' },
];

const FEATURES = [
  { icon: Warehouse, title: 'One view of every location', text: 'Live stock across warehouses and stores.' },
  { icon: BellRing, title: 'Early warnings', text: 'Shortages and overstock flagged before they cost you.' },
  { icon: Sparkles, title: 'AI insights', text: 'Plain-English summaries grounded in your own data.' },
];

function redirectTarget(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string') {
    return state.from.startsWith('/') && !state.from.startsWith('/login') ? state.from : '/';
  }
  return '/';
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  usePageTitle('Sign in');

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const errors: typeof fieldErrors = {};
    if (!email.trim()) errors.email = 'Enter your email address';
    if (!password) errors.password = 'Enter your password';
    setFieldErrors(errors);
    setFormError(null);
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      toast.success(`Welcome back, ${signedIn.name.split(' ')[0]}`);
      navigate(redirectTarget(location.state), { replace: true });
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  };

  const fillDemo = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(account.email);
    setPassword(account.password);
    setFieldErrors({});
    setFormError(null);
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <section
        aria-label="About the product"
        className="relative hidden overflow-hidden bg-primary p-12 text-white lg:flex lg:flex-col lg:justify-between"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-white/5"
        />
        <Logo inverted />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Every unit, every location, one clear view.</h2>
          <p className="mt-4 text-primary-100">
            Spot shortages and overstock early, and act before they turn into lost sales or tied-up cash.
          </p>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-primary-100">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-primary-200">Demo environment · sample data only</p>
      </section>

      {/* Form */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-page-title text-slate-900">Sign in</h1>
          <p className="mt-1 text-slate-600">Use your work account to view stock across your locations.</p>

          {formError && (
            <div role="alert" className="mt-6 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              leadingIcon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              placeholder="you@company.com"
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              leadingIcon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="rounded-md p-2 text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              }
            />
            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <section aria-labelledby="demo-accounts" className="mt-8 rounded-card border border-slate-200 bg-white p-4">
            <h2 id="demo-accounts" className="text-sm font-semibold text-slate-900">
              Demo accounts
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Choose a role to fill in the form.</p>
            <ul className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.role}>
                  <button
                    type="button"
                    onClick={() => fillDemo(account)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-primary-200 hover:bg-primary-50"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900">{ROLE_LABELS[account.role]}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {account.email} · {account.password}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{account.scope}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}

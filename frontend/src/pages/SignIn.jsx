import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { ArrowLeft, ClipboardCheck, HandCoins, Loader2, LockKeyhole, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import { AlertBox } from '@/components/alert-box';
import { BarangaySeal } from '@/components/barangay-seal';
import { FieldError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const RESEND_WAIT = 30; // seconds

/** Two-step sign in: email + password, then the 6-digit code sent by email. */
export default function SignIn() {
  const { user, ready, completeSignIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState('credentials');
  const [form, setForm] = useState({ email: '', password: '' });
  const [otp, setOtp] = useState({ token: '', email: '', dev: null, code: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    document.title = 'Sign in · Barangay Funds';
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (ready && user) return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;

  async function run(fn) {
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.errors).length) setErrors(e.errors);
      else setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  const signIn = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await api.post('/auth/login', form);
      setOtp({ token: r.token, email: r.email, dev: r.dev_code, code: '' });
      setStep('code');
      setWait(RESEND_WAIT);
    });
  };

  const verify = (e) => {
    e?.preventDefault();
    run(async () => {
      const r = await api.post('/auth/verify-otp', { token: otp.token, code: otp.code });
      await completeSignIn(r.token);
      toast.success(`Welcome, ${r.user.name}`);
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    });
  };

  const resend = () =>
    run(async () => {
      const r = await api.post('/auth/resend-otp', { token: otp.token });
      setOtp((o) => ({ ...o, dev: r.dev_code, code: '' }));
      setWait(RESEND_WAIT);
      toast.success('A new code was sent');
    });

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel />

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BarangaySeal />
            <p className="font-semibold">Barangay Funds Tracking System</p>
          </div>

          {step === 'credentials' ? (
            <form onSubmit={signIn} noValidate className="space-y-5">
              <div>
                <h1 className="text-2xl font-semibold">Sign in</h1>
                <p className="mt-1 text-sm text-muted-foreground">Use the account given to you by the administrator.</p>
              </div>
              {message && <AlertBox tone="error">{message}</AlertBox>}

              <FormField label="Email address" htmlFor="email" error={errors.email}>
                <Input
                  id="email" type="email" autoComplete="username" autoFocus required
                  value={form.email} aria-invalid={!!errors.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </FormField>
              <FormField label="Password" htmlFor="password" error={errors.password}>
                <Input
                  id="password" type="password" autoComplete="current-password" required
                  value={form.password} aria-invalid={!!errors.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </FormField>

              <Button type="submit" className="h-10 w-full" disabled={busy || !form.email || !form.password}>
                {busy && <Loader2 className="animate-spin" />}
                {busy ? 'Checking…' : 'Continue'}
              </Button>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <LockKeyhole className="size-3.5" /> For authorized barangay officials only. All sign-ins are recorded.
              </p>
            </form>
          ) : (
            <form onSubmit={verify} noValidate className="space-y-5">
              <div>
                <h1 className="text-2xl font-semibold">Enter your verification code</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  We sent a 6-digit code to <span className="font-medium text-foreground">{otp.email}</span>. It expires in 5 minutes.
                </p>
              </div>
              {message && <AlertBox tone="error">{message}</AlertBox>}

              {otp.dev && (
                <AlertBox tone="warning" title="Development mode">
                  Email is not set up yet, so here is your code: <b className="tabular font-mono text-base tracking-widest">{otp.dev}</b>
                </AlertBox>
              )}

              <div className="space-y-2">
                <label htmlFor="otp" className="text-sm font-medium">Verification code</label>
                <InputOTP
                  id="otp" maxLength={6} pattern={REGEXP_ONLY_DIGITS} autoFocus
                  value={otp.code}
                  onChange={(code) => setOtp((o) => ({ ...o, code }))}
                  onComplete={() => setTimeout(() => document.getElementById('verify-btn')?.click(), 0)}
                  aria-invalid={!!errors.code}
                >
                  <InputOTPGroup>
                    {[0, 1, 2].map((i) => <InputOTPSlot key={i} index={i} className="size-11 text-lg" />)}
                  </InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>
                    {[3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="size-11 text-lg" />)}
                  </InputOTPGroup>
                </InputOTP>
                <FieldError>{errors.code || errors.token || errors.email}</FieldError>
              </div>

              <Button id="verify-btn" type="submit" className="h-10 w-full" disabled={busy || otp.code.length !== 6}>
                {busy && <Loader2 className="animate-spin" />}
                {busy ? 'Verifying…' : 'Verify and sign in'}
              </Button>

              <div className="flex items-center justify-between text-sm">
                <Button
                  type="button" variant="ghost" size="sm" className="-ml-2"
                  onClick={() => { setStep('credentials'); setErrors({}); setMessage(''); }}
                >
                  <ArrowLeft /> Use a different account
                </Button>
                <Button type="button" variant="link" size="sm" className="px-0" onClick={resend} disabled={busy || wait > 0}>
                  {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

function BrandPanel() {
  const [barangay, setBarangay] = useState(null);
  useEffect(() => {
    api.get('/barangay').then(setBarangay).catch(() => {});
  }, []);
  const steps = [
    { icon: HandCoins, title: 'Every peso assigned', text: 'Project budgets are split into cash advances, each held by one accountable person.' },
    { icon: ReceiptText, title: 'Every purchase receipted', text: 'Each expense is recorded with its receipt. Unspent change is counted bill by bill.' },
    { icon: ClipboardCheck, title: 'Every liquidation audited', text: 'Liquidations are reviewed, settled, and archived under the project name.' },
  ];
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0f2f86] p-10 text-white lg:flex">
      <div className="flex items-center gap-3">
        <BarangaySeal className="size-12" />
        <div>
          <p className="font-semibold">{barangay?.name ?? 'Barangay'}</p>
          <p className="text-sm text-white/70">Funds Tracking System</p>
        </div>
      </div>
      <div className="max-w-md">
        <h2 className="text-3xl font-semibold leading-tight">Know exactly where public money goes.</h2>
        <ul className="mt-8 space-y-6">
          {steps.map((s) => (
            <li key={s.title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white/10">
                <s.icon className="size-5" />
              </span>
              <div>
                <p className="font-medium">{s.title}</p>
                <p className="text-sm text-white/70">{s.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-white/60">Every action is recorded in an audit log for full transparency.</p>
    </aside>
  );
}

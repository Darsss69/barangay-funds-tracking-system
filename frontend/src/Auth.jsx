import { useCallback, useEffect, useState } from 'react';
import { api, auth } from './api.js';

export function Login({ onDone }) {
  const [step, setStep] = useState('creds');
  const [f, setF] = useState({ email: '', password: '' });
  const [otp, setOtp] = useState({ token: '', code: '', email: '', dev: null });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setErr('');
    try { await fn(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const signIn = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await api.post('/auth/login', f);
      setOtp({ token: r.token, code: '', email: r.email, dev: r.dev_code });
      setStep('otp');
    });
  };
  const verify = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await api.post('/auth/verify-otp', { token: otp.token, code: otp.code });
      auth.set(r.token);
      onDone(r.user);
    });
  };
  const resend = () => run(async () => {
    const r = await api.post('/auth/resend-otp', { token: otp.token });
    setOtp({ ...otp, code: '', dev: r.dev_code });
  });
  return (
    <div className="login">
      <div className="login-card">
      <div className="login-brand">
        <div className="seal">B</div>
        <h1>Barangay Funds Tracking System</h1>
        <p>For authorized barangay officials only.</p>
      </div>
      <div className="login-form">
        {step === 'creds' ? (
          <form onSubmit={signIn}>
            <h2>Sign in</h2>
            <p className="muted">Use the account given to you by the administrator.</p>
            {err && <p className="banner">{err}</p>}
            <label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus required /></label>
            <label>Password<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></label>
            <button className="wide" disabled={busy}>{busy ? 'Checking...' : 'Continue'}</button>
          </form>
        ) : (
          <form onSubmit={verify}>
            <h2>Enter your code</h2>
            <p className="muted">We sent a 6-digit code to {otp.email}. It expires in 5 minutes.</p>
            {err && <p className="banner">{err}</p>}
            {otp.dev && <p className="devcode">Development mode: your code is <b>{otp.dev}</b></p>}
            <label>Verification code
              <input className="otp" inputMode="numeric" maxLength="6" value={otp.code} autoFocus
                onChange={(e) => setOtp({ ...otp, code: e.target.value.replace(/\D/g, '') })} />
            </label>
            <button className="wide" disabled={busy || otp.code.length !== 6}>{busy ? 'Verifying...' : 'Verify and sign in'}</button>
            <p className="muted">
              <button type="button" className="link" onClick={resend}>Send a new code</button>
              {' · '}
              <button type="button" className="link" onClick={() => { setStep('creds'); setErr(''); }}>Back</button>
            </p>
          </form>
        )}
      </div>
      </div>
    </div>
  );
}

export function Users({ me }) {
  const blank = { name: '', email: '', password: '', role: 'treasurer' };
  const [rows, setRows] = useState([]);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState('');
  const load = useCallback(() => { api.get('/users').then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);
  const act = (p) => p.then(() => { setErr(''); load(); }).catch((e) => setErr(e.message));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = (e) => { e.preventDefault(); act(api.post('/users', f).then(() => setF(blank))); };
  const reset = (u) => {
    const pw = window.prompt('New password for ' + u.name + ' (at least 8 characters):');
    if (pw) act(api.put('/users/' + u.id, { password: pw }));
  };
  return (
    <>
      {err && <p className="banner">{err}</p>}
      <form className="panel userform" onSubmit={add}>
        <label>Full name<input value={f.name} onChange={set('name')} required /></label>
        <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>Password<input type="password" minLength="8" value={f.password} onChange={set('password')} required /></label>
        <label>Role
          <select value={f.role} onChange={set('role')}>
            <option value="admin">Admin</option>
            <option value="treasurer">Treasurer</option>
            <option value="viewer">Viewer</option>
          </select>
        </label>
        <button>Add user</button>
      </form>
      <section className="panel">
        <div className="scroll">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td><b>{u.name}</b>{self && <span className="muted"> (you)</span>}</td>
                    <td>{u.email}</td>
                    <td>
                      <select value={u.role} disabled={self} onChange={(e) => act(api.put('/users/' + u.id, { role: e.target.value }))}>
                        <option value="admin">Admin</option>
                        <option value="treasurer">Treasurer</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </td>
                    <td className={u.is_active ? 'in' : 'out'}>{u.is_active ? 'Active' : 'Deactivated'}</td>
                    <td className="num">
                      <button className="ghost" onClick={() => reset(u)}>Reset password</button>{' '}
                      {!self && <button className="ghost" onClick={() => act(api.put('/users/' + u.id, { is_active: !u.is_active }))}>{u.is_active ? 'Deactivate' : 'Activate'}</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

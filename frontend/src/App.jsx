import { useEffect, useState, useCallback } from 'react';
import { api, auth, peso } from './api.js';
import { Login, Users } from './Auth.jsx';

const today = () => new Date().toISOString().slice(0, 10);
const monthLabel = (m) => new Date(m + '-01').toLocaleDateString('en-PH', { month: 'short' });

const icons = {
  dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  funds: 'M3 7h18v13H3zM7 7V4h10v3M12 12v4',
  ledger: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  users: 'M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-1a4 4 0 00-3-3.9M16 4.1a3.5 3.5 0 010 6.8',
};
const Icon = ({ k }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[k]} /></svg>
);

function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

function FundForm({ onSaved, onClose }) {
  const [f, setF] = useState({ code: '', name: '', source: 'IRA', fiscal_year: 2026, allocated_amount: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    try { await api.post('/funds', f); onSaved(); onClose(); } catch (e) { setErr(e.message); }
  };
  return (
    <Modal title="Add fund" onClose={onClose}>
      <label>Fund code<input value={f.code} onChange={set('code')} placeholder="BDF-2026" /></label>
      <label>Fund name<input value={f.name} onChange={set('name')} placeholder="Barangay Development Fund" /></label>
      <div className="row">
        <label>Source
          <select value={f.source} onChange={set('source')}>
            {['IRA', 'Local Revenue', 'SK', 'Calamity', 'Donation'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Fiscal year<input type="number" value={f.fiscal_year} onChange={set('fiscal_year')} /></label>
      </div>
      <label>Appropriation (PHP)<input type="number" value={f.allocated_amount} onChange={set('allocated_amount')} /></label>
      {err && <p className="error">{err}</p>}
      <div className="actions"><button className="ghost" onClick={onClose}>Cancel</button><button onClick={save}>Save fund</button></div>
    </Modal>
  );
}

function TxForm({ funds, onSaved, onClose }) {
  const [f, setF] = useState({ fund_id: funds[0]?.id || '', type: 'disbursement', reference_no: '', particulars: '', party: '', amount: '', transaction_date: today() });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    try { await api.post('/transactions', f); onSaved(); onClose(); } catch (e) { setErr(e.message); }
  };
  const col = f.type === 'collection';
  return (
    <Modal title="Record transaction" onClose={onClose}>
      <div className="seg">
        <button className={!col ? 'on out' : ''} onClick={() => setF({ ...f, type: 'disbursement' })}>Disbursement</button>
        <button className={col ? 'on in' : ''} onClick={() => setF({ ...f, type: 'collection' })}>Collection</button>
      </div>
      <label>Fund
        <select value={f.fund_id} onChange={set('fund_id')}>
          {funds.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}
        </select>
      </label>
      <div className="row">
        <label>{col ? 'Official Receipt no.' : 'Disbursement Voucher no.'}<input value={f.reference_no} onChange={set('reference_no')} placeholder={col ? 'OR-0002' : 'DV-0002'} /></label>
        <label>Date<input type="date" value={f.transaction_date} onChange={set('transaction_date')} /></label>
      </div>
      <label>Particulars<input value={f.particulars} onChange={set('particulars')} /></label>
      <label>{col ? 'Received from' : 'Paid to'}<input value={f.party} onChange={set('party')} /></label>
      <label>Amount (PHP)<input type="number" value={f.amount} onChange={set('amount')} /></label>
      {err && <p className="error">{err}</p>}
      <div className="actions"><button className="ghost" onClick={onClose}>Cancel</button><button onClick={save}>Save transaction</button></div>
    </Modal>
  );
}

const palette = ['#1F3A5F', '#2F7F86', '#C9962B', '#8DA2B8', '#7FA58D'];

function Donut({ funds }) {
  const total = funds.reduce((n, f) => n + Number(f.allocated_amount), 0);
  const C = 2 * Math.PI * 52;
  let used = 0;
  return (
    <section className="panel">
      <h2>Budget by fund</h2>
      <div className="donut">
        <svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-label="Budget by fund">
          <g transform="rotate(-90 70 70)" fill="none" strokeWidth="18">
            {total > 0 ? funds.map((f, i) => {
              const len = (Number(f.allocated_amount) / total) * C;
              const el = <circle key={f.id} cx="70" cy="70" r="52" stroke={palette[i % 5]} strokeDasharray={len + ' ' + (C - len)} strokeDashoffset={-used} />;
              used += len;
              return el;
            }) : <circle cx="70" cy="70" r="52" stroke="#E1E6EE" />}
          </g>
          <text x="70" y="70" textAnchor="middle" className="dn">{funds.length}</text>
          <text x="70" y="88" textAnchor="middle" className="dl">funds</text>
        </svg>
        <ul className="dlegend">
          {funds.map((f, i) => <li key={f.id}><i style={{ background: palette[i % 5] }} />{f.code}<b>{peso(f.allocated_amount)}</b></li>)}
        </ul>
      </div>
    </section>
  );
}

function Dashboard({ data, funds }) {
  if (!data) return <p className="muted">Loading…</p>;
  const months = [...new Set(data.monthly.map((m) => m.month))];
  const val = (m, t) => Number(data.monthly.find((x) => x.month === m && x.type === t)?.total || 0);
  const max = Math.max(1, ...data.monthly.map((m) => Number(m.total)));
  return (
    <>
      <section className="sheet">
        <header className="sheet-head">
          <div><small>Statement of funds</small><h2>Fiscal Year {funds[0]?.fiscal_year || new Date().getFullYear()}</h2></div>
          <div className="bal"><small>Total available balance</small><strong>{peso(data.balance)}</strong></div>
        </header>
        <div className="scroll">
          <table className="statement">
            <thead><tr><th>Fund</th><th className="num">Appropriated</th><th className="num">Collected</th><th className="num">Disbursed</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {funds.map((f) => (
                <tr key={f.id}>
                  <td><b>{f.name}</b><span className="ref">{f.code}</span></td>
                  <td className="num">{peso(f.allocated_amount)}</td>
                  <td className="num">{peso(f.collected)}</td>
                  <td className="num">{peso(f.spent)}</td>
                  <td className="num"><b>{peso(f.balance)}</b></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td><td className="num">{peso(data.allocated)}</td><td className="num">{peso(data.collected)}</td><td className="num">{peso(data.spent)}</td><td className="num">{peso(data.balance)}</td></tr></tfoot>
          </table>
        </div>
      </section>
      <div className="duo">
        <section className="panel chart">
          <div className="panelhead">
            <h2>Collections and disbursements by month</h2>
            <div className="legend"><span><i className="in" />Collections</span><span><i className="out" />Disbursements</span></div>
          </div>
          {months.length === 0 && <p className="muted">No transactions yet. Record the first one to see the trend.</p>}
          <div className="bars">
            {months.map((m) => (
              <div key={m} className="barcol">
                <div className="pair">
                  <i className="in" style={{ height: (val(m, 'collection') / max) * 100 + '%' }} title={peso(val(m, 'collection'))} />
                  <i className="out" style={{ height: (val(m, 'disbursement') / max) * 100 + '%' }} title={peso(val(m, 'disbursement'))} />
                </div>
                <small>{monthLabel(m)}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Recent entries</h2>
          <ul className="recent">
            {data.recent.map((t) => (
              <li key={t.id} className={t.type}>
                <div><b>{t.particulars}</b><small>{t.reference_no} · {t.fund?.code}</small></div>
                <span className={t.type === 'collection' ? 'in' : 'out'}>{t.type === 'collection' ? '+' : '−'}{peso(t.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Funds({ funds, reload }) {
  const remove = async (f) => {
    if (confirm(`Delete ${f.code} and all of its transactions?`)) { await api.del('/funds/' + f.id); reload(); }
  };
  return (
    <div className="fundlist">
      {funds.length === 0 && <p className="muted">No funds yet. Add the barangay's first fund to start tracking.</p>}
      {funds.map((f) => {
        const pool = Number(f.allocated_amount) + f.collected;
        const pct = pool ? Math.min(100, (f.spent / pool) * 100) : 0;
        return (
          <article key={f.id} className="fund">
            <header>
              <div><b>{f.name}</b><small>{f.code} · {f.source} · FY {f.fiscal_year}</small></div>
              <button className="link" onClick={() => remove(f)}>Delete</button>
            </header>
            <div className="meter"><i style={{ width: pct + '%' }} className={pct > 90 ? 'warn' : pct > 60 ? 'mid' : ''} /></div>
            <footer>
              <span>Used {pct.toFixed(0)}%</span>
              <span>Spent {peso(f.spent)}</span>
              <strong>Remaining {peso(f.balance)}</strong>
            </footer>
          </article>
        );
      })}
    </div>
  );
}

function Ledger({ funds, reload }) {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState({ fund_id: '', type: '', search: '' });
  const load = useCallback(() => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v));
    api.get('/transactions?' + p).then(setRows);
  }, [q]);
  useEffect(load, [load]);
  const remove = async (t) => {
    if (confirm(`Delete ${t.reference_no}?`)) { await api.del('/transactions/' + t.id); load(); reload(); }
  };
  return (
    <section className="panel">
      <div className="filters">
        <input placeholder="Search voucher, receipt, payee…" value={q.search} onChange={(e) => setQ({ ...q, search: e.target.value })} />
        <select value={q.fund_id} onChange={(e) => setQ({ ...q, fund_id: e.target.value })}>
          <option value="">All funds</option>{funds.map((f) => <option key={f.id} value={f.id}>{f.code}</option>)}
        </select>
        <select value={q.type} onChange={(e) => setQ({ ...q, type: e.target.value })}>
          <option value="">All types</option><option value="collection">Collections</option><option value="disbursement">Disbursements</option>
        </select>
      </div>
      <div className="scroll">
        <table className="ledger">
          <thead><tr><th>Date</th><th>Ref. no.</th><th>Fund</th><th>Particulars</th><th>Party</th><th className="num">Amount</th><th /></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>{t.transaction_date}</td><td>{t.reference_no}</td><td>{t.fund?.code}</td><td>{t.particulars}</td><td>{t.party}</td>
                <td className={'num ' + (t.type === 'collection' ? 'in' : 'out')}>{t.type === 'collection' ? '+' : '−'}{peso(t.amount)}</td>
                <td><button className="link" onClick={() => remove(t)}>Delete</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan="7" className="muted">No matching entries.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Main({ me, onLogout }) {
  const canWrite = ['admin', 'treasurer'].includes(me.role);
  const [view, setView] = useState('dashboard');
  const [dash, setDash] = useState(null);
  const [funds, setFunds] = useState([]);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    Promise.all([api.get('/dashboard'), api.get('/funds')])
      .then(([d, f]) => { setDash(d); setFunds(f); setError(''); })
      .catch(() => setError('Cannot reach the server. Start it with "php artisan serve" and refresh.'));
  }, []);
  useEffect(reload, [reload]);
  const nav = [['dashboard', 'Overview'], ['funds', 'Funds'], ['ledger', 'Ledger'], ...(me.role === 'admin' ? [['users', 'Users']] : [])];
  return (
    <div className={'shell' + (canWrite ? '' : ' readonly')}>
      <aside>
        <div className="brand">
          <div className="seal">B</div>
          <div><b>Barangay Funds</b><small>Tracking System</small></div>
        </div>
        <nav>
          {nav.map(([k, l]) => <button key={k} className={view === k ? 'active' : ''} onClick={() => setView(k)}><Icon k={k} />{l}</button>)}
        </nav>
        <div className="fy"><b>Fiscal year 2026</b>Figures cover the current budget year.</div>
        <div className="me">
          <div><b>{me.name}</b><small>{me.role}</small></div>
          <button onClick={() => { if (window.confirm('Are you sure you want to log out?')) onLogout(); }}>Log out</button>
        </div>
      </aside>
      <main>
        <header className="top">
          <h1>{nav.find((n) => n[0] === view)[1]}</h1>
          <div className="actions">
            {canWrite && view === 'funds' && <button onClick={() => setModal('fund')}>Add fund</button>}
            {canWrite && view !== 'users' && <button onClick={() => (funds.length ? setModal('tx') : (setView('funds'), setModal('fund')))}>Record transaction</button>}
          </div>
        </header>
        {error && <p className="banner">{error}</p>}
        {view === 'dashboard' && <Dashboard data={dash} funds={funds} />}
        {view === 'funds' && <Funds funds={funds} reload={reload} />}
        {view === 'ledger' && <Ledger funds={funds} reload={reload} />}
        {view === 'users' && <Users me={me} />}
      </main>
      {modal === 'fund' && <FundForm onSaved={reload} onClose={() => setModal(null)} />}
      {modal === 'tx' && <TxForm funds={funds} onSaved={reload} onClose={() => setModal(null)} />}
    </div>
  );
}

export default function App() {
  const [me, setMe] = useState(null);
  const [ready, setReady] = useState(!auth.has());
  useEffect(() => {
    if (auth.has()) api.get('/auth/me').then(setMe).catch(() => auth.set(null)).finally(() => setReady(true));
    const out = () => setMe(null);
    window.addEventListener('bf-logout', out);
    return () => window.removeEventListener('bf-logout', out);
  }, []);
  const logout = () => { api.post('/auth/logout').catch(() => {}); auth.set(null); setMe(null); };
  if (!ready) return null;
  return me ? <Main me={me} onLogout={logout} /> : <Login onDone={setMe} />;
}

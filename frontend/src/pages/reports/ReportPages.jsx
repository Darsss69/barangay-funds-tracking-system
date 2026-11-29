import { Fragment } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { downloadCsv, n } from '@/lib/csv';
import { date, num, peso, today } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { describeDenominations, describeTransaction, TYPE_LABELS } from '@/lib/transactions';
import { P, R, ReportLayout, RTable, SectionTitle, SummaryGrid } from '@/pages/reports/ReportLayout';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const crumbs = [{ label: 'Reports', to: '/reports' }];

/** Transaction listing shared by daily and monthly reports. */
function TxTable({ rows, showDate }) {
  const posted = rows.filter((t) => t.status === 'posted');
  return (
    <RTable
      head={[...(showDate ? ['Date'] : []), 'Reference', 'Type', 'Particulars', 'Project / CA', 'Fund', { label: 'Amount', right: true }]}
      rows={rows.map((t) => (
        <tr key={t.id} className={t.status === 'void' ? 'void' : undefined}>
          {showDate && <td className="whitespace-nowrap">{date(t.transaction_date)}</td>}
          <td className="font-mono text-[11px]">{t.reference_no}</td>
          <td>{TYPE_LABELS[t.type]}{t.status === 'void' && ' (VOID)'}</td>
          <td>{describeTransaction(t)}</td>
          <td className="font-mono text-[11px]">{[t.project?.code, t.allocation?.code].filter(Boolean).join(' / ')}</td>
          <td>{t.fund?.code}</td>
          <P v={t.amount} />
        </tr>
      ))}
      foot={posted.length > 0 && (
        <tr><td colSpan={showDate ? 6 : 5}>{posted.length} posted record{posted.length > 1 ? 's' : ''}</td><td /></tr>
      )}
    />
  );
}

const txCsv = (rows) => [
  ['Date', 'Reference', 'Type', 'Status', 'Particulars', 'Project', 'Cash advance', 'Fund', 'Amount', 'Recorded by'],
  ...rows.map((t) => [t.transaction_date, t.reference_no, TYPE_LABELS[t.type], t.status, describeTransaction(t), t.project?.code, t.allocation?.code, t.fund?.code, n(t.amount), t.recorded_by?.name]),
];

// ------------------------------------------------------------------ Daily

export function DailyReport() {
  usePage('Daily cash report', crumbs);
  const [params, setParams] = useSearchParams();
  const day = params.get('date') ?? today();
  const { data, loading, error, reload } = useApi('/reports/daily', { date: day });
  const t = data?.totals;

  return (
    <ReportLayout
      title="Daily cash report"
      period={date(day)}
      loading={!data && loading}
      error={error}
      onRetry={reload}
      filters={<Input type="date" value={day} max={today()} onChange={(e) => setParams({ date: e.target.value })} className="w-44" aria-label="Date" />}
      onCsv={data && (() => downloadCsv(`daily-cash-report-${day}.csv`, txCsv(data.rows.data ?? data.rows)))}
    >
      {data && (
        <>
          <SummaryGrid items={[
            ['Collections', t.collection], ['Cash advances released', t.release], ['Expenses liquidated', t.expense],
            ['Change returned', t.refund], ['Cash in (collections + returns)', data.cash.cash_in], ['Cash out (releases)', data.cash.cash_out],
          ]}
          />
          <p className="mb-4 text-right font-bold">Net cash movement for the day: <span className="tabular">{peso(data.cash.net)}</span></p>
          <TxTable rows={data.rows.data ?? data.rows} />
        </>
      )}
    </ReportLayout>
  );
}

// ------------------------------------------------------------------ Monthly

export function MonthlyReport() {
  usePage('Monthly report', crumbs);
  const { meta } = useAuth();
  const [params, setParams] = useSearchParams();
  const now = new Date();
  const year = Number(params.get('year') ?? now.getFullYear());
  const month = Number(params.get('month') ?? now.getMonth() + 1);
  const { data, loading, error, reload } = useApi('/reports/monthly', { year, month });
  const rows = data?.rows.data ?? data?.rows ?? [];
  const years = [...new Set([...(meta?.fiscal_years ?? []), now.getFullYear()])].sort((a, b) => b - a);

  return (
    <ReportLayout
      title="Monthly report of collections and disbursements"
      period={data?.label}
      loading={!data && loading}
      error={error}
      onRetry={reload}
      filters={(
        <>
          <Select value={String(month)} onValueChange={(v) => setParams({ year, month: v })}>
            <SelectTrigger className="w-40" aria-label="Month"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setParams({ year: v, month })}>
            <SelectTrigger className="w-28" aria-label="Year"><SelectValue /></SelectTrigger>
            <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </>
      )}
      onCsv={data && (() => downloadCsv(`monthly-report-${year}-${String(month).padStart(2, '0')}.csv`, [
        ['Date', 'Collections', 'Releases', 'Expenses', 'Returns'],
        ...data.by_day.map((d) => [d.date, n(d.collection), n(d.release), n(d.expense), n(d.refund)]),
        [], ...txCsv(rows),
      ]))}
    >
      {data && (
        <>
          <SummaryGrid items={[
            ['Collections', data.totals.collection], ['Releases', data.totals.release], ['Expenses', data.totals.expense],
            ['Returns of change', data.totals.refund], ['Cash in', data.cash.cash_in], ['Cash out', data.cash.cash_out],
          ]}
          />
          <SectionTitle>Totals per day</SectionTitle>
          <RTable
            head={['Date', { label: 'Collections', right: true }, { label: 'Releases', right: true }, { label: 'Expenses', right: true }, { label: 'Returns', right: true }]}
            rows={data.by_day.map((d) => (
              <tr key={d.date}><td>{date(d.date)}</td><P v={d.collection} /><P v={d.release} /><P v={d.expense} /><P v={d.refund} /></tr>
            ))}
            foot={data.by_day.length > 0 && (
              <tr><td>Total</td><P v={data.totals.collection} /><P v={data.totals.release} /><P v={data.totals.expense} /><P v={data.totals.refund} /></tr>
            )}
          />
          <SectionTitle>Totals per fund</SectionTitle>
          <RTable
            head={['Fund', { label: 'Collections', right: true }, { label: 'Releases', right: true }, { label: 'Expenses', right: true }, { label: 'Returns', right: true }]}
            rows={data.by_fund.map((f) => (
              <tr key={f.fund.id}><td>{f.fund.code} — {f.fund.name}</td><P v={f.collection} /><P v={f.release} /><P v={f.expense} /><P v={f.refund} /></tr>
            ))}
          />
          <SectionTitle>All transactions</SectionTitle>
          <TxTable rows={rows} showDate />
        </>
      )}
    </ReportLayout>
  );
}

// ------------------------------------------------------------------ Year-end

export function YearEndReport() {
  usePage('Year-end report', crumbs);
  const { meta, year: selectedYear } = useAuth();
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year') ?? selectedYear);
  const { data, loading, error, reload } = useApi('/reports/year-end', { year });
  const t = data?.totals;
  const head = ['Fund', { label: 'Appropriation', right: true }, { label: 'Committed', right: true }, { label: 'Available', right: true },
    { label: 'Released', right: true }, { label: 'Spent', right: true }, { label: 'Returned', right: true }, { label: 'Collections', right: true }];

  return (
    <ReportLayout
      landscape
      title="Year-end report on the status of funds"
      period={`Fiscal year ${year}`}
      loading={!data && loading}
      error={error}
      onRetry={reload}
      filters={(
        <Select value={String(year)} onValueChange={(v) => setParams({ year: v })}>
          <SelectTrigger className="w-32" aria-label="Fiscal year"><SelectValue /></SelectTrigger>
          <SelectContent>{(meta?.fiscal_years ?? []).map((y) => <SelectItem key={y} value={String(y)}>FY {y}</SelectItem>)}</SelectContent>
        </Select>
      )}
      onCsv={data && (() => downloadCsv(`year-end-${year}.csv`, [
        ['Fund code', 'Fund', 'Appropriation', 'Committed', 'Available', 'Released', 'Spent', 'Returned', 'Collections'],
        ...data.funds.map((f) => [f.code, f.name, n(f.appropriation), n(f.committed), n(f.available), n(f.released), n(f.spent), n(f.returned), n(f.collections)]),
        ['', 'TOTAL', n(t.appropriation), n(t.committed), n(t.available), n(t.released), n(t.spent), n(t.returned), n(t.collections)],
        [], ['Fund code', 'Project code', 'Project', 'Status', 'Budget', 'Released', 'Spent', 'Returned', 'Remaining'],
        ...data.funds.flatMap((f) => f.projects.map((p) => [f.code, p.code, p.name, p.status, n(p.budget), n(p.released), n(p.spent), n(p.returned), n(p.remaining)])),
      ]))}
    >
      {data && (
        <>
          <RTable
            head={head}
            rows={data.funds.map((f) => (
              <tr key={f.id}>
                <td><b>{f.code}</b> — {f.name}</td>
                <P v={f.appropriation} /><P v={f.committed} /><P v={f.available} /><P v={f.released} /><P v={f.spent} /><P v={f.returned} /><P v={f.collections} />
              </tr>
            ))}
            foot={t && (
              <tr><td>Total</td><P v={t.appropriation} /><P v={t.committed} /><P v={t.available} /><P v={t.released} /><P v={t.spent} /><P v={t.returned} /><P v={t.collections} /></tr>
            )}
          />
          <SectionTitle>Projects by fund</SectionTitle>
          <RTable
            head={['Fund', 'Project', 'Status', { label: 'Budget', right: true }, { label: 'Released', right: true }, { label: 'Spent', right: true }, { label: 'Returned', right: true }, { label: 'Remaining', right: true }]}
            rows={data.funds.flatMap((f) => f.projects.map((p) => (
              <tr key={p.id}>
                <td>{f.code}</td><td>{p.code} — {p.name}</td><td className="capitalize">{p.status.replace(/_/g, ' ')}</td>
                <P v={p.budget} /><P v={p.released} /><P v={p.spent} /><P v={p.returned} /><P v={p.remaining} />
              </tr>
            )))}
            empty="No approved projects this fiscal year."
          />
        </>
      )}
    </ReportLayout>
  );
}

// ------------------------------------------------------------------ Project liquidation

export function ProjectReport() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(`/reports/projects/${id}`);
  const p = data?.project.data ?? data?.project;
  const allocations = data?.allocations.data ?? data?.allocations ?? [];
  usePage(p ? `Report · ${p.code}` : 'Project report', crumbs);

  const csv = () => downloadCsv(`project-report-${p.code}.csv`, [
    ['Cash advance', 'Custodian', 'Type', 'Date', 'Reference', 'Particulars', 'Supplier', 'Amount', 'Status', 'Review'],
    ...allocations.flatMap((a) => [
      ...(a.release ? [[a.code, a.custodian?.name, 'Release', a.release.transaction_date, a.release.details.dv_no, a.purpose, '', n(a.release.amount), a.release.status, '']] : []),
      ...a.expenses.map((e) => [a.code, a.custodian?.name, 'Expense', e.transaction_date, e.details.receipt_no, `${e.details.item_description} (${num(e.details.quantity)} ${e.details.unit} x ${n(e.details.unit_cost)})`, e.details.supplier, n(e.amount), e.status, e.details.review_status]),
      ...a.refunds.map((r) => [a.code, a.custodian?.name, 'Return of change', r.transaction_date, r.details.or_no, describeDenominations(r.details.denominations), '', n(r.amount), r.status, '']),
    ]),
  ]);

  return (
    <ReportLayout
      title="Project liquidation report"
      period={p && `${p.code} · ${p.name}`}
      loading={!data && loading}
      error={error}
      onRetry={reload}
      filters={p && <Link to={`/projects/${p.id}`} className="text-sm text-primary hover:underline">Open project</Link>}
      onCsv={data && csv}
    >
      {p && (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-x-8 gap-y-0.5">
            <div className="flex gap-2"><dt className="w-32">Fund source:</dt><dd>{p.fund?.code} — {p.fund?.name}</dd></div>
            <div className="flex gap-2"><dt className="w-32">Status:</dt><dd className="font-bold uppercase">{p.status_label}</dd></div>
            <div className="flex gap-2"><dt className="w-32">Approved by:</dt><dd>{p.approved_by?.name ?? '—'} {p.approved_at && `(${date(p.approved_at)})`}</dd></div>
            <div className="flex gap-2"><dt className="w-32">Period:</dt><dd>{date(p.start_date)} – {date(p.target_end_date)}</dd></div>
            {p.closed_at && <div className="flex gap-2"><dt className="w-32">Closed:</dt><dd>{date(p.closed_at)}</dd></div>}
          </dl>
          <SummaryGrid items={[
            ['Budget', p.summary.budget, true], ['Allocated', p.summary.allocated], ['Released', p.summary.released],
            ['Spent', p.summary.spent, true], ['Returned', p.summary.returned], ['Remaining', p.summary.remaining, true],
          ]}
          />

          {allocations.map((a) => (
            <section key={a.id} className="report-block mb-6">
              <SectionTitle>{a.code} — {a.custodian?.name}{a.custodian?.position_title && `, ${a.custodian.position_title}`}</SectionTitle>
              <p className="mb-2">
                Purpose: {a.purpose}. Amount {peso(a.amount)}. Status: <b>{a.status_label}</b>.
                {a.release && ` Released ${date(a.release.transaction_date)} under ${a.release.details.dv_no}${a.release.details.check_no ? `, check ${a.release.details.check_no}` : ''}.`}
                {a.audited_by && ` Audited by ${a.audited_by.name} on ${date(a.audited_at)}.`}
              </p>
              <RTable
                head={['Date', 'Receipt no.', 'Item', 'Supplier', { label: 'Qty × unit cost', right: true }, { label: 'Amount', right: true }]}
                rows={a.expenses.map((e) => (
                  <tr key={e.id} className={e.status === 'void' ? 'void' : undefined}>
                    <td className="whitespace-nowrap">{date(e.transaction_date)}</td>
                    <td className="font-mono text-[11px]">{e.details.receipt_no}</td>
                    <td>{e.details.item_description}{e.status === 'void' && ' (VOID)'}</td>
                    <td>{e.details.supplier}</td>
                    <R>{num(e.details.quantity)} {e.details.unit} × {peso(e.details.unit_cost)}</R>
                    <P v={e.amount} />
                  </tr>
                ))}
                foot={(
                  <>
                    <tr><td colSpan={5}>Cash advance released</td><P v={a.summary.released} /></tr>
                    <tr><td colSpan={5}>Less: total expenses liquidated</td><P v={a.summary.spent} /></tr>
                    {a.refunds.filter((r) => r.status === 'posted').map((r) => (
                      <tr key={r.id}><td colSpan={5}>Less: change returned, OR {r.details.or_no} ({describeDenominations(r.details.denominations)})</td><P v={r.amount} /></tr>
                    ))}
                    <tr><td colSpan={5}>Balance</td><P v={a.summary.balance} /></tr>
                  </>
                )}
                empty="No expenses recorded."
              />
            </section>
          ))}
          {!allocations.length && <p className="italic">No cash advances.</p>}
        </>
      )}
    </ReportLayout>
  );
}

// ------------------------------------------------------------------ Custodian accountability

export function CustodianReport() {
  usePage('Custodian accountability', crumbs);
  const { data, loading, error, reload } = useApi('/reports/custodians');

  return (
    <ReportLayout
      title="Report of accountability for cash advances"
      period={data && `As of ${date(data.as_of)}`}
      loading={!data && loading}
      error={error}
      onRetry={reload}
      onCsv={data && (() => downloadCsv(`custodian-accountability-${data.as_of}.csv`, [
        ['Custodian', 'Cash advance', 'Project', 'Purpose', 'Released', 'Spent', 'Returned', 'Balance', 'Due date', 'Status', 'Overdue'],
        ...data.custodians.flatMap((c) => (c.allocations.data ?? c.allocations).map((a) => [
          c.custodian.name, a.code, a.project?.code, a.purpose, n(a.summary.released), n(a.summary.spent), n(a.summary.returned), n(a.summary.balance), a.due_date, a.status_label, a.is_overdue ? 'YES' : '',
        ])),
      ]))}
    >
      {data && (
        <>
          <p className="mb-4">
            Total cash still held by custodians: <b className="tabular">{peso(data.total_balance)}</b>.
            {data.overdue > 0 ? <> <b className="text-red-700">{data.overdue} overdue</b> liquidation{data.overdue > 1 ? 's' : ''}.</> : ' No overdue liquidations.'}
          </p>
          <RTable
            head={['Custodian / cash advance', 'Project', { label: 'Released', right: true }, { label: 'Spent', right: true }, { label: 'Returned', right: true }, { label: 'Balance', right: true }, 'Due', 'Status']}
            rows={data.custodians.map((c) => (
              <Fragment key={c.custodian.id}>
                <tr className="font-bold">
                  <td colSpan={2}>{c.custodian.name}{c.custodian.position_title && `, ${c.custodian.position_title}`}</td>
                  <P v={c.released} /><P v={c.spent} /><P v={c.returned} /><P v={c.balance} /><td colSpan={2}>{c.overdue ? `${c.overdue} overdue` : ''}</td>
                </tr>
                {(c.allocations.data ?? c.allocations).map((a) => (
                  <tr key={a.id} className={a.is_overdue ? 'text-red-700' : undefined}>
                    <td className="pl-5">{a.code} — {a.purpose}</td>
                    <td>{a.project?.code}</td>
                    <P v={a.summary.released} /><P v={a.summary.spent} /><P v={a.summary.returned} /><P v={a.summary.balance} />
                    <td className="whitespace-nowrap">{date(a.due_date)}{a.is_overdue && ` (${-a.days_to_due} days overdue)`}</td>
                    <td>{a.status_label}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
            empty="No custodian is holding cash. Every cash advance is settled."
          />
        </>
      )}
    </ReportLayout>
  );
}

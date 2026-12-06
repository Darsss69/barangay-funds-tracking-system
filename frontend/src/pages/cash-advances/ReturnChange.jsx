import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AlertBox } from '@/components/alert-box';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { PageHeader } from '@/components/page-header';
import { LoadError } from '@/components/table-states';
import { DetailSkeleton } from '@/pages/projects/ProjectDetail';
import { api } from '@/lib/api';
import { peso, today } from '@/lib/format';
import { useApi, useForm } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { cn } from '@/lib/utils';

/** Philippine money accepted in a return of change. */
const ROWS = [
  ...[1000, 500, 200, 100, 50, 20].map((d) => ({ kind: 'bill', denomination: d })),
  ...[20, 10, 5, 1, 0.25].map((d) => ({ kind: 'coin', denomination: d })),
];
const key = (r) => `${r.kind}-${r.denomination}`;
const toCents = (v) => Math.round(Number(v) * 100);
const label = (d) => (d < 1 ? `₱${d.toFixed(2)}` : `₱${d.toLocaleString('en-PH')}`);

export default function ReturnChange() {
  const { id } = useParams();
  const navigate = useNavigate();
  const res = useApi(`/allocations/${id}`);
  const a = res.data?.data;
  const [counts, setCounts] = useState({});
  const f = useForm({ or_no: '', transaction_date: today() });

  usePage('Return of change', [
    { label: 'Cash Advances', to: '/cash-advances' },
    ...(a ? [{ label: a.code, to: `/cash-advances/${a.id}` }] : []),
  ]);

  const requiredCents = a ? toCents(a.summary.balance) : 0;
  const countedCents = useMemo(
    () => ROWS.reduce((sum, r) => sum + toCents(r.denomination) * (counts[key(r)] || 0), 0),
    [counts],
  );
  const diff = countedCents - requiredCents;
  const exact = requiredCents > 0 && diff === 0;

  if (res.error) return <LoadError error={res.error} onRetry={res.reload} />;
  if (!a) return <DetailSkeleton />;

  const setQty = (r, q) => setCounts((c) => ({ ...c, [key(r)]: Math.max(0, Math.min(100000, Number.isFinite(q) ? Math.floor(q) : 0)) }));

  async function save(e) {
    e.preventDefault();
    const denominations = ROWS.filter((r) => counts[key(r)] > 0).map((r) => ({ ...r, quantity: counts[key(r)] }));
    const ok = await f.submit((v) => api.post(`/allocations/${a.id}/refund`, { ...v, denominations }), { success: 'Return of change recorded' });
    if (ok) navigate(`/cash-advances/${a.id}`);
  }

  if (!a.can.refund) {
    return (
      <>
        <PageHeader title="Return of change" />
        <AlertBox tone="info" title="Nothing to record here">
          A return of change can be recorded by the Treasurer after the liquidation of {a.code} is audited and only while there is change to return.
        </AlertBox>
      </>
    );
  }

  return (
    <form onSubmit={save} noValidate>
      <PageHeader
        title="Return of change"
        description={`${a.code} · ${a.custodian?.name} · ${a.purpose}. Count the cash handed back and enter how many of each bill and coin.`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="gap-0 py-0">
          <div className="grid grid-cols-[1fr_auto_120px] items-center gap-4 border-b bg-muted/40 px-5 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <span>Denomination</span>
            <span className="w-[166px] text-center">Quantity</span>
            <span className="text-right">Subtotal</span>
          </div>
          {ROWS.map((r, i) => {
            const qty = counts[key(r)] || 0;
            const sub = toCents(r.denomination) * qty;
            const firstCoin = r.kind === 'coin' && ROWS[i - 1]?.kind === 'bill';
            return (
              <div key={key(r)}>
                {(i === 0 || firstCoin) && (
                  <p className="border-b bg-white px-5 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{r.kind === 'bill' ? 'Bills' : 'Coins'}</p>
                )}
                <div className={cn('grid h-12 grid-cols-[1fr_auto_120px] items-center gap-4 border-b px-5 last:border-b-0', qty > 0 && 'bg-accent/40')}>
                  <span className="flex items-center gap-2.5">
                    <span className={cn(
                      'flex h-6 items-center justify-center text-[11px] font-semibold',
                      r.kind === 'bill' ? 'w-10 rounded-sm border border-primary/30 bg-primary/5 text-primary' : 'size-6 rounded-full border border-gold/50 bg-gold/10 text-gold',
                    )}
                    >
                      {r.kind === 'bill' ? '₱' : '¢'}
                    </span>
                    <span className="tabular font-medium">{label(r.denomination)}</span>
                    <span className="text-xs text-muted-foreground">{r.kind}</span>
                  </span>
                  <div className="flex w-[166px] items-center gap-1">
                    <Button type="button" variant="outline" size="icon" className="size-8" onClick={() => setQty(r, qty - 1)} disabled={qty === 0} aria-label={`One less ${label(r.denomination)} ${r.kind}`}>
                      <Minus />
                    </Button>
                    <Input
                      type="number" min="0" inputMode="numeric" value={qty || ''} placeholder="0"
                      onChange={(e) => setQty(r, Number(e.target.value))}
                      className="tabular h-8 w-20 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" aria-label={`Number of ${label(r.denomination)} ${r.kind}s`}
                    />
                    <Button type="button" variant="outline" size="icon" className="size-8" onClick={() => setQty(r, qty + 1)} aria-label={`One more ${label(r.denomination)} ${r.kind}`}>
                      <Plus />
                    </Button>
                  </div>
                  <span className={cn('tabular text-right', qty ? 'font-medium' : 'text-muted-foreground')}>{peso(sub / 100)}</span>
                </div>
              </div>
            );
          })}
        </Card>

        {/* Running total */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="gap-4 px-5 py-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Released</dt><dd className="tabular">{peso(a.summary.released)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Expenses (audited)</dt><dd className="tabular">− {peso(a.summary.spent)}</dd></div>
              <div className="flex justify-between border-t pt-2 font-semibold"><dt>Change to return</dt><dd className="tabular">{peso(requiredCents / 100)}</dd></div>
            </dl>
            <div className={cn('rounded-md border-2 p-4 text-center', exact ? 'border-success bg-success-soft' : 'border-dashed')}>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Counted</p>
              <p className={cn('tabular text-3xl font-semibold', exact && 'text-success')}>{peso(countedCents / 100)}</p>
              {exact ? (
                <p className="mt-1 flex items-center justify-center gap-1.5 text-sm font-medium text-success"><CheckCircle2 className="size-4" /> Exactly matches the change</p>
              ) : (
                <p className={cn('mt-1 text-sm', diff > 0 ? 'text-danger' : 'text-muted-foreground')}>
                  {countedCents === 0 ? 'Enter the bills and coins counted' : diff > 0 ? `${peso(diff / 100)} too much` : `${peso(-diff / 100)} still missing`}
                </p>
              )}
            </div>
            {countedCents > 0 && (
              <Button type="button" variant="ghost" size="sm" className="-mt-2 self-center text-muted-foreground" onClick={() => setCounts({})}>
                <RotateCcw /> Clear counts
              </Button>
            )}
          </Card>

          <Card className="gap-4 px-5 py-5">
            <ErrorSummary errors={f.errors} shown={['or_no', 'transaction_date']} />
            <FormField label="Official Receipt no." htmlFor="or" required error={f.errors.or_no}>
              <Input id="or" value={f.values.or_no} onChange={f.set('or_no')} placeholder="OR-0007210" aria-invalid={!!f.errors.or_no} />
            </FormField>
            <FormField label="Date returned" htmlFor="rdate" required error={f.errors.transaction_date}>
              <Input id="rdate" type="date" max={today()} value={f.values.transaction_date} onChange={f.set('transaction_date')} />
            </FormField>
            <Button type="submit" className="w-full" disabled={!exact || !f.values.or_no.trim() || f.busy}>
              {f.busy && <Loader2 className="animate-spin" />} Save return of change
            </Button>
            {!exact && <p className="text-center text-xs text-muted-foreground">Saving is enabled when the count equals {peso(requiredCents / 100)} exactly.</p>}
          </Card>
        </div>
      </div>
    </form>
  );
}

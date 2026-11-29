import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Flag, Loader2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { AlertBox } from '@/components/alert-box';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { ReceiptView } from '@/components/receipt';
import { LoadError } from '@/components/table-states';
import { DetailSkeleton } from '@/pages/projects/ProjectDetail';
import { api } from '@/lib/api';
import { date, num, peso } from '@/lib/format';
import { useApi, useForm } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { cn } from '@/lib/utils';

/** Auditor checks every expense line against its receipt, then approves or returns the liquidation. */
export default function AuditReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const res = useApi(`/allocations/${id}`);
  const a = res.data?.data;
  const lines = useMemo(() => (a?.expenses ?? []).filter((e) => e.status === 'posted'), [a]);

  const [selected, setSelected] = useState(null);
  const [review, setReview] = useState({}); // id -> { review_status, review_remarks }
  const f = useForm({ remarks: '' });

  usePage('Audit review', [
    { label: 'Approvals', to: '/approvals?tab=liquidations' },
    ...(a ? [{ label: a.code, to: `/cash-advances/${a.id}` }] : []),
  ]);

  useEffect(() => {
    if (!lines.length) return;
    // Open on the first line that still needs checking (on a resubmission, earlier approvals are kept).
    setSelected((s) => s ?? (lines.find((e) => e.details.review_status !== 'approved') ?? lines[0]).id);
    // Start from the previous review (e.g. a resubmitted liquidation keeps earlier approvals).
    setReview(Object.fromEntries(lines.map((e) => [e.id, {
      review_status: e.details.review_status === 'pending' ? null : e.details.review_status,
      review_remarks: e.details.review_remarks ?? '',
    }])));
  }, [lines]);

  if (res.error) return <LoadError error={res.error} onRetry={res.reload} />;
  if (!a) return <DetailSkeleton />;

  if (!a.can.audit) {
    return (
      <>
        <PageHeader title="Audit review" />
        <AlertBox tone="info" title="This liquidation is not waiting for audit">
          {a.code} is currently “{a.status_label}”. Only submitted liquidations can be audited, by the Auditor.
        </AlertBox>
      </>
    );
  }

  const current = lines.find((e) => e.id === selected) ?? lines[0];
  const decided = lines.filter((e) => review[e.id]?.review_status).length;
  const flaggedCount = lines.filter((e) => review[e.id]?.review_status === 'rejected').length;
  const allReviewed = decided === lines.length;
  const missingFlagReason = lines.some((e) => review[e.id]?.review_status === 'rejected' && !review[e.id]?.review_remarks?.trim());

  const mark = (expenseId, status) => {
    setReview((r) => ({ ...r, [expenseId]: { ...r[expenseId], review_status: status } }));
    // Move to the next undecided line after approving.
    if (status === 'approved') {
      const next = lines.find((e) => e.id !== expenseId && !review[e.id]?.review_status);
      if (next) setSelected(next.id);
    }
  };

  async function submit(decision) {
    const body = {
      decision,
      remarks: f.values.remarks,
      lines: lines.map((e) => ({
        transaction_id: e.id,
        review_status: review[e.id]?.review_status ?? 'approved',
        review_remarks: review[e.id]?.review_remarks || null,
      })),
    };
    const ok = await f.submit(() => api.post(`/allocations/${a.id}/audit`, body), {
      success: decision === 'approve' ? 'Liquidation audited' : 'Liquidation returned for correction',
    });
    if (ok) navigate(`/cash-advances/${a.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Audit review · ${a.code}`}
        description={`${a.custodian?.name} · ${a.purpose}. Released ${peso(a.summary.released)}, liquidated ${peso(a.summary.spent)}, balance to return ${peso(a.summary.balance)}.`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Lines */}
        <Card className="gap-0 self-start py-0">
          <div className="flex items-center justify-between border-b px-4 py-3 text-sm">
            <span className="font-medium">Expense lines</span>
            <span className="text-muted-foreground">{decided} of {lines.length} reviewed</span>
          </div>
          <ul>
            {lines.map((e) => {
              const d = e.details;
              const r = review[e.id] ?? {};
              const active = current?.id === e.id;
              return (
                <li key={e.id} className={cn('border-b last:border-b-0', active && 'bg-accent/60')}>
                  <button type="button" onClick={() => setSelected(e.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left outline-none focus-visible:bg-accent">
                    <span className={cn(
                      'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                      r.review_status === 'approved' && 'border-success bg-success text-white',
                      r.review_status === 'rejected' && 'border-danger bg-danger text-white',
                    )}
                    >
                      {r.review_status === 'approved' && <Check className="size-3" />}
                      {r.review_status === 'rejected' && <Flag className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{d.item_description}</span>
                      <span className="tabular block text-xs text-muted-foreground">{num(d.quantity)} {d.unit} × {peso(d.unit_cost)} · {d.receipt_no}</span>
                    </span>
                    <Money value={e.amount} className="text-sm font-medium" />
                  </button>
                  {active && (
                    <div className="space-y-2 px-4 pb-3 pl-12">
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant={r.review_status === 'approved' ? 'default' : 'outline'} onClick={() => mark(e.id, 'approved')}>
                          <Check /> Receipt matches
                        </Button>
                        <Button type="button" size="sm" variant={r.review_status === 'rejected' ? 'destructive' : 'outline'} onClick={() => mark(e.id, 'rejected')}>
                          <Flag /> Flag
                        </Button>
                      </div>
                      {r.review_status === 'rejected' && (
                        <Textarea
                          rows={2} placeholder="What is wrong with this line? (required)" autoFocus
                          value={r.review_remarks ?? ''}
                          onChange={(ev) => setReview((x) => ({ ...x, [e.id]: { ...x[e.id], review_remarks: ev.target.value } }))}
                          aria-label="Reason for flagging"
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            {!lines.length && <li className="p-6 text-sm text-muted-foreground">This liquidation has no expenses. Approving it means the whole amount must be returned.</li>}
          </ul>
        </Card>

        {/* Receipt side by side */}
        <Card className="gap-3 self-start px-4 py-4 lg:sticky lg:top-20">
          {current ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <p className="font-medium">{current.details.supplier} · {current.details.receipt_no}</p>
                <p className="text-muted-foreground">{date(current.transaction_date)} · recorded by {current.recorded_by?.name}</p>
              </div>
              <div className="rounded-md bg-muted/50 p-2"><ReceiptView expense={current} /></div>
              <p className="tabular text-sm">
                Check: <span className="font-medium">{num(current.details.quantity)} {current.details.unit} × {peso(current.details.unit_cost)} = {peso(current.amount)}</span>
              </p>
            </>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">No receipt to show.</p>
          )}
        </Card>
      </div>

      {/* Overall decision */}
      <Card className="gap-4 px-5 py-5">
        <ErrorSummary errors={f.errors} shown={['remarks']} />
        <FormField
          label="Audit remarks" htmlFor="audit-remarks" required={flaggedCount > 0}
          hint={flaggedCount > 0 ? 'Required when returning for correction. The custodian will see this.' : 'Optional when approving.'}
          error={f.errors.remarks}
        >
          <Textarea id="audit-remarks" rows={2} value={f.values.remarks} onChange={f.set('remarks')} aria-invalid={!!f.errors.remarks} />
        </FormField>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-sm text-muted-foreground">
            {!allReviewed ? `Review all ${lines.length} lines to approve.` : flaggedCount ? `${flaggedCount} line${flaggedCount > 1 ? 's' : ''} flagged.` : 'All lines match their receipts.'}
          </p>
          <Button
            variant="outline"
            onClick={() => submit('return')}
            disabled={f.busy || !f.values.remarks.trim() || missingFlagReason}
          >
            {f.busy ? <Loader2 className="animate-spin" /> : <Undo2 />} Return for correction
          </Button>
          <Button onClick={() => submit('approve')} disabled={f.busy || !allReviewed || flaggedCount > 0}>
            {f.busy ? <Loader2 className="animate-spin" /> : <Check />} Approve liquidation
          </Button>
        </div>
      </Card>
    </div>
  );
}

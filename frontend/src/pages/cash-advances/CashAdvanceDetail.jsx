import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Ban, CheckCircle2, ClipboardCheck, Coins, HandCoins, Pencil, Plus, Send, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { AlertBox } from '@/components/alert-box';
import { DueDate } from '@/components/allocations-table';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DecisionDialog } from '@/components/decision-dialog';
import { ExpenseTable } from '@/components/expense-table';
import { AllocationFormDialog } from '@/components/forms/allocation-form-dialog';
import { ExpenseForm } from '@/components/forms/expense-form';
import { ReleaseDialog } from '@/components/forms/release-dialog';
import { Money } from '@/components/money';
import { RefundTable } from '@/components/refund-table';
import { StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { Stepper } from '@/components/stepper';
import { LoadError } from '@/components/table-states';
import { VoidDialog } from '@/components/void-dialog';
import { DetailSkeleton } from '@/pages/projects/ProjectDetail';
import { api } from '@/lib/api';
import { date, dateTime, peso } from '@/lib/format';
import { act, useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

/** One cash advance and its liquidation. */
export default function CashAdvanceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const res = useApi(`/allocations/${id}`);
  const a = res.data?.data;

  const [decision, setDecision] = useState(null);
  const [releasing, setReleasing] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [adding, setAdding] = useState(true);
  // The project's remaining budget is needed only when editing the amount.
  const projectForEdit = useApi(editing && a ? `/projects/${a.project.id}` : null);

  usePage(a ? `${a.code} · ${a.custodian?.name}` : 'Cash advance', [
    { label: 'Cash Advances', to: '/cash-advances' },
    ...(a?.project ? [{ label: a.project.code, to: `/projects/${a.project.id}` }] : []),
  ]);

  if (res.error) return <LoadError error={res.error} onRetry={res.reload} />;
  if (!a) return <DetailSkeleton />;

  const s = a.summary;
  const can = a.can;
  const expenses = a.expenses ?? [];
  const posted = expenses.filter((e) => e.status === 'posted');
  const flagged = posted.filter((e) => e.details.review_status === 'rejected');
  const room = Number(s.balance); // cash not yet accounted for
  const release = a.release;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">{a.code}</span> ·{' '}
            <Link to={`/projects/${a.project?.id}`} className="text-primary hover:underline">{a.project?.code} {a.project?.name}</Link>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">{a.purpose}</h1>
            <StatusBadge status={a.is_overdue ? 'overdue' : a.status} label={a.is_overdue ? `Overdue · ${a.status_label}` : undefined} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Custodian: <span className="font-medium text-foreground">{a.custodian?.name}</span>
            {a.custodian?.position_title && ` (${a.custodian.position_title})`} · Liquidation due {date(a.due_date)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can.update && <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>}
          {can.cancel && (
            <Button variant="outline" onClick={() => setDecision({ mode: 'cancel', url: `/allocations/${a.id}/cancel`, title: `Cancel ${a.code}?`, description: 'The amount goes back to the project budget.' })}>
              <Ban /> Cancel
            </Button>
          )}
          {can.decide && (
            <>
              <Button variant="outline" onClick={() => setDecision({ mode: 'reject', url: `/allocations/${a.id}/reject`, subject: a.code, toast: 'Cash advance rejected', description: 'A rejected cash advance is cancelled and its amount returns to the project budget.' })}>
                <XCircle /> Reject
              </Button>
              <Button onClick={() => setDecision({ mode: 'approve', url: `/allocations/${a.id}/approve`, subject: a.code, toast: 'Cash advance approved', description: `${peso(a.amount)} to ${a.custodian?.name} for ${a.purpose}.` })}>
                <CheckCircle2 /> Approve
              </Button>
            </>
          )}
          {can.release && <Button onClick={() => setReleasing(a)}><HandCoins /> Release cash</Button>}
          {can.liquidate && (
            <Button onClick={() => setSubmitting(true)} disabled={flagged.length > 0}><Send /> Submit liquidation</Button>
          )}
          {can.audit && <Button onClick={() => navigate(`/cash-advances/${a.id}/audit`)}><ClipboardCheck /> Review liquidation</Button>}
          {can.refund && <Button onClick={() => navigate(`/cash-advances/${a.id}/return`)}><Coins /> Record return of change</Button>}
        </div>
      </div>

      {/* Status messages */}
      {a.status === 'returned_for_correction' && (
        <AlertBox tone="error" title="Returned for correction by the auditor">
          {a.audit_remarks} {flagged.length > 0 && `Fix or void the ${flagged.length} flagged expense${flagged.length > 1 ? 's' : ''}, then submit again.`}
        </AlertBox>
      )}
      {a.status === 'cancelled' && a.decision_remarks && <AlertBox tone="info" title="Cancelled">{a.decision_remarks}</AlertBox>}
      {a.status === 'audited' && Number(s.balance) > 0 && (
        <AlertBox tone="warning" title={`${peso(s.balance)} change to return`}>
          The liquidation is approved. {can.refund ? 'Count the returned cash and record it with an Official Receipt.' : 'The custodian returns this amount to the Treasurer, who records it with an Official Receipt.'}
        </AlertBox>
      )}
      {a.status === 'submitted' && <AlertBox tone="info" title="Waiting for audit">Submitted {dateTime(a.liquidation_submitted_at)}. The auditor checks each expense against its receipt.</AlertBox>}
      {a.status === 'settled' && <AlertBox tone="success" title="Settled">Every peso of this cash advance is accounted for: expenses with receipts{Number(s.returned) > 0 ? ' plus the change returned' : ''}.</AlertBox>}

      <Card className="px-6 py-5"><Stepper kind="allocation" status={a.status} /></Card>

      {/* Money position */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Approved amount" value={a.amount} hint={a.approved_by ? `Approved by ${a.approved_by.name}` : 'Waiting for approval'} />
        <StatCard label="Released" value={s.released} hint={release ? `${release.details.dv_no} · ${date(release.transaction_date)}` : 'Not released yet'} />
        <StatCard label="Spent (liquidated)" value={s.spent} hint={`${posted.length} expense${posted.length === 1 ? '' : 's'} with receipts`} />
        <StatCard
          label={Number(s.returned) > 0 ? 'Change returned' : 'Balance to return'}
          value={Number(s.returned) > 0 ? s.returned : s.balance}
          tone={Number(s.balance) === 0 && Number(s.released) > 0 ? 'success' : undefined}
          hint={Number(s.returned) > 0 ? `Balance now ${peso(s.balance)}` : 'Released minus expenses'}
        />
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Expense lines */}
        <Card className="gap-0 py-0">
          <CardHeader className="flex flex-row items-center justify-between border-b py-4">
            <div>
              <CardTitle className="text-base">Expenses</CardTitle>
              <p className="text-sm text-muted-foreground">Each purchase with its receipt.</p>
            </div>
            {can.liquidate && !adding && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add expense</Button>}
          </CardHeader>
          <ExpenseTable
            expenses={expenses}
            onEdit={setEditingExpense}
            onVoid={setVoiding}
            emptyText={can.liquidate ? 'Record each purchase with its receipt using the form.' : undefined}
          />
          {release && (
            <div className="border-t px-4 py-3 text-xs text-muted-foreground">
              Released {date(release.transaction_date)} · {release.details.dv_no}
              {release.details.check_no && ` · Check ${release.details.check_no}`} · received by {release.details.received_by_name}
              {a.released_by && ` · by ${a.released_by.name}`}
            </div>
          )}
        </Card>

        {/* Add expense */}
        {can.liquidate && adding ? (
          <Card className="gap-4 self-start px-5 py-5">
            <div>
              <h2 className="font-semibold">Add expense</h2>
              <p className="text-sm text-muted-foreground">Cash left from this advance: <Money value={room} className="font-medium text-foreground" /></p>
            </div>
            <ExpenseForm allocation={a} room={room} onSaved={res.reload} onCancel={posted.length ? () => setAdding(false) : undefined} />
          </Card>
        ) : (
          <Card className="gap-3 self-start px-5 py-5 text-sm">
            <h2 className="font-semibold">Details</h2>
            <dl className="space-y-2">
              <Row label="Project">{a.project?.code} · {a.project?.name}</Row>
              <Row label="Custodian">{a.custodian?.name}</Row>
              <Row label="Due date"><DueDate a={a} /></Row>
              <Row label="Approved">{a.approved_by ? `${a.approved_by.name}, ${dateTime(a.approved_at)}` : '—'}</Row>
              <Row label="Released">{a.released_by ? `${a.released_by.name}, ${dateTime(a.released_at)}` : '—'}</Row>
              <Row label="Liquidation submitted">{a.liquidation_submitted_at ? dateTime(a.liquidation_submitted_at) : '—'}</Row>
              <Row label="Audited">{a.audited_by ? `${a.audited_by.name}, ${dateTime(a.audited_at)}` : '—'}</Row>
              {a.audit_remarks && <Row label="Audit remarks">{a.audit_remarks}</Row>}
            </dl>
          </Card>
        )}
      </div>

      {(a.refunds?.length > 0 || ['audited', 'settled'].includes(a.status)) && (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b py-4"><CardTitle className="text-base">Return of change</CardTitle></CardHeader>
          <RefundTable refunds={a.refunds ?? []} showAllocation={false} />
        </Card>
      )}

      {/* Dialogs */}
      <DecisionDialog decision={decision} onOpenChange={(v) => !v && setDecision(null)} onDone={res.reload} />
      <ReleaseDialog allocation={releasing} onOpenChange={(v) => !v && setReleasing(null)} onDone={res.reload} />
      <AllocationFormDialog
        open={editing && !!projectForEdit.data} onOpenChange={setEditing}
        project={projectForEdit.data?.data} allocation={a} onSaved={res.reload}
      />
      <VoidDialog transaction={voiding} onOpenChange={(v) => !v && setVoiding(null)} onDone={res.reload} />
      <Dialog open={!!editingExpense} onOpenChange={(v) => !v && setEditingExpense(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit expense</DialogTitle>
            <DialogDescription>Saving sends this line back to the auditor as “Pending review”.</DialogDescription>
          </DialogHeader>
          {editingExpense && (
            <ExpenseForm
              allocation={a} expense={editingExpense} room={room}
              onSaved={() => { setEditingExpense(null); res.reload(); }}
              onCancel={() => setEditingExpense(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={submitting}
        onOpenChange={setSubmitting}
        title="Submit liquidation?"
        description={`${posted.length} expense${posted.length === 1 ? '' : 's'} totaling ${peso(s.spent)} out of ${peso(s.released)} released. Balance to return: ${peso(s.balance)}. The auditor will review each receipt; you cannot add expenses while it is with the auditor.`}
        confirmLabel="Submit liquidation"
        onConfirm={async () => { await act(() => api.post(`/allocations/${a.id}/submit`), 'Liquidation submitted'); res.reload(); }}
      />
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

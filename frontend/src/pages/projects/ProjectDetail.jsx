import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Archive, CheckCircle2, Lock, Pencil, Plus, Printer, Send, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ActivityTimeline } from '@/components/activity-timeline';
import { AlertBox } from '@/components/alert-box';
import { AllocationsTable } from '@/components/allocations-table';
import { BudgetSummary } from '@/components/budget-summary';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DecisionDialog } from '@/components/decision-dialog';
import { ExpenseTable, ReceiptGrid } from '@/components/expense-table';
import { AllocationFormDialog } from '@/components/forms/allocation-form-dialog';
import { ProjectFormDialog } from '@/components/forms/project-form-dialog';
import { EmptyState } from '@/components/empty-state';
import { DocumentList, RefundTable } from '@/components/refund-table';
import { StatusBadge } from '@/components/status-badge';
import { Stepper } from '@/components/stepper';
import { LoadError } from '@/components/table-states';
import { VoidDialog } from '@/components/void-dialog';
import { api } from '@/lib/api';
import { date, dateTime, peso } from '@/lib/format';
import { act, useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

/** Project detail. Also used read-only for archived projects (inArchive). */
export default function ProjectDetail({ inArchive = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const project = useApi(`/projects/${id}`);
  const txns = useApi('/transactions', { project_id: id, per_page: 200 });
  const activity = useApi(`/projects/${id}/activity`);
  const p = project.data?.data;

  const [editing, setEditing] = useState(false);
  const [allocating, setAllocating] = useState(false);
  const [decision, setDecision] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [voiding, setVoiding] = useState(null);

  usePage(p ? p.name : 'Project', inArchive ? [{ label: 'Archive', to: '/archive' }] : [{ label: 'Projects', to: '/projects' }]);

  const reloadAll = () => { project.reload(); txns.reload(); activity.reload(); };

  if (project.error) return <LoadError error={project.error} onRetry={project.reload} />;
  if (!p) return <DetailSkeleton />;

  const all = txns.data?.data ?? [];
  const expenses = all.filter((t) => t.type === 'expense');
  const refunds = all.filter((t) => t.type === 'refund');
  const can = p.can;
  const readOnly = inArchive || p.is_read_only;

  const confirms = {
    submit: {
      title: `Submit ${p.code} for approval?`,
      description: `The Punong Barangay will review the budget of ${peso(p.budget)} from ${p.fund?.code}. You cannot edit it while it is waiting.`,
      confirmLabel: 'Submit for approval',
      run: () => act(() => api.post(`/projects/${p.id}/submit`), 'Project submitted for approval'),
    },
    close: {
      title: `Close ${p.code}?`,
      description: 'Every cash advance must be settled. After closing, the project is read-only and its final report is ready to print.',
      confirmLabel: 'Close project',
      run: () => act(() => api.post(`/projects/${p.id}/close`), 'Project closed'),
    },
    archive: {
      title: `Archive ${p.code}?`,
      description: 'The project moves to the Archive with all its receipts and history. It stays searchable by name, code, and year.',
      confirmLabel: 'Archive project',
      run: () => act(() => api.post(`/projects/${p.id}/archive`), 'Project archived'),
    },
  };

  const actions = !inArchive && (
    <>
      {can.update && <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>}
      {can.submit && <Button onClick={() => setConfirm('submit')}><Send /> Submit for approval</Button>}
      {can.decide && (
        <>
          <Button variant="outline" onClick={() => setDecision({ mode: 'reject', url: `/projects/${p.id}/reject`, subject: p.code, toast: 'Project rejected', description: 'The Treasurer can edit and submit it again.' })}>
            <XCircle /> Reject
          </Button>
          <Button onClick={() => setDecision({ mode: 'approve', url: `/projects/${p.id}/approve`, subject: p.code, toast: 'Project approved', description: `Budget ${peso(p.budget)} from ${p.fund?.code}.` })}>
            <CheckCircle2 /> Approve
          </Button>
        </>
      )}
      {can.allocate && <Button variant="outline" onClick={() => setAllocating(true)}><Plus /> New cash advance</Button>}
      {can.close && <Button variant={p.status === 'for_closing' ? 'default' : 'outline'} onClick={() => setConfirm('close')}><Lock /> Close project</Button>}
      {can.archive && <Button onClick={() => setConfirm('archive')}><Archive /> Archive</Button>}
      {['closed', 'archived', 'for_closing', 'ongoing'].includes(p.status) && (
        <Button variant="outline" onClick={() => navigate(`/reports/project/${p.id}`)}><Printer /> Report</Button>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-sm text-muted-foreground">{p.code} · {p.fund?.code} · FY {p.fund?.fiscal_year}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">{p.name}</h1>
            <StatusBadge status={p.status} />
          </div>
          {p.description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{p.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {actions}
          {inArchive && <Button variant="outline" onClick={() => navigate(`/reports/project/${p.id}`)}><Printer /> Report</Button>}
        </div>
      </div>

      {(inArchive || p.status === 'archived') && (
        <AlertBox tone="info" title="Archived · read-only">
          Archived on {date(p.archived_at)}. All receipts and history are kept for transparency; nothing here can be changed.
        </AlertBox>
      )}
      {p.status === 'rejected' && (
        <AlertBox tone="error" title="Rejected by the Punong Barangay">
          {p.decision_remarks}{can.update && ' Edit the project and submit it again.'}
        </AlertBox>
      )}
      {p.status === 'for_closing' && !inArchive && (
        <AlertBox tone="success" title="Every cash advance is settled">
          {can.close ? 'You can now close the project. Closing makes it read-only and finalizes the report.' : 'Waiting for the Punong Barangay or Admin to close the project.'}
        </AlertBox>
      )}

      <Card className="px-6 py-5"><Stepper kind="project" status={p.status} /></Card>

      <BudgetSummary summary={p.summary} />

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row items-center justify-between border-b py-4">
          <div>
            <CardTitle className="text-base">Cash advances</CardTitle>
            <p className="text-sm text-muted-foreground">Who holds the money, how much they have spent, and what is left.</p>
          </div>
          {can.allocate && !inArchive && <Button size="sm" variant="outline" onClick={() => setAllocating(true)}><Plus /> New cash advance</Button>}
        </CardHeader>
        <AllocationsTable
          rows={p.allocations}
          showProject={false}
          empty={(
            <EmptyState
              title="No cash advances yet"
              description={can.allocate ? 'Split the budget into cash advances, each held by one accountable custodian.' : p.status === 'for_approval' ? 'Cash advances can be added after the project is approved.' : 'None have been created.'}
              action={can.allocate && !inArchive && <Button onClick={() => setAllocating(true)}><Plus /> New cash advance</Button>}
            />
          )}
        />
      </Card>

      <Tabs defaultValue="expenses">
        <TabsList>
          <TabsTrigger value="expenses">Expenses ({expenses.filter((e) => e.status === 'posted').length})</TabsTrigger>
          <TabsTrigger value="receipts">Receipts</TabsTrigger>
          <TabsTrigger value="returns">Returns ({refunds.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>
        <Card className="mt-2 gap-0 py-0">
          <TabsContent value="expenses">
            <ExpenseTable expenses={expenses} showAllocation onVoid={readOnly ? undefined : setVoiding} />
          </TabsContent>
          <TabsContent value="receipts" className="p-4"><ReceiptGrid expenses={expenses} /></TabsContent>
          <TabsContent value="returns"><RefundTable refunds={refunds} /></TabsContent>
          <TabsContent value="activity" className="p-6">
            {activity.loading && !activity.data ? <Skeleton className="h-40 w-full" /> : <ActivityTimeline logs={activity.data?.data} />}
          </TabsContent>
          <TabsContent value="documents" className="p-4"><DocumentList transactions={all} project={p} /></TabsContent>
        </Card>
      </Tabs>

      <p className="text-xs text-muted-foreground">
        Created by {p.created_by?.name} on {dateTime(p.created_at)}
        {p.submitted_at && ` · Submitted ${dateTime(p.submitted_at)}`}
        {p.approved_by && ` · Approved by ${p.approved_by.name} ${dateTime(p.approved_at)}`}
        {p.closed_at && ` · Closed ${dateTime(p.closed_at)}`}
      </p>

      {/* Dialogs */}
      <ProjectFormDialog open={editing} onOpenChange={setEditing} project={p} onSaved={reloadAll} />
      <AllocationFormDialog open={allocating} onOpenChange={setAllocating} project={p} onSaved={(a) => navigate(`/cash-advances/${a.id}`)} />
      <DecisionDialog decision={decision} onOpenChange={(v) => !v && setDecision(null)} onDone={reloadAll} />
      <VoidDialog transaction={voiding} onOpenChange={(v) => !v && setVoiding(null)} onDone={reloadAll} />
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirms[confirm]?.title}
        description={confirms[confirm]?.description}
        confirmLabel={confirms[confirm]?.confirmLabel}
        onConfirm={async () => { await confirms[confirm].run(); reloadAll(); }}
      />
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-8 w-96" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

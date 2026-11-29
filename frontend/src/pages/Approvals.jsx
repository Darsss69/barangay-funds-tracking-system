import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2, ClipboardCheck, Coins, FolderKanban, HandCoins, Inbox, Lock, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AllocationsTable } from '@/components/allocations-table';
import { DecisionDialog } from '@/components/decision-dialog';
import { EmptyState } from '@/components/empty-state';
import { ReleaseDialog } from '@/components/forms/release-dialog';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { LoadError } from '@/components/table-states';
import { WaitingBanner } from '@/components/waiting-banner';
import { date, peso } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const TABS = {
  projects: { label: 'Projects', icon: FolderKanban, empty: 'No projects are waiting for your approval.' },
  allocations: { label: 'Cash advances', icon: HandCoins, empty: 'No cash advances are waiting for your approval.' },
  liquidations: { label: 'Liquidations', icon: ClipboardCheck, empty: 'No liquidations are waiting for audit.' },
  releases: { label: 'To release', icon: HandCoins, empty: 'No approved cash advances are waiting to be released.' },
  refunds: { label: 'Change to receive', icon: Coins, empty: 'No audited liquidations have change to return.' },
  closing: { label: 'Ready to close', icon: Lock, empty: 'No projects are ready to close.' },
  drafts: { label: 'Drafts & rejected', icon: FolderKanban, empty: 'You have no draft or rejected projects.' },
};

export default function Approvals() {
  usePage('Approvals');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload } = useApi('/approvals');
  const [decision, setDecision] = useState(null);
  const [releasing, setReleasing] = useState(null);

  const tabs = Object.keys(TABS).filter((k) => data && k in data);
  const tab = tabs.includes(params.get('tab')) ? params.get('tab') : tabs.find((k) => data?.counts?.[k] > 0) ?? tabs[0];

  const allocationActions = (kind) => (a) => {
    if (kind === 'allocations') {
      return (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setDecision({ mode: 'reject', url: `/allocations/${a.id}/reject`, subject: a.code, toast: 'Cash advance rejected', description: `${peso(a.amount)} to ${a.custodian?.name}.` })}>Reject</Button>
          <Button size="sm" onClick={() => setDecision({ mode: 'approve', url: `/allocations/${a.id}/approve`, subject: a.code, toast: 'Cash advance approved', description: `${peso(a.amount)} to ${a.custodian?.name} for ${a.purpose}.` })}>Approve</Button>
        </div>
      );
    }
    if (kind === 'releases') return <Button size="sm" onClick={() => setReleasing(a)}>Release cash</Button>;
    if (kind === 'liquidations') return <Button size="sm" onClick={() => navigate(`/cash-advances/${a.id}/audit`)}>Review</Button>;
    if (kind === 'refunds') return <Button size="sm" onClick={() => navigate(`/cash-advances/${a.id}/return`)}>Record return</Button>;
    return null;
  };

  return (
    <>
      <PageHeader title="Approvals" description="Everything waiting for you to act on, in one place." />
      <LoadError error={error} onRetry={reload} />
      {data && <WaitingBanner messages={data.messages} className="mb-6" />}

      {loading && !data ? (
        <Skeleton className="h-64 w-full" />
      ) : data && (
        <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
          <TabsList>
            {tabs.map((k) => (
              <TabsTrigger key={k} value={k} className="gap-2">
                {TABS[k].label}
                {data.counts[k] > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{data.counts[k]}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((k) => (
            <TabsContent key={k} value={k}>
              <Card className="mt-2 gap-0 py-0">
                {['projects', 'closing', 'drafts'].includes(k) ? (
                  <ProjectQueue
                    rows={data[k]}
                    kind={k}
                    empty={TABS[k].empty}
                    onDecide={setDecision}
                  />
                ) : (
                  <AllocationsTable
                    rows={data[k]}
                    actions={allocationActions(k)}
                    empty={<EmptyState icon={Inbox} title="All caught up" description={TABS[k].empty} />}
                  />
                )}
              </Card>
            </TabsContent>
          ))}
          {!tabs.length && (
            <Card><EmptyState icon={Inbox} title="Nothing needs your approval" description="Your role does not approve items here." /></Card>
          )}
        </Tabs>
      )}

      <DecisionDialog decision={decision} onOpenChange={(v) => !v && setDecision(null)} onDone={reload} />
      <ReleaseDialog allocation={releasing} onOpenChange={(v) => !v && setReleasing(null)} onDone={reload} />
    </>
  );
}

function ProjectQueue({ rows, kind, empty, onDecide }) {
  if (!rows?.length) return <EmptyState icon={Inbox} title="All caught up" description={empty} />;
  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableHead>Project</TableHead>
          <TableHead>Fund</TableHead>
          <TableHead className="text-right">Budget</TableHead>
          <TableHead>{kind === 'projects' ? 'Submitted' : 'Status'}</TableHead>
          <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((p) => (
          <TableRow key={p.id} className="h-16">
            <TableCell>
              <Link to={`/projects/${p.id}`} className="font-medium hover:text-primary hover:underline">{p.name}</Link>
              <p className="font-mono text-xs text-muted-foreground">{p.code} · by {p.created_by?.name}</p>
              {p.description && <p className="max-w-md truncate text-xs text-muted-foreground">{p.description}</p>}
            </TableCell>
            <TableCell>{p.fund?.code}</TableCell>
            <TableCell className="text-right"><Money value={p.budget} strong /></TableCell>
            <TableCell>{kind === 'projects' ? date(p.submitted_at) : <StatusBadge status={p.status} />}</TableCell>
            <TableCell className="text-right">
              {kind === 'projects' ? (
                <div className="flex justify-end gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => onDecide({ mode: 'reject', url: `/projects/${p.id}/reject`, subject: p.code, toast: 'Project rejected', description: 'The Treasurer can edit and submit it again.' })}>
                    <XCircle /> Reject
                  </Button>
                  <Button size="sm" onClick={() => onDecide({ mode: 'approve', url: `/projects/${p.id}/approve`, subject: p.code, toast: 'Project approved', description: `Budget ${peso(p.budget)} from ${p.fund?.code}.` })}>
                    <CheckCircle2 /> Approve
                  </Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" asChild><Link to={`/projects/${p.id}`}>Open</Link></Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

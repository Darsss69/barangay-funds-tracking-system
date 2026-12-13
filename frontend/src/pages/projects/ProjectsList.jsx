import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FolderKanban, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { ProjectFormDialog } from '@/components/forms/project-form-dialog';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { PaginationBar } from '@/components/pagination-bar';
import { StatusBadge } from '@/components/status-badge';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { UsageBar } from '@/components/usage-bar';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const ALL = 'all';

export default function ProjectsList() {
  usePage('Projects');
  const { year, meta, hasRole } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [creating, setCreating] = useState(false);
  const status = params.get('status') ?? ALL;
  const fund = params.get('fund_id') ?? ALL;
  const page = Number(params.get('page') ?? 1);

  const { data, loading, error, reload } = useApi('/projects', {
    year,
    status: status === ALL ? undefined : status,
    fund_id: fund === ALL ? undefined : fund,
    q: params.get('q') || undefined,
    page,
    per_page: 20,
  });
  const rows = data?.data;
  const canCreate = hasRole('admin', 'treasurer');

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === ALL) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Projects"
        description={`Barangay projects for FY ${year}, their budgets, and how much has been spent.`}
        actions={canCreate && <Button onClick={() => setCreating(true)}><Plus /> New project</Button>}
      />
      <LoadError error={error} onRetry={reload} />

      <Card className="gap-0 py-0">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <form
            className="relative min-w-56 flex-1"
            onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()); }}
          >
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setParam('q', q.trim())} placeholder="Search name or code" className="pl-8" aria-label="Search projects" />
          </form>
          <Select value={status} onValueChange={(v) => setParam('status', v)}>
            <SelectTrigger className="w-44" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {Object.entries(meta?.project_statuses ?? {}).filter(([k]) => k !== 'archived').map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={fund} onValueChange={(v) => setParam('fund_id', v)}>
            <SelectTrigger className="w-44" aria-label="Fund"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All funds</SelectItem>
              {(meta?.funds ?? []).filter((x) => x.fiscal_year === year).map((x) => (
                <SelectItem key={x.id} value={String(x.id)}>{x.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-28">Code</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Fund</TableHead>
              <TableHead className="text-right">Budget</TableHead>
              <TableHead className="text-right">Released</TableHead>
              <TableHead className="w-[20%]">Spent / budget</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? (
              <TableSkeleton cols={7} />
            ) : !rows?.length ? (
              <TableMessage cols={7}>
                <EmptyState
                  icon={FolderKanban}
                  title={params.toString() ? 'No project matches these filters' : `No projects for FY ${year} yet`}
                  description={canCreate
                    ? 'Create a project, then submit it to the Punong Barangay for approval.'
                    : 'Projects appear here once the Treasurer creates them.'}
                  action={canCreate && !params.toString() && <Button onClick={() => setCreating(true)}><Plus /> New project</Button>}
                />
              </TableMessage>
            ) : (
              rows.map((p) => (
                <TableRow key={p.id} className="h-14 cursor-pointer" onClick={() => navigate(`/projects/${p.id}`)}>
                  <TableCell className="font-mono text-xs">{p.code}</TableCell>
                  <TableCell>
                    <p className="font-medium">{p.name}</p>
                    {p.target_end_date && <p className="text-xs text-muted-foreground">Target end {p.target_end_date}</p>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.fund?.code}</TableCell>
                  <TableCell className="text-right"><Money value={p.budget} /></TableCell>
                  <TableCell className="text-right"><Money value={p.summary.released} className="text-muted-foreground" /></TableCell>
                  <TableCell><UsageBar used={p.summary.spent} limit={p.budget} /></TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <PaginationBar meta={data?.meta} page={page} onPage={(p) => setParam('page', String(p))} />
      </Card>

      <ProjectFormDialog open={creating} onOpenChange={setCreating} onSaved={(p) => navigate(`/projects/${p.id}`)} />
    </>
  );
}

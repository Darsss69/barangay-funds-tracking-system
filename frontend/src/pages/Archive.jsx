import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive as ArchiveIcon, Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { PaginationBar } from '@/components/pagination-bar';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { useAuth } from '@/lib/auth';
import { date } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const ALL = 'all';

/** Closed and archived projects: read-only, searchable by name, code, and year. */
export default function Archive() {
  usePage('Archive');
  const { meta } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const year = params.get('year') ?? ALL;
  const page = Number(params.get('page') ?? 1);

  const { data, loading, error, reload } = useApi('/projects', {
    archived: 1,
    q: params.get('q') || undefined,
    year: year === ALL ? undefined : year,
    page,
    per_page: 20,
  });
  const rows = data?.data;

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === ALL) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Archive"
        description="Finished projects, kept with every receipt and the full history. Archived projects can be viewed and printed but not changed."
      />
      <LoadError error={error} onRetry={reload} />
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap gap-2 border-b p-3">
          <form className="relative min-w-64 flex-1" onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()); }}>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setParam('q', q.trim())} placeholder="Search by project name or code (e.g. PRJ-2025-001)" className="pl-8" aria-label="Search archive" />
          </form>
          <Select value={year} onValueChange={(v) => setParam('year', v)}>
            <SelectTrigger className="w-36" aria-label="Fiscal year"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All years</SelectItem>
              {(meta?.fiscal_years ?? []).map((y) => <SelectItem key={y} value={String(y)}>FY {y}</SelectItem>)}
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
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="text-right">Returned</TableHead>
              <TableHead>Closed</TableHead>
              <TableHead>Archived</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? <TableSkeleton cols={8} /> : !rows?.length ? (
              <TableMessage cols={8}>
                <EmptyState
                  icon={ArchiveIcon}
                  title={params.toString() ? 'Nothing in the archive matches' : 'The archive is empty'}
                  description="A project is archived after it is closed, when every cash advance is settled. Try another name, code, or year."
                />
              </TableMessage>
            ) : rows.map((p) => (
              <TableRow key={p.id} className="h-14 cursor-pointer" onClick={() => navigate(`/archive/${p.id}`)}>
                <TableCell className="font-mono text-xs">{p.code}</TableCell>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-muted-foreground">{p.fund?.code}</TableCell>
                <TableCell className="text-right"><Money value={p.budget} /></TableCell>
                <TableCell className="text-right"><Money value={p.summary.spent} /></TableCell>
                <TableCell className="text-right"><Money value={p.summary.returned} className="text-muted-foreground" /></TableCell>
                <TableCell>{date(p.closed_at)}</TableCell>
                <TableCell>{date(p.archived_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <PaginationBar meta={data?.meta} page={page} onPage={(p) => setParam('page', String(p))} />
      </Card>
    </>
  );
}

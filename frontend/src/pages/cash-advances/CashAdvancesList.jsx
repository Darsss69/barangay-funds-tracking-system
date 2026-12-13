import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AllocationsTable } from '@/components/allocations-table';
import { PageHeader } from '@/components/page-header';
import { PaginationBar } from '@/components/pagination-bar';
import { StatCard } from '@/components/stat-card';
import { LoadError } from '@/components/table-states';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const ALL = 'all';

/**
 * Cash advances (allocations). Also used for the Liquidations page with a fixed set of statuses.
 */
export default function CashAdvancesList({ liquidations = false }) {
  const title = liquidations ? 'Liquidations' : 'Cash Advances';
  usePage(title);
  const { year, meta, user, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const isCustodian = hasRole('custodian');

  const liquidationStatuses = 'released,liquidating,submitted,returned_for_correction,audited';
  const status = params.get('status') ?? ALL;
  const custodian = params.get('custodian_id') ?? ALL;
  const page = Number(params.get('page') ?? 1);

  const { data, loading, error, reload } = useApi('/allocations', {
    year,
    status: status !== ALL ? status : liquidations ? liquidationStatuses : undefined,
    custodian_id: custodian === ALL ? undefined : custodian,
    q: params.get('q') || undefined,
    page,
    per_page: 20,
  });
  const rows = data?.data;
  // Computed by the server over every matching cash advance, not only this page.
  const totals = data?.totals;

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === ALL) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const statusOptions = Object.entries(meta?.allocation_statuses ?? {})
    .filter(([k]) => !liquidations || liquidationStatuses.split(',').includes(k));

  return (
    <>
      <PageHeader
        title={title}
        description={liquidations
          ? 'Cash advances being liquidated: expenses with receipts, waiting for audit, or waiting for change to be returned.'
          : isCustodian
            ? `Cash advances you are accountable for in FY ${year}.`
            : `Money assigned to accountable custodians in FY ${year}. Open one to see its expenses and receipts.`}
      />
      <LoadError error={error} onRetry={reload} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Released" value={Number(totals?.released ?? 0)} loading={!totals} hint="Cash handed to custodians" />
        <StatCard label="Liquidated" value={Number(totals?.spent ?? 0)} loading={!totals} hint="Expenses with receipts" />
        <StatCard label="Still with custodians" value={Number(totals?.balance ?? 0)} loading={!totals} hint="Released minus expenses and returns" />
        <StatCard label="Overdue" value={totals?.overdue ?? 0} money={false} loading={!totals} tone={totals?.overdue ? 'danger' : undefined} hint="Past the liquidation due date" />
      </div>

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <form className="relative min-w-56 flex-1" onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()); }}>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setParam('q', q.trim())} placeholder="Search code, purpose, custodian, or project" className="pl-8" aria-label="Search cash advances" />
          </form>
          <Select value={status} onValueChange={(v) => setParam('status', v)}>
            <SelectTrigger className="w-52" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {statusOptions.map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          {!isCustodian && (
            <Select value={custodian} onValueChange={(v) => setParam('custodian_id', v)}>
              <SelectTrigger className="w-48" aria-label="Custodian"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All custodians</SelectItem>
                {(meta?.custodians ?? []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <AllocationsTable rows={rows} loading={loading} />
        <PaginationBar meta={data?.meta} page={page} onPage={(p) => setParam('page', String(p))} />
      </Card>
      {isCustodian && <p className="mt-3 text-xs text-muted-foreground">Signed in as {user.name}. You only see your own cash advances.</p>}
    </>
  );
}

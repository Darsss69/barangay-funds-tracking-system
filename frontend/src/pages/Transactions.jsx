import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Ban, ChevronLeft, ChevronRight, MoreHorizontal, Plus, Search, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/empty-state';
import { CollectionDialog } from '@/components/forms/collection-dialog';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { VoidDialog } from '@/components/void-dialog';
import { useAuth } from '@/lib/auth';
import { date } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { describeTransaction, TYPE_LABELS } from '@/lib/transactions';
import { cn } from '@/lib/utils';

const ALL = 'all';
const TYPE_TONE = { release: 'info', expense: 'neutral', refund: 'success', collection: 'success' };

/** Ledger of every transaction. With collectionsOnly it becomes the Collections page. */
export default function Transactions({ collectionsOnly = false }) {
  const title = collectionsOnly ? 'Collections' : 'Transactions';
  usePage(title);
  const { year, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [voiding, setVoiding] = useState(null);
  const [recording, setRecording] = useState(false);

  const type = collectionsOnly ? 'collection' : params.get('type') ?? ALL;
  const status = params.get('status') ?? ALL;
  const page = Number(params.get('page') ?? 1);

  const { data, loading, error, reload } = useApi('/transactions', {
    year,
    type: type === ALL ? undefined : type,
    status: status === ALL ? undefined : status,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    q: params.get('q') || undefined,
    page,
    per_page: 25,
  });
  const rows = data?.data;
  const totals = data?.totals ?? {};
  const meta = data?.meta;

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === ALL) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const canRecord = collectionsOnly && hasRole('admin', 'treasurer');
  const cols = collectionsOnly ? 7 : 8;

  return (
    <>
      <PageHeader
        title={title}
        description={collectionsOnly
          ? `Income received in FY ${year}, such as clearance and business fees, each with an Official Receipt.`
          : `Every movement of money in FY ${year}. Voided records stay visible (greyed out) but are not counted.`}
        actions={canRecord && <Button onClick={() => setRecording(true)}><Plus /> Record collection</Button>}
      />
      <LoadError error={error} onRetry={reload} />

      {collectionsOnly ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Collected (filtered)" value={totals.collection?.total ?? 0} loading={!data} hint={`${totals.collection?.count ?? 0} official receipts`} />
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {['release', 'expense', 'refund', 'collection'].map((t) => (
            <StatCard key={t} label={`${TYPE_LABELS[t]}s`.replace('Return of changes', 'Returns of change')} value={totals[t]?.total ?? 0} loading={!data} hint={`${totals[t]?.count ?? 0} posted`} />
          ))}
        </div>
      )}

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          {!collectionsOnly && (
            <Tabs value={type} onValueChange={(v) => setParam('type', v)}>
              <TabsList>
                <TabsTrigger value={ALL}>All</TabsTrigger>
                <TabsTrigger value="release">Releases</TabsTrigger>
                <TabsTrigger value="expense">Expenses</TabsTrigger>
                <TabsTrigger value="refund">Returns</TabsTrigger>
                {!hasRole('custodian') && <TabsTrigger value="collection">Collections</TabsTrigger>}
              </TabsList>
            </Tabs>
          )}
          <form className="relative min-w-48 flex-1" onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()); }}>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setParam('q', q.trim())} placeholder={collectionsOnly ? 'Search OR no., payor, or nature' : 'Search reference, item, supplier, payor'} className="pl-8" aria-label="Search" />
          </form>
          <Input type="date" value={params.get('from') ?? ''} onChange={(e) => setParam('from', e.target.value)} className="w-40" aria-label="From date" />
          <span className="text-sm text-muted-foreground">to</span>
          <Input type="date" value={params.get('to') ?? ''} onChange={(e) => setParam('to', e.target.value)} className="w-40" aria-label="To date" />
          <Select value={status} onValueChange={(v) => setParam('status', v)}>
            <SelectTrigger className="w-32" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Any status</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
              <SelectItem value="void">Void</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Date</TableHead>
              {!collectionsOnly && <TableHead>Type</TableHead>}
              <TableHead>Reference</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>{collectionsOnly ? 'Fund' : 'Project / cash advance'}</TableHead>
              <TableHead>Recorded by</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? (
              <TableSkeleton cols={cols} rows={8} />
            ) : !rows?.length ? (
              <TableMessage cols={cols}>
                <EmptyState
                  icon={collectionsOnly ? Wallet : ArrowLeftRight}
                  title={collectionsOnly ? 'No collections recorded' : 'No transactions match'}
                  description={collectionsOnly
                    ? (canRecord ? 'Record income such as clearance fees with its Official Receipt number.' : 'Collections recorded by the Treasurer appear here.')
                    : 'Try a different type, date range, or search. Transactions are created by releases, expenses, returns, and collections.'}
                  action={canRecord && <Button onClick={() => setRecording(true)}><Plus /> Record collection</Button>}
                />
              </TableMessage>
            ) : (
              rows.map((t) => {
                const isVoid = t.status === 'void';
                return (
                  <TableRow key={t.id} className={cn('h-12', isVoid && 'bg-muted/30 text-muted-foreground')}>
                    <TableCell className="whitespace-nowrap">{date(t.transaction_date)}</TableCell>
                    {!collectionsOnly && <TableCell><StatusBadge tone={TYPE_TONE[t.type]} label={TYPE_LABELS[t.type]} /></TableCell>}
                    <TableCell className="font-mono text-xs">{t.reference_no}</TableCell>
                    <TableCell className="max-w-80">
                      <p className={cn('truncate', isVoid && 'line-through')} title={describeTransaction(t)}>{describeTransaction(t)}</p>
                      {isVoid && <p className="truncate text-xs text-danger">Void: {t.void_reason}</p>}
                    </TableCell>
                    <TableCell>
                      {collectionsOnly ? t.fund?.code : t.project ? (
                        <div className="leading-tight">
                          <Link to={`/projects/${t.project.id}`} className="font-mono text-xs text-primary hover:underline">{t.project.code}</Link>
                          {t.allocation && <Link to={`/cash-advances/${t.allocation.id}`} className="block font-mono text-xs text-muted-foreground hover:underline">{t.allocation.code}</Link>}
                        </div>
                      ) : <span className="text-muted-foreground">{t.fund?.code}</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.recorded_by?.name}</TableCell>
                    <TableCell className={cn('text-right', isVoid && 'line-through')}><Money value={t.amount} /></TableCell>
                    <TableCell>
                      {isVoid ? <StatusBadge status="void" /> : t.can?.void && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label="Actions"><MoreHorizontal /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem variant="destructive" onSelect={() => setVoiding(t)}><Ban /> Void…</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-2.5 text-sm text-muted-foreground">
            <span>Showing {meta.from}–{meta.to} of {meta.total}</span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}><ChevronLeft /> Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= meta.last_page} onClick={() => setParam('page', String(page + 1))}>Next <ChevronRight /></Button>
            </div>
          </div>
        )}
      </Card>

      <VoidDialog transaction={voiding} onOpenChange={(v) => !v && setVoiding(null)} onDone={reload} />
      {collectionsOnly && <CollectionDialog open={recording} onOpenChange={setRecording} onSaved={reload} />}
    </>
  );
}

import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { describeLog, logTone } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { dateTime } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const ALL = 'all';
const SUBJECTS = { project: 'Projects', allocation: 'Cash advances', transaction: 'Transactions', fund: 'Funds', user: 'Users' };
const LINKS = { project: (id) => `/projects/${id}`, allocation: (id) => `/cash-advances/${id}` };

/** Short "field: old → new" list of what changed. */
function changes(log) {
  const n = log.new_values ?? {};
  const o = log.old_values ?? {};
  return Object.keys(n)
    .filter((k) => k !== 'type' && !k.endsWith('_by') && !k.endsWith('_id'))
    .slice(0, 4)
    .map((k) => {
      const fmt = (v) => (v === null || v === undefined ? '—' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
      return `${k.replace(/_/g, ' ')}: ${k in o ? `${fmt(o[k])} → ` : ''}${fmt(n[k])}`;
    });
}

/** Append-only history of every action, by whom and when. */
export default function AuditLog() {
  usePage('Audit Log');
  const { meta } = useAuth();
  const [params, setParams] = useSearchParams();
  const action = params.get('action') ?? ALL;
  const subject = params.get('subject_type') ?? ALL;
  const page = Number(params.get('page') ?? 1);

  const { data, loading, error, reload } = useApi('/audit-logs', {
    action: action === ALL ? undefined : action,
    subject_type: subject === ALL ? undefined : subject,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    page,
    per_page: 30,
  });
  const rows = data?.data;
  const m = data?.meta;

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === ALL) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Audit Log"
        description="Every sign-in, creation, change, approval, release, return, and void is recorded here. Entries cannot be edited or deleted, not even by the Admin."
      />
      <LoadError error={error} onRetry={reload} />
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <Select value={action} onValueChange={(v) => setParam('action', v)}>
            <SelectTrigger className="w-52" aria-label="Action"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All actions</SelectItem>
              {(data?.actions ?? []).map((a) => <SelectItem key={a} value={a}>{a.replace(/_/g, ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={subject} onValueChange={(v) => setParam('subject_type', v)}>
            <SelectTrigger className="w-44" aria-label="Record type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All records</SelectItem>
              {Object.entries(SUBJECTS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" value={params.get('from') ?? ''} onChange={(e) => setParam('from', e.target.value)} className="w-40" aria-label="From date" />
          <span className="text-sm text-muted-foreground">to</span>
          <Input type="date" value={params.get('to') ?? ''} onChange={(e) => setParam('to', e.target.value)} className="w-40" aria-label="To date" />
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-44">When</TableHead>
              <TableHead>Who</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>What happened</TableHead>
              <TableHead>Changes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? <TableSkeleton cols={5} rows={10} /> : !rows?.length ? (
              <TableMessage cols={5}><EmptyState icon={History} title="No entries match" description="Try a different action, record type, or date range." /></TableMessage>
            ) : rows.map((log) => (
              <TableRow key={log.id} className="h-12 align-top">
                <TableCell className="whitespace-nowrap text-sm">
                  {dateTime(log.created_at)}
                  <p className="font-mono text-[11px] text-muted-foreground" title="IP address">{log.ip_address}</p>
                </TableCell>
                <TableCell>
                  <p className="font-medium">{log.user?.name ?? 'System'}</p>
                  <p className="text-xs text-muted-foreground">{meta?.roles?.[log.user?.role] ?? ''}</p>
                </TableCell>
                <TableCell><StatusBadge tone={logTone(log.action)} label={log.action.replace(/_/g, ' ')} /></TableCell>
                <TableCell className="min-w-64 whitespace-normal">
                  <p className="text-sm">{describeLog(log)}</p>
                  {log.subject_label && LINKS[log.subject_type] && (
                    <Link to={LINKS[log.subject_type](log.subject_id)} className="font-mono text-xs text-primary hover:underline">{log.subject_label}</Link>
                  )}
                </TableCell>
                <TableCell className="min-w-48 max-w-72 whitespace-normal">
                  <ul className="space-y-0.5 text-xs text-muted-foreground">
                    {changes(log).map((c) => <li key={c} className="truncate" title={c}>{c}</li>)}
                  </ul>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {m && m.last_page > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-2.5 text-sm text-muted-foreground">
            <span>Showing {m.from}–{m.to} of {m.total}</span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}><ChevronLeft /> Newer</Button>
              <Button variant="outline" size="sm" disabled={page >= m.last_page} onClick={() => setParam('page', String(page + 1))}>Older <ChevronRight /></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

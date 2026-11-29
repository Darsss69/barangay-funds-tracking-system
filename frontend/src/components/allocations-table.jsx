import { useNavigate } from 'react-router-dom';
import { ChevronRight, HandCoins } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import { StatusBadge } from '@/components/status-badge';
import { TableMessage, TableSkeleton } from '@/components/table-states';
import { UsageBar } from '@/components/usage-bar';
import { date, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Due-date cell: red when overdue, amber when due within a week. */
export function DueDate({ a }) {
  const open = ['released', 'liquidating', 'returned_for_correction'].includes(a.status);
  if (!open) return <span className="text-muted-foreground">{date(a.due_date)}</span>;
  const d = a.days_to_due;
  return (
    <div className="leading-tight">
      <span className={cn(a.is_overdue && 'font-medium text-danger')}>{date(a.due_date)}</span>
      <p className={cn('text-xs', a.is_overdue ? 'text-danger' : d <= 7 ? 'text-warning' : 'text-muted-foreground')}>
        {a.is_overdue ? `Overdue ${-d} day${d === -1 ? '' : 's'}` : d === 0 ? 'Due today' : `In ${d} day${d === 1 ? '' : 's'}`}
      </p>
    </div>
  );
}

/**
 * Custodians and their cash advances with "used / limit" bars.
 *   used  = expenses recorded (liquidated)
 *   limit = cash released (or the approved amount before release)
 */
export function AllocationsTable({ rows, loading, showProject = true, empty, actions }) {
  const navigate = useNavigate();
  const cols = 6 + (actions ? 1 : 0);

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableHead className="w-[22%]">Custodian</TableHead>
          <TableHead>{showProject ? 'Cash advance · project' : 'Cash advance'}</TableHead>
          <TableHead className="w-[22%]">Used / limit</TableHead>
          <TableHead className="text-right">Balance</TableHead>
          <TableHead>Due</TableHead>
          <TableHead>Status</TableHead>
          {actions && <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading && !rows ? (
          <TableSkeleton cols={cols} />
        ) : !rows?.length ? (
          <TableMessage cols={cols}>
            {empty ?? <EmptyState icon={HandCoins} title="No cash advances" description="Cash advances are created from an approved project." />}
          </TableMessage>
        ) : (
          rows.map((a) => {
            const released = Number(a.summary.released) > 0;
            return (
              <TableRow
                key={a.id}
                className={cn('h-14 cursor-pointer', a.status === 'cancelled' && 'opacity-60')}
                onClick={() => navigate(`/cash-advances/${a.id}`)}
              >
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-8">
                      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials(a.custodian?.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate font-medium">{a.custodian?.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.custodian?.position_title}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <p className="font-mono text-xs text-muted-foreground">
                    {a.code}
                    {showProject && a.project && <span title={a.project.name}> · {a.project.code}</span>}
                  </p>
                  <p className="max-w-64 truncate" title={a.purpose}>{a.purpose}</p>
                </TableCell>
                <TableCell>
                  {released ? (
                    <UsageBar used={a.summary.spent} limit={a.summary.released} tone={a.status === 'settled' ? 'bg-success' : undefined} />
                  ) : (
                    <div className="text-xs">
                      <Money value={a.amount} className="font-medium" />
                      <p className="text-muted-foreground">{a.status === 'cancelled' ? 'Not released' : 'Not released yet'}</p>
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {released ? <Money value={a.summary.balance} className={cn(Number(a.summary.balance) === 0 && 'text-muted-foreground')} /> : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell><DueDate a={a} /></TableCell>
                <TableCell><StatusBadge status={a.is_overdue ? 'overdue' : a.status} label={a.is_overdue ? `Overdue · ${a.status_label}` : undefined} /></TableCell>
                {actions && <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>{actions(a)}</TableCell>}
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}

export function RowChevron() {
  return <ChevronRight className="size-4 text-muted-foreground" />;
}

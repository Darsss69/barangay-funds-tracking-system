import { Link } from 'react-router-dom';
import { Coins, FileText } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import { StatusBadge } from '@/components/status-badge';
import { date } from '@/lib/format';
import { describeDenominations, TYPE_LABELS } from '@/lib/transactions';
import { cn } from '@/lib/utils';

/** Returns of change with their bill-and-coin breakdown. */
export function RefundTable({ refunds, showAllocation = true }) {
  if (!refunds.length) {
    return <EmptyState icon={Coins} title="No change returned yet" description="When a custodian returns unspent cash, the Treasurer records it here with the bills and coins counted." />;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableHead>Date</TableHead>
          <TableHead>OR no.</TableHead>
          {showAllocation && <TableHead>Cash advance</TableHead>}
          <TableHead>Bills and coins counted</TableHead>
          <TableHead>Received by</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {refunds.map((t) => (
          <TableRow key={t.id} className={cn('h-12', t.status === 'void' && 'text-muted-foreground')}>
            <TableCell>{date(t.transaction_date)}</TableCell>
            <TableCell className="font-mono text-xs">{t.details?.or_no}</TableCell>
            {showAllocation && (
              <TableCell>
                <Link to={`/cash-advances/${t.allocation?.id}`} className="font-mono text-xs text-primary hover:underline">{t.allocation?.code}</Link>
                {t.allocation?.custodian && <p className="text-xs text-muted-foreground">{t.allocation.custodian}</p>}
              </TableCell>
            )}
            <TableCell className="text-sm">
              {describeDenominations(t.details?.denominations)}
              {t.status === 'void' && <StatusBadge status="void" className="ml-2" />}
            </TableCell>
            <TableCell>{t.details?.received_by?.name}</TableCell>
            <TableCell className={cn('text-right', t.status === 'void' && 'line-through')}><Money value={t.amount} strong /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Every document number tied to the project: DVs, receipts, ORs. */
export function DocumentList({ transactions, project }) {
  const docs = transactions.map((t) => ({
    id: t.id,
    kind: { release: 'Disbursement Voucher', expense: 'Receipt / invoice', refund: 'Official Receipt (return)', collection: 'Official Receipt' }[t.type],
    number: t.type === 'release' ? t.details?.dv_no : t.type === 'expense' ? t.details?.receipt_no : t.details?.or_no,
    extra: t.type === 'release' && t.details?.check_no ? `Check ${t.details.check_no}` : t.type === 'expense' ? t.details?.supplier : null,
    t,
  }));
  return (
    <div className="space-y-4">
      {(project.decision_remarks || project.approved_by) && (
        <div className="rounded-md border bg-muted/30 p-4 text-sm">
          <p className="font-medium">Approval</p>
          <p className="text-muted-foreground">
            {project.approved_by ? `Approved by ${project.approved_by.name} on ${date(project.approved_at)}.` : 'Not yet approved.'}
            {project.decision_remarks && ` Remarks: “${project.decision_remarks}”`}
          </p>
        </div>
      )}
      {!docs.length ? (
        <EmptyState icon={FileText} title="No documents yet" description="Disbursement vouchers, receipts, and official receipts are listed here as they are recorded." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Document</TableHead>
              <TableHead>Number</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Cash advance</TableHead>
              <TableHead>Details</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.map((d) => (
              <TableRow key={d.id} className={cn('h-11', d.t.status === 'void' && 'text-muted-foreground line-through')}>
                <TableCell>{d.kind}</TableCell>
                <TableCell className="font-mono text-xs">{d.number}</TableCell>
                <TableCell>{date(d.t.transaction_date)}</TableCell>
                <TableCell className="font-mono text-xs">{d.t.allocation?.code}</TableCell>
                <TableCell className="text-muted-foreground">{d.extra ?? TYPE_LABELS[d.t.type]}</TableCell>
                <TableCell className="text-right"><Money value={d.t.amount} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

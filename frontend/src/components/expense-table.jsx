import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal, Pencil, ReceiptText, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import { ReceiptDialog, ReceiptThumb } from '@/components/receipt';
import { StatusBadge } from '@/components/status-badge';
import { date, num, peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Expense lines with receipt thumbnails. Voided lines stay visible, greyed out and struck through,
 * and are left out of the total.
 */
export function ExpenseTable({ expenses, showAllocation = false, onEdit, onVoid, emptyText }) {
  const [viewing, setViewing] = useState(null);
  const total = expenses.filter((e) => e.status === 'posted').reduce((s, e) => s + Math.round(Number(e.amount) * 100), 0);
  const hasActions = expenses.some((e) => e.can?.edit || e.can?.void);

  if (!expenses.length) {
    return <EmptyState icon={ReceiptText} title="No expenses yet" description={emptyText ?? 'Expenses appear here once the custodian records purchases with their receipts.'} />;
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-16">Receipt</TableHead>
            <TableHead>Date</TableHead>
            {showAllocation && <TableHead>Cash advance</TableHead>}
            <TableHead>Item</TableHead>
            <TableHead>Supplier</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Review</TableHead>
            {hasActions && <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {expenses.map((e) => {
            const d = e.details ?? {};
            const isVoid = e.status === 'void';
            return (
              <TableRow key={e.id} className={cn('h-16', isVoid && 'bg-muted/30 text-muted-foreground')}>
                <TableCell><ReceiptThumb expense={e} onOpen={() => setViewing(e)} className={cn(isVoid && 'opacity-50')} /></TableCell>
                <TableCell className="whitespace-nowrap">{date(e.transaction_date)}</TableCell>
                {showAllocation && (
                  <TableCell>
                    <Link to={`/cash-advances/${e.allocation?.id}`} className="font-mono text-xs text-primary hover:underline">{e.allocation?.code}</Link>
                    {e.allocation?.custodian && <p className="text-xs text-muted-foreground">{e.allocation.custodian}</p>}
                  </TableCell>
                )}
                <TableCell>
                  <p className={cn('font-medium', isVoid && 'line-through')}>{d.item_description}</p>
                  <p className="tabular text-xs text-muted-foreground">{num(d.quantity)} {d.unit} × {peso(d.unit_cost)}</p>
                  {isVoid && <p className="text-xs text-danger">Void: {e.void_reason}</p>}
                  {!isVoid && d.review_status === 'rejected' && d.review_remarks && (
                    <p className="text-xs text-danger">Auditor: {d.review_remarks}</p>
                  )}
                </TableCell>
                <TableCell>
                  <p className="max-w-48 truncate">{d.supplier}</p>
                  <p className="font-mono text-xs text-muted-foreground">{d.receipt_no}</p>
                </TableCell>
                <TableCell className={cn('text-right', isVoid && 'line-through')}><Money value={e.amount} /></TableCell>
                <TableCell>
                  {isVoid ? <StatusBadge status="void" /> : (
                    <StatusBadge
                      status={d.review_status === 'approved' ? 'settled' : d.review_status === 'rejected' ? 'rejected' : 'pending'}
                      label={d.review_status === 'approved' ? 'Approved' : d.review_status === 'rejected' ? 'Flagged' : 'Pending review'}
                    />
                  )}
                </TableCell>
                {hasActions && (
                  <TableCell>
                    {(e.can?.edit || e.can?.void) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label="Expense actions"><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {e.can?.edit && onEdit && <DropdownMenuItem onSelect={() => onEdit(e)}><Pencil /> Edit expense</DropdownMenuItem>}
                          {e.can?.void && onVoid && <DropdownMenuItem variant="destructive" onSelect={() => onVoid(e)}><Ban /> Void…</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={showAllocation ? 5 : 4} className="text-right font-medium">Total (posted)</TableCell>
            <TableCell className="text-right"><Money value={total / 100} strong /></TableCell>
            <TableCell colSpan={hasActions ? 2 : 1} />
          </TableRow>
        </TableFooter>
      </Table>
      <ReceiptDialog expense={viewing} onOpenChange={(v) => !v && setViewing(null)} />
    </>
  );
}

/** Grid of receipt thumbnails (the "Receipts" tab). */
export function ReceiptGrid({ expenses }) {
  const [viewing, setViewing] = useState(null);
  const list = expenses.filter((e) => e.status === 'posted');
  if (!list.length) {
    return <EmptyState icon={ReceiptText} title="No receipts yet" description="Every expense must have a receipt photo or PDF. They will show up here." />;
  }
  return (
    <>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {list.map((e) => (
          <li key={e.id} className="overflow-hidden rounded-lg border bg-white">
            <ReceiptThumb expense={e} onOpen={() => setViewing(e)} className="aspect-[3/4] size-auto w-full rounded-none border-0 border-b" />
            <div className="p-2.5 text-xs">
              <p className="truncate font-medium text-foreground">{e.details.item_description}</p>
              <p className="flex justify-between gap-2 text-muted-foreground">
                <span className="truncate font-mono">{e.details.receipt_no}</span>
                <span className="tabular">{peso(e.amount)}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <ReceiptDialog expense={viewing} onOpenChange={(v) => !v && setViewing(null)} />
    </>
  );
}

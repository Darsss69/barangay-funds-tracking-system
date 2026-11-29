import { Skeleton } from '@/components/ui/skeleton';
import { TableCell, TableRow } from '@/components/ui/table';
import { AlertBox } from '@/components/alert-box';

/** Grey placeholder rows while a table loads. */
export function TableSkeleton({ rows = 5, cols = 5 }) {
  return Array.from({ length: rows }, (_, r) => (
    <TableRow key={r} className="h-12 hover:bg-transparent">
      {Array.from({ length: cols }, (_, c) => (
        <TableCell key={c}><Skeleton className="h-4 w-full max-w-40" /></TableCell>
      ))}
    </TableRow>
  ));
}

/** One full-width row (for empty states inside a table). */
export function TableMessage({ cols, children }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={cols} className="p-0">{children}</TableCell>
    </TableRow>
  );
}

export function LoadError({ error, onRetry }) {
  if (!error) return null;
  return (
    <AlertBox
      tone="error"
      title="Could not load this page"
      action={onRetry && <button type="button" className="text-sm font-medium text-primary underline" onClick={onRetry}>Try again</button>}
    >
      {error.message}
    </AlertBox>
  );
}

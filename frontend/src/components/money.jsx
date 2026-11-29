import { peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Peso amount with aligned (tabular) digits: ₱1,234.56 */
export function Money({ value, className, strong }) {
  return <span className={cn('tabular whitespace-nowrap', strong && 'font-semibold', className)}>{peso(value)}</span>;
}

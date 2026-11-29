import { peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * "Used / limit" bar, e.g. ₱99,000.00 / ₱100,000.00.
 * Blue while in use, green when fully accounted, red if over the limit.
 */
export function UsageBar({ used, limit, label = true, className, tone }) {
  const u = Number(used) || 0;
  const l = Number(limit) || 0;
  const pct = l > 0 ? Math.min((u / l) * 100, 100) : 0;
  const color = tone ?? (u > l ? 'bg-danger' : 'bg-primary');

  return (
    <div className={cn('min-w-36', className)}>
      {label && (
        <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
          <span className="tabular font-medium text-foreground">{peso(u)}</span>
          <span className="tabular text-muted-foreground">/ {peso(l)}</span>
        </div>
      )}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
        aria-label={`${peso(u)} of ${peso(l)} used`}
      >
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

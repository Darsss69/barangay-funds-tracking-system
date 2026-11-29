import { Card } from '@/components/ui/card';
import { peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Budget / Allocated / Released / Spent / Returned / Remaining, with one stacked bar:
 *   spent (dark blue) · still with custodians (light blue) · allocated but not released (grey) · unallocated (empty)
 */
export function BudgetSummary({ summary }) {
  const s = Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, Number(v) || 0]));
  const budget = s.budget || 1;
  const notReleased = Math.max(s.allocated - s.released, 0);
  const pct = (v) => `${Math.max(Math.min((v / budget) * 100, 100), 0)}%`;

  const tiles = [
    ['Budget', s.budget],
    ['Allocated', s.allocated],
    ['Released', s.released],
    ['Spent', s.spent],
    ['Returned', s.returned],
    ['Remaining', s.remaining, 'Not yet allocated or given back'],
  ];

  return (
    <Card className="gap-4 px-5 py-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground" title={hint}>{label}</dt>
            <dd className={cn('tabular mt-1 text-lg font-semibold', label === 'Remaining' && 'text-primary')}>{peso(value)}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="h-full bg-primary" style={{ width: pct(s.spent) }} />
          <span className="h-full bg-chart-2" style={{ width: pct(s.unliquidated) }} />
          <span className="h-full bg-neutral/30" style={{ width: pct(notReleased) }} />
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <Legend className="bg-primary" label={`Spent ${peso(s.spent)}`} />
          <Legend className="bg-chart-2" label={`With custodians ${peso(s.unliquidated)}`} />
          <Legend className="bg-neutral/30" label={`Allocated, not released ${peso(notReleased)}`} />
          <Legend className="border bg-muted" label={`Remaining ${peso(s.remaining)}`} />
        </ul>
      </div>
    </Card>
  );
}

function Legend({ className, label }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-sm', className)} />
      <span className="tabular">{label}</span>
    </li>
  );
}

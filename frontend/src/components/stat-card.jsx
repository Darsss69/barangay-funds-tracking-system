import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/** KPI card: label, big peso figure, optional hint line. */
export function StatCard({ label, value, hint, icon: Icon, tone, loading, money = true, className }) {
  return (
    <Card className={cn('gap-0 px-5 py-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden />}
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-32" />
      ) : (
        <p className={cn('tabular mt-1 text-2xl font-semibold', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>
          {money ? peso(value) : value}
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

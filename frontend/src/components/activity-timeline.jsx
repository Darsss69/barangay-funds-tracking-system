import { EmptyState } from '@/components/empty-state';
import { History } from 'lucide-react';
import { dateTime, relative } from '@/lib/format';
import { describeLog, logTone } from '@/lib/activity';
import { cn } from '@/lib/utils';

const DOT = { success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning', info: 'bg-primary', neutral: 'bg-neutral/60' };

/** Vertical history from audit_logs, newest first. */
export function ActivityTimeline({ logs, compact = false }) {
  if (!logs?.length) {
    return <EmptyState icon={History} title="No activity yet" description="Every action on this record will be listed here." />;
  }
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {logs.map((log) => (
        <li key={log.id} className="relative">
          <span className={cn('absolute -left-[25px] top-1.5 size-2.5 rounded-full ring-4 ring-white', DOT[logTone(log.action)])} aria-hidden />
          <p className={cn('text-sm', compact && 'leading-snug')}>{describeLog(log)}</p>
          <p className="text-xs text-muted-foreground" title={dateTime(log.created_at)}>
            {dateTime(log.created_at)}{!compact && ` · ${relative(log.created_at)}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

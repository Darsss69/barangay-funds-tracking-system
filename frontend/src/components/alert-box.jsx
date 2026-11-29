import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** USWDS-style alert: coloured left border, icon, optional heading. */
const TONES = {
  info: { box: 'border-info bg-info-soft', icon: Info, color: 'text-info' },
  success: { box: 'border-success bg-success-soft', icon: CheckCircle2, color: 'text-success' },
  warning: { box: 'border-warning bg-warning-soft', icon: AlertTriangle, color: 'text-warning' },
  error: { box: 'border-danger bg-danger-soft', icon: XCircle, color: 'text-danger' },
};

export function AlertBox({ tone = 'info', title, children, action, className }) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-md border-l-4 px-4 py-3', t.box, className)}>
      <Icon className={cn('mt-0.5 size-5 shrink-0', t.color)} aria-hidden />
      <div className="min-w-0 flex-1 text-sm text-foreground">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

import { cn } from '@/lib/utils';

/**
 * Coloured status pill. Colour = meaning:
 *   green  approved / settled / posted
 *   amber  waiting (for approval, submitted, pending)
 *   red    rejected / overdue / void / returned for correction
 *   blue   in progress (approved, released, liquidating, ongoing)
 *   grey   draft / archived / closed / cancelled
 */
const TONES = {
  // projects
  draft: 'neutral', for_approval: 'warning', approved: 'info', ongoing: 'info', for_closing: 'warning',
  closed: 'success', archived: 'neutral', rejected: 'danger',
  // allocations
  released: 'info', liquidating: 'info', submitted: 'warning', returned_for_correction: 'danger',
  audited: 'success', settled: 'success', cancelled: 'neutral',
  // transactions and expense review
  posted: 'success', void: 'danger', pending: 'warning', overdue: 'danger',
};

const LABELS = {
  draft: 'Draft', for_approval: 'For approval', approved: 'Approved', ongoing: 'Ongoing', for_closing: 'For closing',
  closed: 'Closed', archived: 'Archived', rejected: 'Rejected', released: 'Released', liquidating: 'Liquidating',
  submitted: 'Submitted', returned_for_correction: 'Returned for correction', audited: 'Audited', settled: 'Settled',
  cancelled: 'Cancelled', posted: 'Posted', void: 'Void', pending: 'Pending review', overdue: 'Overdue',
};

const STYLES = {
  success: 'bg-success-soft text-success ring-success/20',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/20',
  info: 'bg-info-soft text-info ring-info/20',
  neutral: 'bg-neutral-soft text-neutral ring-neutral/15',
};

const DOTS = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info', neutral: 'bg-neutral' };

export function statusTone(status) {
  return TONES[status] ?? 'neutral';
}

export function StatusBadge({ status, label, tone, className }) {
  const t = tone ?? statusTone(status);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        STYLES[t],
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', DOTS[t])} aria-hidden />
      {label ?? LABELS[status] ?? status}
    </span>
  );
}

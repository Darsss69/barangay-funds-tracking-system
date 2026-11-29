import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** USWDS-style step indicator. */
const PROJECT_STEPS = [
  ['draft', 'Draft'], ['for_approval', 'For approval'], ['approved', 'Approved'], ['ongoing', 'Ongoing'],
  ['for_closing', 'For closing'], ['closed', 'Closed'], ['archived', 'Archived'],
];
const ALLOCATION_STEPS = [
  ['for_approval', 'For approval'], ['approved', 'Approved'], ['released', 'Released'], ['liquidating', 'Liquidating'],
  ['submitted', 'Submitted'], ['audited', 'Audited'], ['settled', 'Settled'],
];

/** Where off-path statuses sit on the line, and how they are shown. */
const SPECIAL = {
  rejected: { at: 'for_approval', label: 'Rejected' },
  cancelled: { at: 'for_approval', label: 'Cancelled', neutral: true },
  returned_for_correction: { at: 'submitted', label: 'Returned for correction' },
};

export function Stepper({ kind = 'project', status, className }) {
  const steps = kind === 'project' ? PROJECT_STEPS : ALLOCATION_STEPS;
  const special = SPECIAL[status];
  const currentKey = special ? special.at : status;
  const current = Math.max(steps.findIndex(([k]) => k === currentKey), 0);

  return (
    <ol className={cn('flex w-full items-start', className)} aria-label="Progress">
      {steps.map(([key, label], i) => {
        const done = i < current || (i === current && ['archived', 'settled'].includes(status));
        const active = i === current && !done;
        const problem = active && special && !special.neutral;
        const halted = active && special?.neutral;
        return (
          <li key={key} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            {i > 0 && (
              <span className={cn('absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2', i <= current ? 'bg-primary' : 'bg-border')} aria-hidden />
            )}
            <span
              className={cn(
                'relative z-10 flex size-7 items-center justify-center rounded-full border-2 bg-white text-xs font-semibold',
                done && 'border-primary bg-primary text-white',
                active && !problem && !halted && 'border-primary text-primary ring-4 ring-primary/15',
                problem && 'border-danger bg-danger text-white ring-4 ring-danger/15',
                halted && 'border-neutral bg-neutral text-white',
                !done && !active && 'border-border text-muted-foreground',
              )}
            >
              {done ? <Check className="size-4" /> : problem || halted ? <X className="size-4" /> : i + 1}
            </span>
            <span
              className={cn(
                'mt-2 px-1 text-xs leading-tight',
                active ? 'font-semibold text-foreground' : 'text-muted-foreground',
                problem && 'text-danger',
              )}
            >
              {active && special ? special.label : label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

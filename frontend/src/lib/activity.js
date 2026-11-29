import { peso } from '@/lib/format';

/** Turn an audit_logs row into a sentence for timelines and the activity feed. */
const VERBS = {
  created: 'created',
  updated: 'updated',
  submitted: 'submitted for approval',
  approved: 'approved',
  rejected: 'rejected',
  cancelled: 'cancelled',
  released: 'released the cash for',
  expense_recorded: 'recorded an expense',
  liquidation_submitted: 'submitted the liquidation of',
  audited: 'approved the audit of',
  returned_for_correction: 'returned for correction',
  refund_recorded: 'recorded a return of change',
  settled: 'marked as settled',
  status_changed: 'status changed',
  closed: 'closed',
  archived: 'archived',
  voided: 'voided',
  login: 'signed in',
  logout: 'signed out',
  login_failed: 'failed to sign in',
};

const STATUS = {
  draft: 'Draft', for_approval: 'For approval', approved: 'Approved', ongoing: 'Ongoing', for_closing: 'For closing',
  closed: 'Closed', archived: 'Archived', rejected: 'Rejected', released: 'Released', liquidating: 'Liquidating',
  submitted: 'Submitted', returned_for_correction: 'Returned for correction', audited: 'Audited', settled: 'Settled',
  cancelled: 'Cancelled',
};

export function describeLog(log) {
  const who = log.user?.name ?? 'System';
  const what = log.subject_label ?? '';
  const n = log.new_values ?? {};

  switch (log.action) {
    case 'status_changed':
      return `${what} moved to ${STATUS[n.status] ?? n.status}`;
    case 'expense_recorded':
      return `${who} recorded an expense${n.item ? `: ${n.item}` : ''}${n.amount ? ` (${peso(n.amount)})` : ''}`;
    case 'refund_recorded':
      return `${who} recorded a return of change${n.amount ? ` of ${peso(n.amount)}` : ''}${n.or_no ? ` (OR ${n.or_no})` : ''}`;
    case 'voided':
      return `${who} voided ${what}${n.reason ? ` — “${n.reason}”` : ''}`;
    case 'login':
    case 'logout':
    case 'login_failed':
      return `${who} ${VERBS[log.action]}`;
    case 'created':
      if (log.subject_type === 'transaction' && n.type === 'collection') return `${who} recorded collection ${what}${n.amount ? ` (${peso(n.amount)})` : ''}`;
      if (log.subject_type === 'transaction' && n.type === 'release') return `${who} recorded release ${what}`;
      return `${who} created ${what}`;
    default:
      return `${who} ${VERBS[log.action] ?? log.action.replace(/_/g, ' ')} ${what}`.trim();
  }
}

/** Colour of the timeline dot. */
export function logTone(action) {
  if (['approved', 'audited', 'settled', 'closed'].includes(action)) return 'success';
  if (['rejected', 'voided', 'returned_for_correction', 'login_failed', 'cancelled'].includes(action)) return 'danger';
  if (['submitted', 'liquidation_submitted'].includes(action)) return 'warning';
  if (['released', 'expense_recorded', 'refund_recorded'].includes(action)) return 'info';
  return 'neutral';
}

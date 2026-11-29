import { num, peso } from '@/lib/format';

export const TYPE_LABELS = { release: 'Release', expense: 'Expense', refund: 'Return of change', collection: 'Collection' };

/** One plain-language line for any transaction subtype. */
export function describeTransaction(t) {
  const d = t.details ?? {};
  switch (t.type) {
    case 'release':
      return `Cash advance released to ${d.received_by_name ?? 'custodian'}${d.payment_mode === 'check' && d.check_no ? ` (check ${d.check_no})` : ''}`;
    case 'expense':
      return `${d.item_description} — ${num(d.quantity)} ${d.unit} × ${peso(d.unit_cost)}`;
    case 'refund':
      return `Change returned${d.received_by ? `, received by ${d.received_by.name}` : ''}`;
    case 'collection':
      return `${d.nature_of_collection} — ${d.payor}`;
    default:
      return '';
  }
}

/** "1 × ₱500, 3 × ₱100, 4 × ₱50" */
export function describeDenominations(rows = []) {
  return rows
    .filter((r) => Number(r.quantity) > 0)
    .sort((a, b) => Number(b.denomination) - Number(a.denomination))
    .map((r) => `${r.quantity} × ${peso(r.denomination).replace('.00', '')}${r.kind === 'coin' ? ' coin' : ''}`)
    .join(', ');
}

/** Money in (+) or out (−) of the barangay treasury. */
export const SIGN = { release: -1, expense: 0, refund: 1, collection: 1 };

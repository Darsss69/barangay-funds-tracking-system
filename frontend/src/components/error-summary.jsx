import { AlertBox } from '@/components/alert-box';

/**
 * Lists validation errors that don't belong to a visible field
 * (for example business rules like "denominations must equal the change").
 */
export function ErrorSummary({ errors, shown = [] }) {
  const extra = Object.entries(errors ?? {}).filter(([k]) => !shown.includes(k));
  if (!extra.length) return null;
  return (
    <AlertBox tone="error" title="Please fix the following">
      <ul className="list-disc pl-4">
        {extra.map(([k, msg]) => <li key={k}>{msg}</li>)}
      </ul>
    </AlertBox>
  );
}

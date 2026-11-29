import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { AlertBox } from '@/components/alert-box';
import { FormField } from '@/components/form-field';
import { api } from '@/lib/api';
import { peso } from '@/lib/format';
import { useForm } from '@/lib/hooks';
import { describeTransaction, TYPE_LABELS } from '@/lib/transactions';

/** Void a money record. It stays visible (greyed out) but no longer counts in any total. */
export function VoidDialog({ transaction, onOpenChange, onDone }) {
  const f = useForm({ reason: '' });

  useEffect(() => {
    if (transaction) f.reset({ reason: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transaction]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => api.post(`/transactions/${transaction.id}/void`, v), { success: 'Record voided' });
    if (res) {
      onOpenChange(false);
      onDone?.(res);
    }
  }

  return (
    <Dialog open={!!transaction} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Void this {TYPE_LABELS[transaction?.type]?.toLowerCase()}?</DialogTitle>
            <DialogDescription>
              {transaction && `${transaction.reference_no ?? ''} · ${describeTransaction(transaction)} · ${peso(transaction.amount)}`}
            </DialogDescription>
          </DialogHeader>
          <AlertBox tone="warning">
            Money records are never deleted. A voided record stays in the history, greyed out, and is left out of all totals. This is logged.
          </AlertBox>
          <FormField label="Reason for voiding" htmlFor="void-reason" required error={f.errors.reason}>
            <Textarea id="void-reason" rows={3} value={f.values.reason} onChange={f.set('reason')} aria-invalid={!!f.errors.reason} autoFocus />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Back</Button>
            <Button type="submit" variant="destructive" disabled={f.busy || f.values.reason.trim().length < 5}>
              {f.busy && <Loader2 className="animate-spin" />} Void record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

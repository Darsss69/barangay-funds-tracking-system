import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { Money } from '@/components/money';
import { api } from '@/lib/api';
import { today } from '@/lib/format';
import { useForm } from '@/lib/hooks';

const FIELDS = ['dv_no', 'transaction_date', 'payment_mode', 'check_no', 'received_by_name'];

/** Treasurer hands over the approved amount and records the Disbursement Voucher. */
export function ReleaseDialog({ allocation, onOpenChange, onDone }) {
  const f = useForm({});

  useEffect(() => {
    if (allocation) {
      f.reset({
        dv_no: '', transaction_date: today(), payment_mode: 'check', check_no: '',
        received_by_name: allocation.custodian?.name ?? '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allocation]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => api.post(`/allocations/${allocation.id}/release`, v), { success: 'Cash released' });
    if (res) {
      onOpenChange(false);
      onDone?.(res.data);
    }
  }

  return (
    <Dialog open={!!allocation} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Release cash · {allocation?.code}</DialogTitle>
            <DialogDescription>{allocation?.purpose}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-md border bg-muted/50 px-4 py-3">
            <span className="text-sm text-muted-foreground">Amount to release (approved)</span>
            <Money value={allocation?.amount} className="text-lg" strong />
          </div>
          <ErrorSummary errors={f.errors} shown={FIELDS} />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="DV number" htmlFor="r-dv" required error={f.errors.dv_no} hint="Disbursement Voucher">
              <Input id="r-dv" value={f.values.dv_no ?? ''} onChange={f.set('dv_no')} placeholder="DV-2026-11-003" aria-invalid={!!f.errors.dv_no} autoFocus />
            </FormField>
            <FormField label="Release date" htmlFor="r-date" required error={f.errors.transaction_date} hint="Date on the DV">
              <Input id="r-date" type="date" max={today()} value={f.values.transaction_date ?? ''} onChange={f.set('transaction_date')} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Payment mode" htmlFor="r-mode" required error={f.errors.payment_mode}>
              <Select value={f.values.payment_mode} onValueChange={f.set('payment_mode')}>
                <SelectTrigger id="r-mode" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="check">Check</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            {f.values.payment_mode === 'check' && (
              <FormField label="Check number" htmlFor="r-check" required error={f.errors.check_no}>
                <Input id="r-check" value={f.values.check_no ?? ''} onChange={f.set('check_no')} aria-invalid={!!f.errors.check_no} />
              </FormField>
            )}
          </div>
          <FormField label="Received by" htmlFor="r-recv" required error={f.errors.received_by_name} hint="Name of the person who signed for the cash or check">
            <Input id="r-recv" value={f.values.received_by_name ?? ''} onChange={f.set('received_by_name')} aria-invalid={!!f.errors.received_by_name} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>
              {f.busy && <Loader2 className="animate-spin" />} Release cash
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

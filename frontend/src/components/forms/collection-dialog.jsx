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
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { today } from '@/lib/format';
import { useForm } from '@/lib/hooks';

const FIELDS = ['fund_id', 'amount', 'transaction_date', 'or_no', 'payor', 'nature_of_collection'];
const NATURES = ['Barangay clearance fees', 'Business clearance fee', 'Certification fees', 'Rental of covered court', 'Other income'];

/** Record income (e.g. clearance fees) with its Official Receipt. */
export function CollectionDialog({ open, onOpenChange, onSaved }) {
  const { meta, year } = useAuth();
  const funds = (meta?.funds ?? []).filter((x) => x.fiscal_year === year);
  const f = useForm({});

  useEffect(() => {
    if (!open) return;
    const lrf = funds.find((x) => x.code.startsWith('LRF')) ?? funds[0];
    f.reset({ fund_id: lrf ? String(lrf.id) : '', amount: '', transaction_date: today(), or_no: '', payor: '', nature_of_collection: NATURES[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => api.post('/collections', v), { success: 'Collection recorded' });
    if (res) { onOpenChange(false); onSaved?.(); }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Record collection</DialogTitle>
            <DialogDescription>Income received with an Official Receipt.</DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={FIELDS} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="OR number" htmlFor="c-or" required error={f.errors.or_no}>
              <Input id="c-or" value={f.values.or_no ?? ''} onChange={f.set('or_no')} aria-invalid={!!f.errors.or_no} autoFocus />
            </FormField>
            <FormField label="Date" htmlFor="c-date" required error={f.errors.transaction_date}>
              <Input id="c-date" type="date" max={today()} value={f.values.transaction_date ?? ''} onChange={f.set('transaction_date')} />
            </FormField>
          </div>
          <FormField label="Payor" htmlFor="c-payor" required error={f.errors.payor}>
            <Input id="c-payor" value={f.values.payor ?? ''} onChange={f.set('payor')} placeholder="Name of person or business" aria-invalid={!!f.errors.payor} />
          </FormField>
          <FormField label="Nature of collection" htmlFor="c-nature" required error={f.errors.nature_of_collection}>
            <Input id="c-nature" list="natures" value={f.values.nature_of_collection ?? ''} onChange={f.set('nature_of_collection')} aria-invalid={!!f.errors.nature_of_collection} />
            <datalist id="natures">{NATURES.map((n) => <option key={n} value={n} />)}</datalist>
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Fund" htmlFor="c-fund" required error={f.errors.fund_id}>
              <Select value={f.values.fund_id ?? ''} onValueChange={f.set('fund_id')}>
                <SelectTrigger id="c-fund" className="w-full"><SelectValue placeholder="Choose a fund" /></SelectTrigger>
                <SelectContent>{funds.map((x) => <SelectItem key={x.id} value={String(x.id)}>{x.code}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Amount (₱)" htmlFor="c-amt" required error={f.errors.amount}>
              <Input id="c-amt" type="number" min="0.01" step="0.01" inputMode="decimal" className="tabular" value={f.values.amount ?? ''} onChange={f.set('amount')} aria-invalid={!!f.errors.amount} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>{f.busy && <Loader2 className="animate-spin" />} Record collection</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

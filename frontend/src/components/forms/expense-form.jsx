import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorSummary } from '@/components/error-summary';
import { FileDrop } from '@/components/file-drop';
import { FormField } from '@/components/form-field';
import { api } from '@/lib/api';
import { peso, today } from '@/lib/format';
import { useForm } from '@/lib/hooks';
import { cn } from '@/lib/utils';

const FIELDS = ['item_description', 'quantity', 'unit', 'unit_cost', 'supplier', 'receipt_no', 'transaction_date', 'receipt', 'amount'];
const blank = { item_description: '', quantity: '', unit: '', unit_cost: '', supplier: '', receipt_no: '', transaction_date: today(), receipt: null };

/**
 * One expense line with its receipt. Amount = quantity × unit cost (the server recomputes it).
 * `room` = cash still unaccounted for (before this line), so we can show the balance to return live.
 * Pass `expense` to edit an existing line (the receipt is then optional).
 */
export function ExpenseForm({ allocation, expense, room, onSaved, onCancel, className }) {
  const f = useForm(blank);
  const editing = !!expense;

  useEffect(() => {
    if (!expense) return;
    const d = expense.details;
    f.reset({
      item_description: d.item_description, quantity: d.quantity, unit: d.unit, unit_cost: d.unit_cost,
      supplier: d.supplier, receipt_no: d.receipt_no, transaction_date: expense.transaction_date, receipt: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expense]);

  const qty = Number(f.values.quantity) || 0;
  const cost = Number(f.values.unit_cost) || 0;
  const amountCents = Math.round(qty * Math.round(cost * 100));
  const roomCents = Math.round(Number(room) * 100) + (editing ? Math.round(Number(expense.amount) * 100) : 0);
  const leftCents = roomCents - amountCents;

  async function save(e) {
    e.preventDefault();
    const body = new FormData();
    Object.entries(f.values).forEach(([k, v]) => {
      if (k === 'receipt') { if (v) body.append('receipt', v); } else body.append(k, v ?? '');
    });
    const res = await f.submit(
      () => api.upload(editing ? `/expenses/${expense.id}` : `/allocations/${allocation.id}/expenses`, body),
      { success: editing ? 'Expense updated' : 'Expense recorded' },
    );
    if (res) {
      if (!editing) f.reset({ ...blank, transaction_date: f.values.transaction_date });
      onSaved?.(res.data);
    }
  }

  return (
    <form onSubmit={save} noValidate className={cn('space-y-4', className)}>
      <ErrorSummary errors={f.errors} shown={FIELDS} />
      <FormField label="Item" htmlFor="e-item" required error={f.errors.item_description}>
        <Input id="e-item" value={f.values.item_description} onChange={f.set('item_description')} placeholder="e.g. Portland cement, 40 kg" aria-invalid={!!f.errors.item_description} />
      </FormField>

      <div className="grid grid-cols-3 gap-3">
        <FormField label="Quantity" htmlFor="e-qty" required error={f.errors.quantity}>
          <Input id="e-qty" type="number" min="0" step="0.01" inputMode="decimal" className="tabular" value={f.values.quantity} onChange={f.set('quantity')} aria-invalid={!!f.errors.quantity} />
        </FormField>
        <FormField label="Unit" htmlFor="e-unit" required error={f.errors.unit}>
          <Input id="e-unit" value={f.values.unit} onChange={f.set('unit')} placeholder="bags" aria-invalid={!!f.errors.unit} />
        </FormField>
        <FormField label="Unit cost (₱)" htmlFor="e-cost" required error={f.errors.unit_cost}>
          <Input id="e-cost" type="number" min="0" step="0.01" inputMode="decimal" className="tabular" value={f.values.unit_cost} onChange={f.set('unit_cost')} aria-invalid={!!f.errors.unit_cost} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Supplier" htmlFor="e-sup" required error={f.errors.supplier}>
          <Input id="e-sup" value={f.values.supplier} onChange={f.set('supplier')} aria-invalid={!!f.errors.supplier} />
        </FormField>
        <FormField label="Receipt / invoice no." htmlFor="e-rno" required error={f.errors.receipt_no}>
          <Input id="e-rno" value={f.values.receipt_no} onChange={f.set('receipt_no')} placeholder="SI-004512" aria-invalid={!!f.errors.receipt_no} />
        </FormField>
      </div>
      <FormField label="Date of purchase" htmlFor="e-date" required error={f.errors.transaction_date} className="sm:w-1/2 sm:pr-1.5">
        <Input id="e-date" type="date" max={today()} value={f.values.transaction_date} onChange={f.set('transaction_date')} />
      </FormField>

      <FormField label={editing ? 'Replace receipt (optional)' : 'Receipt photo or PDF'} htmlFor="e-receipt" required={!editing} error={f.errors.receipt}>
        <FileDrop id="e-receipt" file={f.values.receipt} onChange={f.set('receipt')} />
      </FormField>

      {/* Live totals */}
      <dl className="space-y-1.5 rounded-md border bg-muted/40 px-4 py-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Amount (quantity × unit cost)</dt>
          <dd className="tabular font-semibold">{peso(amountCents / 100)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Balance to return after this</dt>
          <dd className={cn('tabular font-semibold', leftCents < 0 ? 'text-danger' : 'text-foreground')}>{peso(leftCents / 100)}</dd>
        </div>
        {(leftCents < 0 || f.errors.amount) && (
          <p className="pt-1 text-danger">{f.errors.amount ?? 'This is more than the cash left from this advance.'}</p>
        )}
      </dl>

      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel} disabled={f.busy}>Cancel</Button>}
        <Button type="submit" disabled={f.busy || leftCents < 0}>
          {f.busy && <Loader2 className="animate-spin" />}
          {editing ? 'Save expense' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
}

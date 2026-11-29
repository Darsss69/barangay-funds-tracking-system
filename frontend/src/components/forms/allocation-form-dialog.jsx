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
import { peso } from '@/lib/format';
import { useForm } from '@/lib/hooks';

const FIELDS = ['custodian_id', 'purpose', 'amount', 'due_date'];

/** Assign part of a project budget to one accountable custodian. */
export function AllocationFormDialog({ open, onOpenChange, project, allocation, onSaved }) {
  const { meta } = useAuth();
  const blank = { custodian_id: '', purpose: '', amount: '', due_date: '' };
  const f = useForm(blank);

  useEffect(() => {
    if (!open) return;
    f.reset(allocation ? {
      custodian_id: String(allocation.custodian?.id ?? ''), purpose: allocation.purpose,
      amount: allocation.amount, due_date: allocation.due_date ?? '',
    } : blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, allocation]);

  // Room left in the budget (when editing, this allocation's own amount is available again).
  const remaining = Number(project?.summary?.remaining ?? 0) + (allocation ? Number(allocation.amount) : 0);
  const over = Number(f.values.amount) > remaining;

  async function save(e) {
    e.preventDefault();
    const res = await f.submit(
      (v) => (allocation
        ? api.put(`/allocations/${allocation.id}`, v)
        : api.post('/allocations', { ...v, project_id: project.id })),
      { success: allocation ? 'Cash advance updated' : 'Cash advance created' },
    );
    if (res) {
      onOpenChange(false);
      onSaved?.(res.data);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{allocation ? `Edit ${allocation.code}` : 'New cash advance'}</DialogTitle>
            <DialogDescription>
              {project?.code} · {project?.name}. The Punong Barangay approves it before the Treasurer releases the cash.
            </DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={FIELDS} />

          <FormField label="Custodian (accountable person)" htmlFor="a-cust" required error={f.errors.custodian_id}>
            <Select value={f.values.custodian_id} onValueChange={f.set('custodian_id')}>
              <SelectTrigger id="a-cust" className="w-full" aria-invalid={!!f.errors.custodian_id}>
                <SelectValue placeholder="Choose a custodian" />
              </SelectTrigger>
              <SelectContent>
                {(meta?.custodians ?? []).map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}{c.position_title ? ` — ${c.position_title}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="Purpose" htmlFor="a-purpose" required error={f.errors.purpose}>
            <Input id="a-purpose" value={f.values.purpose} onChange={f.set('purpose')} placeholder="e.g. Purchase of cement" aria-invalid={!!f.errors.purpose} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Amount (₱)" htmlFor="a-amount" required error={f.errors.amount}>
              <Input id="a-amount" type="number" min="1" step="0.01" inputMode="decimal" className="tabular"
                value={f.values.amount} onChange={f.set('amount')} aria-invalid={!!f.errors.amount || over} />
              {!f.errors.amount && (
                <p className={over ? 'text-sm text-danger' : 'text-xs text-muted-foreground'}>
                  {over ? 'More than the' : 'Left in the'} project budget: {peso(remaining)}
                </p>
              )}
            </FormField>
            <FormField label="Liquidation due date" htmlFor="a-due" required error={f.errors.due_date}>
              <Input id="a-due" type="date" value={f.values.due_date} onChange={f.set('due_date')} aria-invalid={!!f.errors.due_date} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>
              {f.busy && <Loader2 className="animate-spin" />}
              {allocation ? 'Save changes' : 'Create cash advance'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

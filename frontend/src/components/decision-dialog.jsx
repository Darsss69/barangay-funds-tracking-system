import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form-field';
import { ErrorSummary } from '@/components/error-summary';
import { api } from '@/lib/api';
import { useForm } from '@/lib/hooks';

/**
 * Approve / Reject / Cancel with remarks. Remarks are required for reject and cancel.
 *   <DecisionDialog decision={{ mode: 'reject', url: '/projects/2/reject', subject: 'PRJ-2026-002' }} ... />
 */
const COPY = {
  approve: { title: 'Approve', button: 'Approve', toast: 'Approved', required: false, variant: 'default' },
  reject: { title: 'Reject', button: 'Reject', toast: 'Rejected', required: true, variant: 'destructive' },
  cancel: { title: 'Cancel', button: 'Cancel cash advance', toast: 'Cash advance cancelled', required: true, variant: 'destructive' },
};

export function DecisionDialog({ decision, onOpenChange, onDone }) {
  const f = useForm({ remarks: '' });
  const copy = COPY[decision?.mode ?? 'approve'];

  useEffect(() => {
    if (decision) f.reset({ remarks: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decision]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => api.post(decision.url, v), { success: decision.toast ?? copy.toast });
    if (res) {
      onOpenChange(false);
      onDone?.(res);
    }
  }

  return (
    <Dialog open={!!decision} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{decision?.title ?? `${copy.title} ${decision?.subject ?? ''}`}</DialogTitle>
            <DialogDescription>{decision?.description}</DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={['remarks']} />
          <FormField
            label={copy.required ? 'Reason' : 'Remarks (optional)'} htmlFor="remarks" required={copy.required}
            hint={copy.required ? 'This is shown to the person who submitted it.' : undefined}
            error={f.errors.remarks}
          >
            <Textarea id="remarks" rows={3} value={f.values.remarks} onChange={f.set('remarks')} aria-invalid={!!f.errors.remarks} autoFocus />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Back</Button>
            <Button type="submit" variant={copy.variant} disabled={f.busy || (copy.required && !f.values.remarks.trim())}>
              {f.busy && <Loader2 className="animate-spin" />}
              {decision?.button ?? copy.button}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

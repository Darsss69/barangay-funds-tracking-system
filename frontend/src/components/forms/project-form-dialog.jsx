import { useEffect, useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { peso } from '@/lib/format';
import { useApi, useForm } from '@/lib/hooks';

const FIELDS = ['name', 'description', 'fund_id', 'budget', 'start_date', 'target_end_date'];

/** Create a project (saved as Draft) or edit a draft/rejected one. */
export function ProjectFormDialog({ open, onOpenChange, project, onSaved }) {
  const { year } = useAuth();
  const funds = useApi(open ? '/funds' : null);
  const blank = { name: '', description: '', fund_id: '', budget: '', start_date: '', target_end_date: '' };
  const f = useForm(blank);

  useEffect(() => {
    if (!open) return;
    f.reset(project ? {
      name: project.name, description: project.description ?? '', fund_id: String(project.fund?.id ?? ''),
      budget: project.budget, start_date: project.start_date ?? '', target_end_date: project.target_end_date ?? '',
    } : blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project]);

  const fundList = useMemo(() => {
    const all = funds.data?.data ?? [];
    return [...all].sort((a, b) => (b.fiscal_year === year) - (a.fiscal_year === year) || b.fiscal_year - a.fiscal_year);
  }, [funds.data, year]);
  const fund = fundList.find((x) => String(x.id) === String(f.values.fund_id));
  // When editing, this project's own budget is not yet counted (draft), so "available" is accurate.
  const available = fund ? Number(fund.summary.available) : null;
  const over = available !== null && Number(f.values.budget) > available;

  async function save(e) {
    e.preventDefault();
    const res = await f.submit(
      (v) => (project ? api.put(`/projects/${project.id}`, v) : api.post('/projects', v)),
      { success: project ? 'Project updated' : 'Project created' },
    );
    if (res) {
      onOpenChange(false);
      onSaved?.(res.data);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{project ? `Edit ${project.code}` : 'New project'}</DialogTitle>
            <DialogDescription>
              {project ? 'Only draft or rejected projects can be edited.' : 'The project is saved as a draft. Submit it when it is ready for the Punong Barangay.'}
            </DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={FIELDS} />

          <FormField label="Project name" htmlFor="p-name" required error={f.errors.name}>
            <Input id="p-name" value={f.values.name} onChange={f.set('name')} aria-invalid={!!f.errors.name} placeholder="e.g. Barangay Hall Repair 2026" autoFocus />
          </FormField>
          <FormField label="Description" htmlFor="p-desc" error={f.errors.description}>
            <Textarea id="p-desc" rows={2} value={f.values.description} onChange={f.set('description')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Fund source" htmlFor="p-fund" required error={f.errors.fund_id}>
              <Select value={f.values.fund_id} onValueChange={f.set('fund_id')}>
                <SelectTrigger id="p-fund" className="w-full" aria-invalid={!!f.errors.fund_id}>
                  <SelectValue placeholder={funds.loading ? 'Loading…' : 'Choose a fund'} />
                </SelectTrigger>
                <SelectContent>
                  {fundList.map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>{x.code} · {x.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label="Budget (₱)" htmlFor="p-budget" required error={f.errors.budget}
            >
              <Input id="p-budget" type="number" min="1" step="0.01" inputMode="decimal" className="tabular"
                value={f.values.budget} onChange={f.set('budget')} aria-invalid={!!f.errors.budget || over} />
              {available !== null && !f.errors.budget && (
                <p className={over ? 'text-sm text-danger' : 'text-xs text-muted-foreground'}>
                  {over ? 'More than' : 'Available in'} {fund.code}: {peso(available)}
                </p>
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Start date" htmlFor="p-start" error={f.errors.start_date}>
              <Input id="p-start" type="date" value={f.values.start_date} onChange={f.set('start_date')} />
            </FormField>
            <FormField label="Target end date" htmlFor="p-end" error={f.errors.target_end_date}>
              <Input id="p-end" type="date" value={f.values.target_end_date} onChange={f.set('target_end_date')} aria-invalid={!!f.errors.target_end_date} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>
              {f.busy && <Loader2 className="animate-spin" />}
              {project ? 'Save changes' : 'Create project'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

import { useEffect, useState } from 'react';
import { Landmark, Loader2, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState } from '@/components/empty-state';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { UsageBar } from '@/components/usage-bar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { peso } from '@/lib/format';
import { useApi, useForm } from '@/lib/hooks';
import { usePage } from '@/lib/page';

/** Annual appropriations (BDF 20%, DRRM 5%, SK 10%, IRA, Local Revenue...). */
export default function Funds() {
  usePage('Funds');
  const { year, refreshMeta, hasRole } = useAuth();
  const { data, loading, error, reload } = useApi('/funds', { year });
  const [editing, setEditing] = useState(null); // {} for new
  const rows = data?.data;
  const canManage = hasRole('admin', 'treasurer');
  const sum = (k) => (rows ?? []).reduce((s, f) => s + Math.round(Number(f.summary[k]) * 100), 0) / 100;

  return (
    <>
      <PageHeader
        title="Funds"
        description={`Appropriations for FY ${year}. "Committed" is what approved projects use; closed projects only count what they actually spent.`}
        actions={canManage && <Button onClick={() => setEditing({})}><Plus /> Add fund</Button>}
      />
      <LoadError error={error} onRetry={reload} />
      <Card className="gap-0 py-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Code</TableHead>
              <TableHead>Fund</TableHead>
              <TableHead className="text-right">Appropriation</TableHead>
              <TableHead className="w-[22%]">Committed / appropriation</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="text-right">Collections</TableHead>
              {canManage && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? <TableSkeleton cols={8} /> : !rows?.length ? (
              <TableMessage cols={8}>
                <EmptyState icon={Landmark} title={`No funds for FY ${year}`} description={canManage ? 'Add each appropriation (for example BDF 20%) so projects can draw from it.' : 'The Treasurer adds the year\'s appropriations here.'}
                  action={canManage && <Button onClick={() => setEditing({})}><Plus /> Add fund</Button>} />
              </TableMessage>
            ) : rows.map((f) => (
              <TableRow key={f.id} className="h-14">
                <TableCell className="font-mono text-xs">{f.code}</TableCell>
                <TableCell>
                  <p className="font-medium">{f.name}</p>
                  <p className="text-xs text-muted-foreground">Source: {f.source}</p>
                </TableCell>
                <TableCell className="text-right"><Money value={f.appropriation} /></TableCell>
                <TableCell><UsageBar used={f.summary.committed} limit={f.summary.appropriation} /></TableCell>
                <TableCell className="text-right"><Money value={f.summary.available} strong className="text-primary" /></TableCell>
                <TableCell className="text-right"><Money value={f.summary.spent} /></TableCell>
                <TableCell className="text-right"><Money value={f.summary.collections} className="text-muted-foreground" /></TableCell>
                {canManage && (
                  <TableCell>
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(f)} aria-label={`Edit ${f.code}`}><Pencil /></Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
          {rows?.length > 0 && (
            <TableFooter>
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={2} className="font-medium">Total FY {year}</TableCell>
                <TableCell className="text-right"><Money value={sum('appropriation')} strong /></TableCell>
                <TableCell className="tabular text-xs text-muted-foreground">{peso(sum('committed'))} committed</TableCell>
                <TableCell className="text-right"><Money value={sum('available')} strong /></TableCell>
                <TableCell className="text-right"><Money value={sum('spent')} strong /></TableCell>
                <TableCell className="text-right"><Money value={sum('collections')} strong /></TableCell>
                {canManage && <TableCell />}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </Card>
      <FundDialog fund={editing} year={year} onOpenChange={(v) => !v && setEditing(null)} onSaved={() => { reload(); refreshMeta(); }} />
    </>
  );
}

function FundDialog({ fund, year, onOpenChange, onSaved }) {
  const f = useForm({});
  const isNew = fund && !fund.id;
  useEffect(() => {
    if (fund) f.reset({ code: fund.code ?? '', name: fund.name ?? '', source: fund.source ?? 'IRA', fiscal_year: fund.fiscal_year ?? year, appropriation: fund.appropriation ?? '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fund]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => (isNew ? api.post('/funds', v) : api.put(`/funds/${fund.id}`, v)), { success: isNew ? 'Fund added' : 'Fund updated' });
    if (res) { onOpenChange(false); onSaved(); }
  }

  return (
    <Dialog open={!!fund} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{isNew ? 'Add fund' : `Edit ${fund?.code}`}</DialogTitle>
            <DialogDescription>One appropriation for one fiscal year.</DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={['code', 'name', 'source', 'fiscal_year', 'appropriation']} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Code" htmlFor="f-code" required error={f.errors.code} hint="e.g. BDF-2026">
              <Input id="f-code" value={f.values.code ?? ''} onChange={(e) => f.set('code')(e.target.value.toUpperCase())} aria-invalid={!!f.errors.code} />
            </FormField>
            <FormField label="Fiscal year" htmlFor="f-year" required error={f.errors.fiscal_year}>
              <Input id="f-year" type="number" value={f.values.fiscal_year ?? ''} onChange={f.set('fiscal_year')} />
            </FormField>
          </div>
          <FormField label="Name" htmlFor="f-name" required error={f.errors.name}>
            <Input id="f-name" value={f.values.name ?? ''} onChange={f.set('name')} placeholder="Barangay Development Fund (20%)" aria-invalid={!!f.errors.name} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Source" htmlFor="f-src" required error={f.errors.source}>
              <Input id="f-src" list="sources" value={f.values.source ?? ''} onChange={f.set('source')} />
              <datalist id="sources"><option value="IRA" /><option value="Local Revenue" /><option value="Other" /></datalist>
            </FormField>
            <FormField label="Appropriation (₱)" htmlFor="f-amt" required error={f.errors.appropriation}>
              <Input id="f-amt" type="number" min="0" step="0.01" className="tabular" value={f.values.appropriation ?? ''} onChange={f.set('appropriation')} aria-invalid={!!f.errors.appropriation} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>{f.busy && <Loader2 className="animate-spin" />} {isNew ? 'Add fund' : 'Save changes'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

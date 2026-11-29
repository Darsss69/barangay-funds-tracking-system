import { Link } from 'react-router-dom';
import { ArrowLeft, FileSpreadsheet, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BarangaySeal } from '@/components/barangay-seal';
import { LoadError } from '@/components/table-states';
import { useAuth } from '@/lib/auth';
import { dateTime, peso } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Shell for every report: a toolbar (screen only) and a printable "paper"
 * with the barangay header, the content, and signature lines.
 */
export function ReportLayout({ title, period, filters, onCsv, loading, error, onRetry, children, landscape }) {
  const { meta, user } = useAuth();
  const s = meta?.signatories ?? {};

  return (
    <div className={cn('report-page', landscape && 'report-landscape')}>
      <div className="print-hide mb-4 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-2"><Link to="/reports"><ArrowLeft /> Reports</Link></Button>
        <div className="flex flex-1 flex-wrap items-center gap-2">{filters}</div>
        <Button variant="outline" onClick={onCsv} disabled={loading || !onCsv}><FileSpreadsheet /> Export CSV</Button>
        <Button onClick={() => window.print()} disabled={loading}><Printer /> Print</Button>
      </div>
      <LoadError error={error} onRetry={onRetry} />

      <article className="report-paper mx-auto rounded-lg border bg-white px-10 py-8 text-[13px] leading-relaxed text-black">
        {/* Header */}
        <header className="mb-6 flex items-center gap-4 border-b-2 border-black pb-4">
          <BarangaySeal className="size-16" />
          <div className="flex-1 text-center">
            <p className="text-xs uppercase tracking-wide">Republic of the Philippines</p>
            <p className="text-xs">{meta?.barangay?.location}</p>
            <p className="text-base font-bold uppercase">{meta?.barangay?.name}</p>
            <p className="text-xs">Office of the Barangay Treasurer</p>
          </div>
          <div className="size-16" aria-hidden />
        </header>
        <div className="mb-5 text-center">
          <h1 className="text-lg font-bold uppercase tracking-wide">{title}</h1>
          {period && <p className="text-sm">{period}</p>}
        </div>

        {loading ? <Skeleton className="h-64 w-full" /> : children}

        {/* Signatures */}
        <section className="report-signatures mt-12 grid grid-cols-3 gap-8 text-center text-xs">
          {[['Prepared by', s.prepared_by], ['Reviewed by', s.reviewed_by], ['Approved by', s.approved_by]].map(([label, who]) => (
            <div key={label}>
              <p className="mb-10 text-left">{label}:</p>
              <p className="border-t border-black pt-1 font-bold uppercase">{who?.name ?? ' '}</p>
              <p>{who?.position_title}</p>
            </div>
          ))}
        </section>
        <footer className="mt-8 border-t pt-2 text-[10px] text-neutral-600">
          Generated {dateTime(new Date().toISOString())} by {user?.name} · Barangay Funds Tracking System. Voided records are listed but not included in totals.
        </footer>
      </article>
    </div>
  );
}

/** Report table with print-friendly borders. */
export function RTable({ head, rows, foot, className, empty = 'No records for this period.' }) {
  return (
    <table className={cn('report-table w-full border-collapse', className)}>
      <thead>
        <tr>{head.map((h, i) => <th key={i} className={cn(h.right && 'text-right', h.className)}>{h.label ?? h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.length ? rows : (
          <tr><td colSpan={head.length} className="py-4 text-center italic text-neutral-500">{empty}</td></tr>
        )}
      </tbody>
      {foot && <tfoot>{foot}</tfoot>}
    </table>
  );
}

export const R = ({ children, className }) => <td className={cn('tabular text-right', className)}>{children}</td>;
export const P = ({ v, className }) => <R className={className}>{peso(v)}</R>;

/** Two-column summary box. */
export function SummaryGrid({ items }) {
  return (
    <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-1 rounded border border-neutral-400 p-3 sm:grid-cols-3">
      {items.map(([label, value, strong]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt>{label}</dt>
          <dd className={cn('tabular', strong && 'font-bold')}>{peso(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SectionTitle({ children }) {
  return <h2 className="mb-2 mt-6 text-sm font-bold uppercase">{children}</h2>;
}

import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * "Showing 21–40 of 57" with Previous / Next, under a paged table.
 * `meta` is Laravel's pagination meta. Hidden when everything fits on one page.
 *   <PaginationBar meta={data?.meta} page={page} onPage={(p) => setParam('page', String(p))} />
 */
export function PaginationBar({ meta, page, onPage }) {
  // A filter or the fiscal year changed and this page no longer exists: jump to the last one.
  const beyond = meta && meta.total > 0 && page > meta.last_page;
  useEffect(() => {
    if (beyond) onPage(meta.last_page);
  }, [beyond]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!meta || meta.last_page <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t px-4 py-2.5 text-sm text-muted-foreground">
      <span>Showing {meta.from}–{meta.to} of {meta.total}</span>
      <div className="flex items-center gap-1">
        <span className="mr-2 hidden sm:inline">Page {meta.current_page} of {meta.last_page}</span>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft /> Previous</Button>
        <Button variant="outline" size="sm" disabled={page >= meta.last_page} onClick={() => onPage(page + 1)}>Next <ChevronRight /></Button>
      </div>
    </div>
  );
}

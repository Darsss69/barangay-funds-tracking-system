import { useEffect, useState } from 'react';
import { Download, FileText, ImageOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * Receipts are private files: we download them with the sign-in token
 * and show them from a temporary in-memory URL.
 */
const cache = new Map();

export function useReceiptUrl(url) {
  const [state, setState] = useState({ src: url ? cache.get(url) : null, error: false });
  useEffect(() => {
    if (!url) return undefined;
    if (cache.has(url)) {
      setState({ src: cache.get(url), error: false });
      return undefined;
    }
    let alive = true;
    api.blobUrl(url)
      .then((src) => { cache.set(url, src); if (alive) setState({ src, error: false }); })
      .catch(() => alive && setState({ src: null, error: true }));
    return () => { alive = false; };
  }, [url]);
  return state;
}

/** Small square preview. Click to open. */
export function ReceiptThumb({ expense, className, onOpen }) {
  const d = expense.details ?? {};
  const isPdf = d.receipt_type === 'pdf';
  const { src, error } = useReceiptUrl(isPdf ? null : d.receipt_url);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
        className,
      )}
      aria-label={`Open receipt ${d.receipt_no ?? ''}`}
    >
      {isPdf ? (
        <FileText className="size-5 text-muted-foreground" />
      ) : error ? (
        <ImageOff className="size-5 text-muted-foreground" />
      ) : src ? (
        <img src={src} alt="" className="size-full object-cover object-top transition group-hover:scale-105" />
      ) : (
        <Skeleton className="size-full" />
      )}
    </button>
  );
}

/** Full receipt (image or PDF). Used in dialogs and on the audit screen. */
export function ReceiptView({ expense, className }) {
  const d = expense?.details ?? {};
  const { src, error } = useReceiptUrl(d.receipt_url);
  if (!expense) return null;
  if (error) return <p className="p-6 text-sm text-danger">The receipt file could not be loaded.</p>;
  if (!src) return <Skeleton className={cn('h-[60vh] w-full', className)} />;
  return d.receipt_type === 'pdf'
    ? <iframe title={`Receipt ${d.receipt_no}`} src={src} className={cn('h-[70vh] w-full rounded-md border bg-white', className)} />
    : <img src={src} alt={`Receipt ${d.receipt_no}`} className={cn('mx-auto max-h-[70vh] w-auto rounded-md border bg-white object-contain', className)} />;
}

export function ReceiptDialog({ expense, onOpenChange }) {
  const d = expense?.details ?? {};
  const { src } = useReceiptUrl(d.receipt_url);
  return (
    <Dialog open={!!expense} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Receipt {d.receipt_no}</DialogTitle>
          <DialogDescription>{d.item_description} · {d.supplier}</DialogDescription>
        </DialogHeader>
        <ReceiptView expense={expense} />
        {src && (
          <div className="flex justify-end">
            <Button variant="outline" asChild>
              <a href={src} download={`receipt-${d.receipt_no}.${d.receipt_type === 'pdf' ? 'pdf' : 'png'}`}>
                <Download /> Download
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

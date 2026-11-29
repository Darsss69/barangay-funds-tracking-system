import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const ACCEPT = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX = 5 * 1024 * 1024;

/** Drag-and-drop (or click) upload for one receipt: JPG, PNG, or PDF up to 5 MB. */
export function FileDrop({ file, onChange, error, id = 'receipt' }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [localError, setLocalError] = useState('');
  const preview = useMemo(() => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function pick(f) {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return setLocalError('Choose a JPG, PNG, or PDF file.');
    if (f.size > MAX) return setLocalError('The file is larger than 5 MB.');
    setLocalError('');
    onChange(f);
  }

  const message = localError || error;

  // Kept mounted the whole time so the browser keeps access to the chosen file.
  const hiddenInput = (
    <input
      ref={input} type="file" accept=".jpg,.jpeg,.png,.pdf" className="sr-only" tabIndex={-1} aria-hidden
      onChange={(e) => pick(e.target.files?.[0])}
    />
  );
  const remove = () => onChange(null);
  // When the form clears the file (removed or saved), clear the input too so the same file can be picked again.
  useEffect(() => {
    if (!file && input.current) input.current.value = '';
  }, [file]);

  return (
    <div>
      {hiddenInput}
      {file ? (
      <div className="flex items-center gap-3 rounded-md border bg-white p-2.5">
        {preview ? (
          <img src={preview} alt="" className="size-12 rounded border object-cover object-top" />
        ) : (
          <span className="flex size-12 items-center justify-center rounded border bg-muted"><FileText className="size-5 text-muted-foreground" /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
        </div>
        <button type="button" onClick={remove} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Remove file">
          <X className="size-4" />
        </button>
      </div>
      ) : (
      <button
        type="button"
        id={id}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
        className={cn(
          'flex w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed px-4 py-5 text-center outline-none transition focus-visible:ring-[3px] focus-visible:ring-ring/30',
          over ? 'border-primary bg-accent' : 'border-input bg-white hover:border-primary/60',
          message && 'border-danger',
        )}
        aria-invalid={!!message}
      >
        <UploadCloud className="size-6 text-muted-foreground" />
        <span className="text-sm"><span className="font-medium text-primary">Choose a file</span> or drag the receipt here</span>
        <span className="text-xs text-muted-foreground">Photo or PDF · JPG, PNG, PDF · up to 5 MB</span>
      </button>
      )}
      {message && <p className="mt-1.5 text-sm text-danger">{message}</p>}
    </div>
  );
}

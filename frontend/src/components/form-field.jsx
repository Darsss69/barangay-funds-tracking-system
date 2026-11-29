import { AlertCircle } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Labelled form field with hint text and an inline error (from Laravel validation). */
export function FormField({ label, htmlFor, hint, error, required, className, children }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <Label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
          {required && <span className="text-danger" aria-hidden> *</span>}
        </Label>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
      <FieldError>{error}</FieldError>
    </div>
  );
}

export function FieldError({ children }) {
  if (!children) return null;
  return (
    <p className="flex items-start gap-1.5 text-sm text-danger" role="alert">
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {children}
    </p>
  );
}

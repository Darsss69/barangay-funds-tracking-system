import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const DOT = { error: 'bg-danger', warning: 'bg-warning', info: 'bg-primary' };

/** "Waiting for you" summary with one action link per item. */
export function WaitingBanner({ messages = [], className }) {
  if (!messages.length) {
    return (
      <div className={cn('flex items-center gap-3 rounded-lg border bg-white px-5 py-4', className)}>
        <CheckCircle2 className="size-5 text-success" />
        <p className="text-sm"><span className="font-medium">You're all caught up.</span> <span className="text-muted-foreground">Nothing is waiting for you right now.</span></p>
      </div>
    );
  }
  const urgent = messages.some((m) => m.tone === 'error');
  return (
    <section className={cn('rounded-lg border bg-white', urgent ? 'border-l-4 border-l-danger' : 'border-l-4 border-l-primary', className)} aria-label="Waiting for you">
      <div className="flex items-center gap-2 border-b px-5 py-3">
        <BellRing className={cn('size-4', urgent ? 'text-danger' : 'text-primary')} />
        <h2 className="text-sm font-semibold">Waiting for you</h2>
        <span className="rounded-full bg-muted px-2 text-xs font-medium text-muted-foreground">{messages.length}</span>
      </div>
      <ul className="divide-y">
        {messages.map((m) => (
          <li key={m.text} className="flex items-center gap-3 px-5 py-2.5">
            <span className={cn('size-2 shrink-0 rounded-full', DOT[m.tone] ?? DOT.info)} aria-hidden />
            <span className="flex-1 text-sm">{m.text}</span>
            {m.link && (
              <Button variant="ghost" size="sm" asChild className="text-primary">
                <Link to={m.link}>Open <ArrowRight /></Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

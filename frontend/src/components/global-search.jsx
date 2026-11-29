import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, HandCoins, Loader2, Search } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { StatusBadge } from '@/components/status-badge';
import { api } from '@/lib/api';

/** Top-bar search: find a project or cash advance by code or name. Press "/" to focus. */
export function GlobalSearch() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState({ projects: [], allocations: [] });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults({ projects: [], allocations: [] });
      return;
    }
    setBusy(true);
    const t = setTimeout(() => {
      api.get('/search', { q: q.trim() }).then(setResults).catch(() => {}).finally(() => setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  function go(path) {
    setOpen(false);
    setQ('');
    navigate(path);
  }

  const hasResults = results.projects.length + results.allocations.length > 0;

  return (
    <Popover open={open && q.trim().length >= 2} onOpenChange={setOpen}>
      <Command shouldFilter={false} className="w-auto overflow-visible bg-transparent">
        <PopoverAnchor asChild>
          <div className="relative w-56 lg:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
              placeholder="Search project or code…"
              aria-label="Search projects and cash advances"
              className="h-9 w-full rounded-md border border-input bg-white pl-8 pr-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
            />
            {busy ? (
              <Loader2 className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 text-[10px] text-muted-foreground">/</kbd>
            )}
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] min-w-80 p-0 shadow-md"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <CommandList>
            {!busy && !hasResults && <CommandEmpty>No project or cash advance matches “{q}”.</CommandEmpty>}
            {results.projects.length > 0 && (
              <CommandGroup heading="Projects">
                {results.projects.map((p) => (
                  <CommandItem key={'p' + p.id} value={'p' + p.id} onSelect={() => go(`/projects/${p.id}`)}>
                    <FolderKanban className="text-muted-foreground" />
                    <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground">{p.code}</span>
                    <span className="truncate">{p.name}</span>
                    <StatusBadge status={p.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.allocations.length > 0 && (
              <CommandGroup heading="Cash advances">
                {results.allocations.map((a) => (
                  <CommandItem key={'a' + a.id} value={'a' + a.id} onSelect={() => go(`/cash-advances/${a.id}`)}>
                    <HandCoins className="text-muted-foreground" />
                    <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground">{a.code}</span>
                    <span className="truncate">{a.custodian} · {a.purpose}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </PopoverContent>
      </Command>
    </Popover>
  );
}

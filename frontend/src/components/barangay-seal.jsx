import { cn } from '@/lib/utils';

/** Simple placeholder seal: gold ring (the only place gold is used), blue field, town-hall mark. */
export function BarangaySeal({ className }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('size-10 shrink-0', className)} role="img" aria-label="Barangay seal">
      <circle cx="24" cy="24" r="23" fill="var(--gold)" />
      <circle cx="24" cy="24" r="19.5" fill="#fff" />
      <circle cx="24" cy="24" r="17" fill="var(--primary)" />
      {/* building: roof, columns, base */}
      <path d="M14 21 24 14.5 34 21Z" fill="#fff" />
      <rect x="15.5" y="22.5" width="17" height="1.6" fill="#fff" />
      {[17, 21.2, 25.4, 29.6].map((x) => (
        <rect key={x} x={x} y="24.8" width="1.9" height="6.6" fill="#fff" />
      ))}
      <rect x="14.5" y="32" width="19" height="1.8" fill="#fff" />
      <circle cx="24" cy="10.2" r="1.3" fill="var(--gold)" />
    </svg>
  );
}

/**
 * Anasa wordmark: the name over a run/walk rhythm (lime = run, orange = walk),
 * which is how the method works.
 */
export function Logo({ size = 22 }: { size?: number }) {
  const w = size * 3.1;
  return (
    <span className="inline-flex flex-col items-start gap-[3px]" aria-label="Anasa">
      <span className="font-extrabold leading-none tracking-[-0.03em] text-foreground" style={{ fontSize: size }}>anasa</span>
      <svg width={w} height={size * 0.2} viewBox="0 0 150 8" aria-hidden>
        <rect x="0" width="40" height="8" rx="4" fill="var(--primary)" />
        <rect x="48" width="14" height="8" rx="4" fill="var(--accent)" />
        <rect x="70" width="40" height="8" rx="4" fill="var(--primary)" />
        <rect x="118" width="14" height="8" rx="4" fill="var(--accent)" />
      </svg>
    </span>
  );
}

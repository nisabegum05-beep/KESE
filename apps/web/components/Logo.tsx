/**
 * KESE mark: a flat, geometric pouch in two colours (copper body, navy neck) with a single-stroke
 * drawstring knot. No illustration, no figure.
 */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="logo-mark">
      <path d="M17 7h14l-3 10H20z" fill="var(--navy)" />
      <path d="M19 17h10l11 13-6 13H14L8 30z" fill="var(--copper)" />
      <path d="M24 33l-4-4 4-4 4 4z" fill="var(--cream)" />
      <path d="M13 18.5c7-3 15-3 22 0M24 17.5c-2 4-6 5-8 9" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

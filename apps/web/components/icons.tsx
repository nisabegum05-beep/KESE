/** Lantern (fener): the keeper's icon. */
export function LanternIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M9.5 3.5a2.5 2.5 0 0 1 5 0" />
      <path d="M7.5 6h9l-1.2 2.5H8.7z" />
      <rect x="8" y="8.5" width="8" height="10" rx="1.2" />
      <path d="M12 11.5c1.3 1.4 1.3 3 0 4.2-1.3-1.2-1.3-2.8 0-4.2z" fill="currentColor" stroke="none" />
      <path d="M7 18.5h10l-1 2H8z" />
    </svg>
  );
}

/** Hand: a person pressing the button (manual call). */
export function HandIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 10V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 10.5V6a1.5 1.5 0 0 1 3 0v7.5c0 4-2.5 7-6.5 7-2.5 0-3.8-1.2-5.2-3.2L3.6 14.6a1.5 1.5 0 0 1 2.4-1.8L8 15" />
    </svg>
  );
}

/** Thin geometric kilim band (repeating diamonds). Decorative only, top and bottom of the page. */
export function KilimBand() {
  return <div className="kilim" aria-hidden="true" />;
}

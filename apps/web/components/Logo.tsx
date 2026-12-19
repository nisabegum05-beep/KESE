/** Small KESE mark: a drawstring pouch in copper. Static, hoisted outside components. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M17 13c2 2 12 2 14 0l-2 5H19z" fill="#d08a4e" />
      <path d="M19 18h10c6 4 11 11 11 17 0 6-5 9-16 9S8 41 8 35c0-6 5-13 11-17z" fill="#b87333" />
      <path d="M18 18c3 1.5 9 1.5 12 0" stroke="#f3e6d0" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="31.5" cy="19" r="2" fill="#f3e6d0" />
    </svg>
  );
}

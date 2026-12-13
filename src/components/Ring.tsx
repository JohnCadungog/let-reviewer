export function Ring({ value, color, size = 44, label }: { value: number; color: string; size?: number; label?: string }) {
  const r = 18
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" role="img" aria-label={label ?? `${Math.round(value * 100)}% done`} className="ring">
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="5" />
      <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} transform="rotate(-90 22 22)" />
      <text x="22" y="26" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">{Math.round(value * 100)}</text>
    </svg>
  )
}

export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < n ? 'on' : ''} aria-hidden="true">★</span>
      ))}
    </span>
  )
}

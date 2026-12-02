// Jednoduché ikonky pozic (vlastní kresba)
export function PositionIcon({ pos, className = "h-3.5 w-3.5" }: { pos: string; className?: string }) {
  const c = "currentColor";
  switch (pos) {
    case "TOP":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <path d="M2 2h10l-3 3H5v4l-3 3V2Z" fill={c} />
          <rect x="7" y="7" width="7" height="7" rx="1" fill={c} opacity=".35" />
        </svg>
      );
    case "JUNGLE":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <path d="M8 1c1.5 3 4 4.5 4 8a4 4 0 0 1-8 0c0-3.5 2.5-5 4-8Z" fill={c} opacity=".9" />
          <path d="M8 6v9" stroke="#0b0b0d" strokeWidth="1.2" />
        </svg>
      );
    case "MID":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <path d="M2 11 11 2h3v3l-9 9H2v-3Z" fill={c} />
          <rect x="2" y="2" width="4" height="4" rx="1" fill={c} opacity=".35" />
          <rect x="10" y="10" width="4" height="4" rx="1" fill={c} opacity=".35" />
        </svg>
      );
    case "ADC":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <path d="M14 14H4l3-3h4V7l3-3v10Z" fill={c} />
          <rect x="2" y="2" width="7" height="7" rx="1" fill={c} opacity=".35" />
        </svg>
      );
    case "SUPPORT":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <path d="M8 3 10 6h4l-3 3 1 5-4-2.5L4 14l1-5-3-3h4l2-3Z" fill={c} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden>
          <circle cx="8" cy="8" r="5" fill="none" stroke={c} strokeWidth="1.5" />
        </svg>
      );
  }
}

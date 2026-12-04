export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill={light ? '#ffffff' : '#0B2D6B'} />
        <path d="M9 21c0-6 4-11 13-12-1 9-6 13-12 13" fill="none" stroke="#F4B400" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M10 22l7-7" stroke={light ? '#0071e4' : '#b5e0ea'} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
        Nutri<span className="text-royal">Track</span>
      </span>
    </span>
  );
}

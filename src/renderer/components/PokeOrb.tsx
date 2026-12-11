interface PokeOrbProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'live' | 'warn' | 'critical' | 'lilac' | 'neutral';
  className?: string;
}

const SIZE_MAP = {
  sm: { shell: 'w-5 h-5', ring: 'w-2 h-2', led: 'w-1 h-1' },
  md: { shell: 'w-10 h-10', ring: 'w-3.5 h-3.5', led: 'w-1.5 h-1.5' },
  lg: { shell: 'w-12 h-12', ring: 'w-4 h-4', led: 'w-2 h-2' }
};

const LED_MAP = {
  live: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.85)]',
  warn: 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.85)]',
  critical: 'bg-[#e3350d] shadow-[0_0_8px_rgba(227,53,13,0.9)] animate-pulse',
  lilac: 'bg-[#9b4bdb] shadow-[0_0_8px_rgba(155,75,219,0.9)]',
  neutral: 'bg-[#8a8a85]'
};

export function PokeOrb({ size = 'md', tone = 'live', className = '' }: PokeOrbProps) {
  const s = SIZE_MAP[size];
  return (
    <div
      aria-hidden="true"
      className={`poke-orb-shell flex items-center justify-center shrink-0 ${s.shell} ${className}`}
    >
      <div
        className={`relative z-10 rounded-full bg-white border border-[#161615]/80 flex items-center justify-center shadow-xs ${s.ring}`}
      >
        <span className={`rounded-full ${s.led} ${LED_MAP[tone]}`} />
      </div>
    </div>
  );
}

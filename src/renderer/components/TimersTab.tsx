import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCountdown, getUpcomingResets } from '../../core/wiki/timers';

function formatBrtNow(now: Date): string {
  const brt = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(brt.getUTCHours())}:${pad(brt.getUTCMinutes())}:${pad(brt.getUTCSeconds())} BRT`;
}

export function TimersTab() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const resets = getUpcomingResets(now);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-rule">
        <span className="text-subtle">Horário oficial do servidor</span>
        <span className="font-mono-num font-medium text-ink px-2.5 py-0.5 rounded-full bg-wash border border-soft">
          {formatBrtNow(now)}
        </span>
      </div>

      <div className="mat-card p-3">
        <div className="inner-sheet rounded-2xl divide-y divide-[var(--color-rule)]">
          {resets.map((r) => (
            <div key={r.id} className="px-3.5 py-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink leading-snug">{r.label}</span>
                <span
                  className="font-mono-num text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0"
                  style={
                    r.isUrgent
                      ? { backgroundColor: 'var(--color-poke-soft)', color: 'var(--color-poke)' }
                      : { backgroundColor: 'var(--color-wash)', color: 'var(--color-ink)' }
                  }
                >
                  {formatCountdown(r.remainingMs)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-subtle">
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {r.scheduleLabel}
                </span>
                {r.statusNote && (
                  <span style={{ color: 'var(--color-lilac-ink)' }} className="truncate">
                    {r.statusNote}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

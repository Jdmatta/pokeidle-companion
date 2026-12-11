import { CalendarClock, Clock } from 'lucide-react';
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
    <div className="space-y-3 text-xs">
      <div className="rounded-xl bg-gradient-to-r from-violet-600/20 to-[#131326] border border-violet-400/30 px-3.5 py-2.5 flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-semibold text-violet-200">
          <CalendarClock className="w-4 h-4 text-violet-300" aria-hidden="true" />
          Horário do Servidor
        </span>
        <span className="font-mono-num text-xs font-bold text-white">{formatBrtNow(now)}</span>
      </div>

      <div className="space-y-2">
        {resets.map((r) => (
          <div
            key={r.id}
            className={`rounded-xl border p-3.5 space-y-1.5 transition-colors ${
              r.isUrgent
                ? 'bg-amber-500/12 border-amber-400/45'
                : 'bg-[#131326] border-white/[0.08]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white leading-snug">{r.label}</span>
              <span
                className={`font-mono-num text-xs font-bold shrink-0 px-2 py-0.5 rounded-md ${
                  r.isUrgent
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {formatCountdown(r.remainingMs)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="flex items-center gap-1 shrink-0">
                <Clock className="w-3 h-3" aria-hidden="true" />
                {r.scheduleLabel}
              </span>
              {r.statusNote && <span className="text-sky-300 truncate">{r.statusNote}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

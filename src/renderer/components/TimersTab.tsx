import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCountdown, getUpcomingResets } from '../../core/wiki/timers';

export function TimersTab() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const resets = getUpcomingResets(now);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="text-[11px] text-slate-400 px-1">
        Horários oficiais de Brasília (BRT / UTC-3) sincronizados com a Wiki.
      </div>

      {resets.map((r) => (
        <div
          key={r.id}
          className={`rounded-xl border p-3 flex flex-col gap-1 ${
            r.isUrgent
              ? 'bg-amber-500/10 border-amber-500/40'
              : 'bg-[#131a26] border-[#233047]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white">{r.label}</span>
            <span
              className={`font-mono font-bold ${
                r.isUrgent ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {formatCountdown(r.remainingMs)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {r.scheduleLabel}
            </span>
            {r.statusNote && <span className="text-sky-300">{r.statusNote}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

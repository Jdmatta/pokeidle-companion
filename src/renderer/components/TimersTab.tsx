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
      <div className="flex items-center justify-between pb-3 border-b border-[#ebebe7]">
        <span className="text-[#8a8a85]">Horário oficial do servidor</span>
        <span className="font-mono-num font-medium text-[#161615] px-2.5 py-0.5 rounded-full bg-[#f5f5f2] border border-black/[0.06]">
          {formatBrtNow(now)}
        </span>
      </div>

      <div className="mat-card p-3">
        <div className="rounded-2xl bg-white border border-black/[0.05] divide-y divide-[#ebebe7]">
          {resets.map((r) => (
            <div key={r.id} className="px-3.5 py-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#161615] leading-snug">{r.label}</span>
                <span
                  className={`font-mono-num text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                    r.isUrgent
                      ? 'bg-[#fef1ee] text-[#e3350d]'
                      : 'bg-[#f5f5f2] text-[#161615]'
                  }`}
                >
                  {formatCountdown(r.remainingMs)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[#8a8a85]">
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {r.scheduleLabel}
                </span>
                {r.statusNote && <span className="text-[#8b3dcc] truncate">{r.statusNote}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

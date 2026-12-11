import { ResetTimerInfo } from '../types';

const BRT_OFFSET_MS = -3 * 60 * 60 * 1000;

function toBrtWallClock(now: Date): Date {
  return new Date(now.getTime() + BRT_OFFSET_MS);
}

function nextDailyBrt(now: Date, hour: number, minute: number): number {
  const brt = toBrtWallClock(now);
  const target = Date.UTC(
    brt.getUTCFullYear(),
    brt.getUTCMonth(),
    brt.getUTCDate(),
    hour,
    minute,
    0,
    0
  );
  let remaining = target - brt.getTime();
  if (remaining <= 0) {
    remaining += 24 * 60 * 60 * 1000;
  }
  return remaining;
}

function nextWeeklyBrt(now: Date, targetDayOfWeek: number, hour: number, minute: number): number {
  const brt = toBrtWallClock(now);
  const currentDay = brt.getUTCDay();
  let daysAhead = (targetDayOfWeek - currentDay + 7) % 7;
  const target = Date.UTC(
    brt.getUTCFullYear(),
    brt.getUTCMonth(),
    brt.getUTCDate() + daysAhead,
    hour,
    minute,
    0,
    0
  );
  let remaining = target - brt.getTime();
  if (remaining <= 0) {
    remaining += 7 * 24 * 60 * 60 * 1000;
  }
  return remaining;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m`;
  }
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export function getUpcomingResets(now: Date = new Date()): ResetTimerInfo[] {
  const daily00 = nextDailyBrt(now, 0, 0);
  const daily18 = nextDailyBrt(now, 18, 0);
  const showdownWed = nextWeeklyBrt(now, 3, 20, 0);
  const weeklySat = nextWeeklyBrt(now, 6, 23, 59);

  // Raid Gigantamax: Inscrição de terça 12:00 até segunda 16:00 BRT; batalha segunda 20:00 BRT
  const brt = toBrtWallClock(now);
  const day = brt.getUTCDay();
  const hour = brt.getUTCHours();
  const isRegistrationOpen =
    day === 3 ||
    day === 4 ||
    day === 5 ||
    day === 6 ||
    day === 0 ||
    (day === 2 && hour >= 12) ||
    (day === 1 && hour < 16);

  const raidRemaining = isRegistrationOpen
    ? nextWeeklyBrt(now, 1, 16, 0)
    : day === 1 && hour >= 16 && hour < 20
      ? nextWeeklyBrt(now, 1, 20, 0)
      : nextWeeklyBrt(now, 2, 12, 0);

  const raidNote = isRegistrationOpen
    ? 'Inscrição aberta (1 Boss Token até Seg 16h)'
    : day === 1 && hour >= 16 && hour < 20
      ? 'Batalha hoje às 20:00 BRT'
      : 'Próxima inscrição Ter 12:00 BRT';

  return [
    {
      id: 'daily-18',
      label: 'Dia Sazonal · Prey · Bosses · Torre',
      scheduleLabel: 'Diário 18:00 BRT',
      remainingMs: daily18,
      isUrgent: daily18 <= 30 * 60 * 1000
    },
    {
      id: 'daily-00',
      label: 'Passe de Batalha',
      scheduleLabel: 'Diário 00:00 BRT',
      remainingMs: daily00,
      isUrgent: daily00 <= 30 * 60 * 1000
    },
    {
      id: 'weekly-showdown',
      label: 'Showdown (trava equipe)',
      scheduleLabel: 'Quarta 20:00 BRT',
      remainingMs: showdownWed,
      isUrgent: showdownWed <= 60 * 60 * 1000
    },
    {
      id: 'weekly-saturday',
      label: 'PvP · Top Catch · Torre (semanal)',
      scheduleLabel: 'Sábado 23:59 BRT',
      remainingMs: weeklySat,
      isUrgent: weeklySat <= 60 * 60 * 1000
    },
    {
      id: 'weekly-raid',
      label: 'Raid Gigantamax',
      scheduleLabel: 'Seg 20:00 BRT',
      remainingMs: raidRemaining,
      isUrgent: raidRemaining <= 60 * 60 * 1000,
      statusNote: raidNote
    }
  ];
}

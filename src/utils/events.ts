// Christmas Event Configuration (ends on January 1 at 00:00:00)
export const CHRISTMAS_EVENT_END_MS = new Date(2027, 0, 1, 0, 0, 0).getTime();

export interface ChristmasCountdownInfo {
  active: boolean;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  shortLabel: string;
}

export function isChristmasEventActive(nowMs = Date.now()): boolean {
  return nowMs < CHRISTMAS_EVENT_END_MS;
}

export function getChristmasCountdown(nowMs = Date.now()): ChristmasCountdownInfo {
  const remainingMs = Math.max(0, CHRISTMAS_EVENT_END_MS - nowMs);
  const active = remainingMs > 0;

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  const shortLabel = active
    ? days > 0
      ? `${days} يوم · ${hh}:${mm}:${ss}`
      : `${hh}:${mm}:${ss}`
    : 'انتهى الحدث';

  return {
    active,
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
    shortLabel,
  };
}

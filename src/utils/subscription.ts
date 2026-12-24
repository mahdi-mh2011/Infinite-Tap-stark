export type SubscriptionDurationKey = 'week' | 'month' | 'quarter' | 'unlimited';

export const AUTO_TAP_CLICKS_PER_SECOND = 5;

export const SUBSCRIPTION_DURATION_MS: Record<Exclude<SubscriptionDurationKey, 'unlimited'>, number> = {
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
  quarter: 90 * 24 * 60 * 60 * 1000,
};

export interface AutoTapSubscriptionInfo {
  status: 'none' | 'active_timed' | 'active_unlimited' | 'expired';
  isActive: boolean;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formattedShort: string;
  expiryDateLabel: string | null;
}

export function computeExpiryFromDuration(
  duration: SubscriptionDurationKey,
  currentExpiresAt?: number | null,
  nowMs: number = Date.now()
): number | null {
  if (duration === 'unlimited') return null;
  const baseMs =
    typeof currentExpiresAt === 'number' && Number.isFinite(currentExpiresAt) && currentExpiresAt > nowMs
      ? currentExpiresAt
      : nowMs;
  return baseMs + SUBSCRIPTION_DURATION_MS[duration];
}

export function getAutoTapSubscriptionInfo(
  autoTapEnabled: boolean | undefined,
  autoTapExpiresAt: number | null | undefined,
  nowMs: number = Date.now()
): AutoTapSubscriptionInfo {
  if (!autoTapEnabled) {
    return {
      status: 'none',
      isActive: false,
      remainingMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedShort: 'غير مفعّل',
      expiryDateLabel: null,
    };
  }

  const hasExpiry =
    typeof autoTapExpiresAt === 'number' && Number.isFinite(autoTapExpiresAt) && autoTapExpiresAt > 0;

  if (!hasExpiry) {
    return {
      status: 'active_unlimited',
      isActive: true,
      remainingMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedShort: 'مفتوح',
      expiryDateLabel: null,
    };
  }

  const remainingMs = Math.max(0, autoTapExpiresAt - nowMs);
  const expiryDateLabel = new Date(autoTapExpiresAt).toLocaleString('ar-IQ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (remainingMs <= 0) {
    return {
      status: 'expired',
      isActive: false,
      remainingMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedShort: 'منتهي',
      expiryDateLabel,
    };
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let formattedShort: string;
  if (days > 0) {
    formattedShort = `${days}ي ${hours}س`;
  } else if (hours > 0) {
    formattedShort = `${hours}س ${minutes}د`;
  } else {
    formattedShort = `${minutes}د ${seconds}ث`;
  }

  return {
    status: 'active_timed',
    isActive: true,
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
    formattedShort,
    expiryDateLabel,
  };
}

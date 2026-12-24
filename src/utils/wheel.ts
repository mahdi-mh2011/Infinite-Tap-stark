export const WHEEL_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const WHEEL_STORAGE_KEY_PREFIX = 'infinite_tap_lucky_wheel_v1_';

export type WheelRewardType = 'points' | 'cash' | 'boost';

export interface WheelSlice {
  id: string;
  labelShort: string;
  labelFull: string;
  type: WheelRewardType;
  amount: number; // points amount, cash $, or tap multiplier (e.g. 2, 3, 5)
  durationSec?: number; // only for 'boost'
  color: string;
  textColor: string;
  weight: number;
}

// 8 balanced, clearly labeled slices covering Points, Cash, and Seconds/Minutes Tap Boosts
export const WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'pts_500',
    labelShort: '500 نقطة',
    labelFull: '+500 نقطة فوراً',
    type: 'points',
    amount: 500,
    color: '#FDE68A',
    textColor: '#78350F',
    weight: 22,
  },
  {
    id: 'boost_x2_2m',
    labelShort: '×2 (دقيقتين)',
    labelFull: 'قوة ×2 لكل نقرة لمدة دقيقتين',
    type: 'boost',
    amount: 2,
    durationSec: 120,
    color: '#C7D2FE',
    textColor: '#1E1B4B',
    weight: 16,
  },
  {
    id: 'cash_25',
    labelShort: '$25 كاش',
    labelFull: '+$25 دولار كاش',
    type: 'cash',
    amount: 25,
    color: '#A7F3D0',
    textColor: '#064E3B',
    weight: 20,
  },
  {
    id: 'pts_2500',
    labelShort: '2,500 نقطة',
    labelFull: '+2,500 نقطة فوراً',
    type: 'points',
    amount: 2500,
    color: '#FDBA74',
    textColor: '#7C2D12',
    weight: 14,
  },
  {
    id: 'boost_x3_45s',
    labelShort: '×3 (45 ث)',
    labelFull: 'قوة ×3 لكل نقرة لمدة 45 ثانية',
    type: 'boost',
    amount: 3,
    durationSec: 45,
    color: '#BAE6FD',
    textColor: '#0C4A6E',
    weight: 11,
  },
  {
    id: 'cash_100',
    labelShort: '$100 كاش',
    labelFull: '+$100 دولار كاش',
    type: 'cash',
    amount: 100,
    color: '#6EE7B7',
    textColor: '#064E3B',
    weight: 9,
  },
  {
    id: 'boost_x5_25s',
    labelShort: '×5 (25 ث)',
    labelFull: 'قوة خارقة ×5 لكل نقرة لمدة 25 ثانية',
    type: 'boost',
    amount: 5,
    durationSec: 25,
    color: '#E9D5FF',
    textColor: '#3B0764',
    weight: 5,
  },
  {
    id: 'cash_350',
    labelShort: '$350 كاش',
    labelFull: 'الجائزة الكبرى: +$350 كاش',
    type: 'cash',
    amount: 350,
    color: '#FBBF24',
    textColor: '#451A03',
    weight: 3,
  },
];

export interface WheelLocalState {
  lastSpinAt: number;
  boostMultiplier: number;
  boostExpiresAt: number;
}

export function getWheelStorageKey(uid: string | null | undefined): string {
  return `${WHEEL_STORAGE_KEY_PREFIX}${uid || 'guest'}`;
}

export function loadWheelState(uid: string | null | undefined): WheelLocalState {
  try {
    const raw = localStorage.getItem(getWheelStorageKey(uid));
    if (!raw) return { lastSpinAt: 0, boostMultiplier: 1, boostExpiresAt: 0 };
    const parsed = JSON.parse(raw) as Partial<WheelLocalState>;
    return {
      lastSpinAt:
        typeof parsed.lastSpinAt === 'number' && Number.isFinite(parsed.lastSpinAt)
          ? parsed.lastSpinAt
          : 0,
      boostMultiplier:
        typeof parsed.boostMultiplier === 'number' && parsed.boostMultiplier >= 1
          ? parsed.boostMultiplier
          : 1,
      boostExpiresAt:
        typeof parsed.boostExpiresAt === 'number' && Number.isFinite(parsed.boostExpiresAt)
          ? parsed.boostExpiresAt
          : 0,
    };
  } catch {
    return { lastSpinAt: 0, boostMultiplier: 1, boostExpiresAt: 0 };
  }
}

export function saveWheelState(uid: string | null | undefined, state: WheelLocalState): void {
  try {
    localStorage.setItem(getWheelStorageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function pickWeightedSliceIndex(): number {
  const totalWeight = WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < WHEEL_SLICES.length; i += 1) {
    r -= WHEEL_SLICES[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

export function formatCountdownMMSS(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

import { PetRarity } from '../types';

export interface LeagueInfo {
  id: string;
  name: string;
  minLevel: number;
  badge: string;
  ratingLabel: string;
  stars: number;
  color: string;
  pillBg: string;
  pillText: string;
  border: string;
}

export const LEVEL_LEAGUES: LeagueInfo[] = [
  {
    id: 'bronze',
    name: 'برونز',
    minLevel: 1,
    badge: '🥉',
    ratingLabel: 'مبتدئ',
    stars: 1,
    color: 'text-amber-800 bg-amber-100 border border-amber-400',
    pillBg: 'bg-amber-100',
    pillText: 'text-amber-900',
    border: 'border-amber-400',
  },
  {
    id: 'silver',
    name: 'فضة',
    minLevel: 3,
    badge: '🥈',
    ratingLabel: 'نشط',
    stars: 2,
    color: 'text-slate-700 bg-slate-200 border border-slate-400',
    pillBg: 'bg-slate-200',
    pillText: 'text-slate-800',
    border: 'border-slate-400',
  },
  {
    id: 'gold',
    name: 'ذهب',
    minLevel: 6,
    badge: '🥇',
    ratingLabel: 'محترف',
    stars: 3,
    color: 'text-yellow-900 bg-yellow-300 border border-yellow-500',
    pillBg: 'bg-yellow-200',
    pillText: 'text-yellow-950',
    border: 'border-yellow-500',
  },
  {
    id: 'diamond',
    name: 'ألماسي',
    minLevel: 10,
    badge: '💎',
    ratingLabel: 'خبير',
    stars: 4,
    color: 'text-sky-900 bg-sky-200 border border-sky-400',
    pillBg: 'bg-sky-200',
    pillText: 'text-sky-950',
    border: 'border-sky-400',
  },
  {
    id: 'mythic',
    name: 'أسطوري STARK',
    minLevel: 15,
    badge: '👑',
    ratingLabel: 'أسطورة',
    stars: 5,
    color: 'text-purple-900 bg-purple-200 border border-purple-400',
    pillBg: 'bg-purple-200',
    pillText: 'text-purple-950',
    border: 'border-purple-400',
  },
];

export function getLeagueForLevel(level: number): LeagueInfo {
  for (let i = LEVEL_LEAGUES.length - 1; i >= 0; i--) {
    if (level >= LEVEL_LEAGUES[i].minLevel) return LEVEL_LEAGUES[i];
  }
  return LEVEL_LEAGUES[0];
}

export const PET_SLOT_UNLOCK_LEVELS = [1, 2, 4, 7] as const;
export const MAX_PET_SLOTS = PET_SLOT_UNLOCK_LEVELS.length; // 4

export function getUnlockedPetSlots(level: number): number {
  return PET_SLOT_UNLOCK_LEVELS.filter((reqLv) => level >= reqLv).length;
}

export interface LevelInfo {
  level: number;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  pointsIntoLevel: number;
  pointsNeeded: number;
  activeEggId: PetRarity;
  league: LeagueInfo;
  unlockedPetSlots: number;
}

// Ultra-hard progression curve (takes serious grinding to reach each new level & league!)
const LEVEL_THRESHOLDS = [
  0,              // Lv.1  -> Bronze  ($10 Common Box)
  50_000,         // Lv.2
  250_000,        // Lv.3  -> Silver  ($50 Rare Box)
  750_000,        // Lv.4
  2_000_000,      // Lv.5
  5_000_000,      // Lv.6  -> Gold    ($500 Rare Heroes Box)
  12_000_000,     // Lv.7
  25_000_000,     // Lv.8
  50_000_000,     // Lv.9
  100_000_000,    // Lv.10 -> Diamond ($2,000 Minecraft Box)
  180_000_000,    // Lv.11
  300_000_000,    // Lv.12
  480_000_000,    // Lv.13
  720_000_000,    // Lv.14
  1_000_000_000,  // Lv.15 -> STARK Mythic (1 Billion!)
];

const EXTRA_LEVEL_STEP = 350_000_000;

export function getActiveEggIdForLevel(level: number): PetRarity {
  if (level >= 25) return 'anime';
  if (level >= 10) return 'minecraft';
  if (level >= 6) return 'mythic';
  if (level >= 3) return 'rare';
  return 'common';
}

export function getLevelInfo(totalPointsEarned: number): LevelInfo {
  const pts = Math.max(0, Math.floor(totalPointsEarned));
  const maxDefinedLevel = LEVEL_THRESHOLDS.length;
  const maxDefinedThreshold = LEVEL_THRESHOLDS[maxDefinedLevel - 1];

  let level = 1;
  let currentThreshold = 0;
  let nextThreshold = LEVEL_THRESHOLDS[1];

  if (pts >= maxDefinedThreshold) {
    const extraLevels = Math.floor((pts - maxDefinedThreshold) / EXTRA_LEVEL_STEP);
    level = maxDefinedLevel + extraLevels;
    currentThreshold = maxDefinedThreshold + extraLevels * EXTRA_LEVEL_STEP;
    nextThreshold = currentThreshold + EXTRA_LEVEL_STEP;
  } else {
    for (let i = maxDefinedLevel - 1; i >= 0; i--) {
      if (pts >= LEVEL_THRESHOLDS[i]) {
        level = i + 1;
        currentThreshold = LEVEL_THRESHOLDS[i];
        nextThreshold = LEVEL_THRESHOLDS[i + 1];
        break;
      }
    }
  }

  const pointsNeeded = Math.max(1, nextThreshold - currentThreshold);
  const pointsIntoLevel = Math.max(0, pts - currentThreshold);
  const progressPercent = Math.min(100, Math.round((pointsIntoLevel / pointsNeeded) * 100));

  return {
    level,
    currentThreshold,
    nextThreshold,
    progressPercent,
    pointsIntoLevel,
    pointsNeeded,
    activeEggId: getActiveEggIdForLevel(level),
    league: getLeagueForLevel(level),
    unlockedPetSlots: getUnlockedPetSlots(level),
  };
}

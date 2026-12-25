export type PetRarity =
  | 'common'
  | 'rare'
  | 'epic'
  | 'mythic'
  | 'minecraft'
  | 'minecraft_pro'
  | 'anime'
  | 'christmas';

export interface PetDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  rarity: PetRarity;
  tapMultiplier: number; // e.g. 1.2 to 250.0
  cpsBonus: number;
  description: string;
  emoji: string;
  fluent3dUrl: string;
  storeOnly?: boolean;
}

export interface PetInstance {
  instanceId: string;
  petId: string;
  isGolden?: boolean; // Fusion Lab golden version (×3 power)
  obtainedAt: number;
}

export interface EggTier {
  id: PetRarity;
  nameAr: string;
  nameEn: string;
  priceCash: number;
  pricePoints: number;
  requiredLevel?: number;
  eventOnly?: boolean;
  color: string;
  borderColor: string;
  glowColor: string;
  dropRates: {
    common: number;
    rare: number;
    epic: number;
    mythic: number;
    minecraft?: number;
    minecraft_pro?: number;
    anime?: number;
    christmas?: number;
  };
}

export interface UserAccount {
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  isAdmin: boolean;
  createdAt: number;
}

export interface QuestItem {
  id: string;
  title: string;
  rewardType: 'points' | 'cash';
  rewardAmount: number;
  targetCount: number;
  currentCount: number;
  completed: boolean;
}

export interface PlayerStats {
  points: number;
  totalPointsEarned: number;
  cash: number;
  pets: PetInstance[];
  equippedPetIds: string[]; // up to 4 instance IDs (unlocked by player level)
  autoTapEnabled?: boolean; // granted by admin or Infinity Tab One subscription
  autoTapExpiresAt?: number | null; // optional expiry ms timestamp
  infinityTabOneEnabled?: boolean; // Infinity Tab One (Chat Voice + Auto-Tap + $1,000)
  infinityTabOneExpiresAt?: number | null; // expiry ms timestamp (null = unlimited admin-only)
  clanId?: string | null; // Joined Clash/Hay Day-style Clan ID
  clanName?: string | null; // Cached Clan name for display
  banned?: boolean; // set exclusively by verified admin
  banReason?: string;
  quests: QuestItem[];
  settings: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    hapticEnabled: boolean;
    floatingNumbersEnabled: boolean;
    highPerformanceMode: boolean; // reduce animations
  };
  stats: {
    totalClicks: number;
    eggsHatched: number;
    petsSold: number;
    totalExchanged: number;
    petsFused: number;
    cashSpent?: number;
    pointsSpent?: number;
  };
}

export interface FloatingTextItem {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
}

import { PetDefinition, EggTier, QuestItem } from '../types';

export const PET_DEFINITIONS: PetDefinition[] = [
  // === $10 Common Egg (Lv.1+): strictly x1.2, x2.0, x3.0, x5.0 ===
  {
    id: 'dog_basic',
    nameAr: 'كلب',
    nameEn: 'Dog',
    rarity: 'common',
    tapMultiplier: 1.2,
    cpsBonus: 0,
    description: 'كلب وفي ومليء بالنشاط يبدأ معك الرحلة.',
    emoji: '🐶',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Dog%20face/3D/dog_face_3d.png',
  },
  {
    id: 'lion_brave',
    nameAr: 'أسد',
    nameEn: 'Lion',
    rarity: 'common',
    tapMultiplier: 2.0,
    cpsBonus: 0,
    description: 'أسد شجاع يضاعف قوة كل نقرة مرتين.',
    emoji: '🦁',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Lion/3D/lion_3d.png',
  },
  {
    id: 'giraffe_tall',
    nameAr: 'زرافة',
    nameEn: 'Giraffe',
    rarity: 'common',
    tapMultiplier: 3.0,
    cpsBonus: 0,
    description: 'زرافة طويلة وسريعة تمنح قوة ×3 لكل نقرة.',
    emoji: '🦒',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Giraffe/3D/giraffe_3d.png',
  },
  {
    id: 'wolf_storm',
    nameAr: 'ذئب العاصفة',
    nameEn: 'Storm Wolf',
    rarity: 'common',
    tapMultiplier: 5.0,
    cpsBonus: 0,
    description: 'أندر Pet في بيضة $10 بقوة ×5.',
    emoji: '🐺',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Wolf/3D/wolf_3d.png',
  },

  // === $50 Rare Egg (Lv.3+): strictly x10.0, x10.9, x15.7 ===
  {
    id: 'lightning_dragon',
    nameAr: 'التنين البرقي',
    nameEn: 'Lightning Dragon',
    rarity: 'rare',
    tapMultiplier: 10.0,
    cpsBonus: 0,
    description: 'تنين يضرب بصواعق البرق بقوة ×10.',
    emoji: '⚡',
    fluent3dUrl: 'custom:lightning_dragon',
  },
  {
    id: 'fire_dragon',
    nameAr: 'التنين الناري',
    nameEn: 'Fire Dragon',
    rarity: 'rare',
    tapMultiplier: 10.9,
    cpsBonus: 0,
    description: 'تنين متوهج يطلق لهباً مضاعفاً ×10.9.',
    emoji: '🔥',
    fluent3dUrl: 'custom:fire_dragon',
  },
  {
    id: 'golden_lion',
    nameAr: 'الأسد الذهبي',
    nameEn: 'Golden Lion',
    rarity: 'rare',
    tapMultiplier: 15.7,
    cpsBonus: 0,
    description: 'أندر Pet في بيضة $50 بقوة ×15.7.',
    emoji: '👑',
    fluent3dUrl: 'custom:golden_lion',
  },

  // === $500 Mythic Hero Egg (Lv.6+): strictly x25.5, x30.9, x45.0 ===
  {
    id: 'storm_dragon',
    nameAr: 'تنين الرعد النادر',
    nameEn: 'Thunder Dragon',
    rarity: 'mythic',
    tapMultiplier: 25.5,
    cpsBonus: 0,
    description: 'تنين سماوي نادر بقوة ×25.5 لكل نقرة.',
    emoji: '🐉',
    fluent3dUrl: 'custom:storm_dragon',
  },
  {
    id: 'spider_man',
    nameAr: 'سبيدر مان',
    nameEn: 'Spider-Man',
    rarity: 'mythic',
    tapMultiplier: 30.9,
    cpsBonus: 0,
    description: 'بطل نادر خارق يضاعف قوة النقر ×30.9!',
    emoji: '🕷️',
    fluent3dUrl: 'custom:spider_man',
  },
  {
    id: 'iron_man',
    nameAr: 'ايرون مان',
    nameEn: 'Iron Man',
    rarity: 'mythic',
    tapMultiplier: 45.0,
    cpsBonus: 0,
    description: 'الأقوى والأندر على الإطلاق بقوة ×45.0!',
    emoji: '🤖',
    fluent3dUrl: 'custom:iron_man',
  },
];

export const VALID_PET_ID_SET = new Set(PET_DEFINITIONS.map((p) => p.id));

export const EGG_TIERS: EggTier[] = [
  {
    id: 'common',
    nameAr: 'البيضة العادية',
    nameEn: 'Common Egg',
    priceCash: 10,
    pricePoints: 1000,
    requiredLevel: 1,
    color: '#64748B',
    borderColor: '#94A3B8',
    glowColor: 'rgba(148, 163, 184, 0.45)',
    dropRates: {
      common: 100,
      rare: 0,
      epic: 0,
      mythic: 0,
    },
  },
  {
    id: 'rare',
    nameAr: 'البيضة النادرة',
    nameEn: 'Rare Egg',
    priceCash: 50,
    pricePoints: 5000,
    requiredLevel: 3,
    color: '#3B82F6',
    borderColor: '#60A5FA',
    glowColor: 'rgba(59, 130, 246, 0.55)',
    dropRates: {
      common: 0,
      rare: 100,
      epic: 0,
      mythic: 0,
    },
  },
  {
    id: 'mythic',
    nameAr: 'بيضة النوادر والأبطال',
    nameEn: 'Rare Heroes Egg',
    priceCash: 500,
    pricePoints: 50000,
    requiredLevel: 6,
    color: '#F59E0B',
    borderColor: '#FBBF24',
    glowColor: 'rgba(245, 158, 11, 0.75)',
    dropRates: {
      common: 0,
      rare: 0,
      epic: 0,
      mythic: 100,
    },
  },
];

export const INITIAL_QUESTS: QuestItem[] = [
  {
    id: 'quest_1',
    title: 'انقر 50 مرة على الزر',
    rewardType: 'points',
    rewardAmount: 500,
    targetCount: 50,
    currentCount: 0,
    completed: false,
  },
  {
    id: 'quest_2',
    title: 'فقس بيضة واحدة على الأقل',
    rewardType: 'cash',
    rewardAmount: 10,
    targetCount: 1,
    currentCount: 0,
    completed: false,
  },
  {
    id: 'quest_3',
    title: 'قم بدمج 3 Pets في مختبر الدمج',
    rewardType: 'cash',
    rewardAmount: 50,
    targetCount: 1,
    currentCount: 0,
    completed: false,
  },
];

// Kept for backward compatibility with Header / legacy imports (level-based leagues are in utils/level.ts)
export const LEAGUES = [
  { name: 'برونز (Bronze)', minPoints: 0, color: 'text-amber-800 bg-amber-100' },
  { name: 'فضة (Silver)', minPoints: 20000, color: 'text-slate-700 bg-slate-200' },
  { name: 'ذهب (Gold)', minPoints: 250000, color: 'text-yellow-900 bg-yellow-300' },
  { name: 'ألماسي (Diamond)', minPoints: 2500000, color: 'text-sky-900 bg-sky-200' },
  { name: 'أسطوري STARK', minPoints: 10000000, color: 'text-purple-900 bg-purple-200' },
];

export function getRarityLabel(rarity: string): { label: string; bg: string; text: string } {
  switch (rarity) {
    case 'common':
      return { label: 'عادي', bg: 'bg-slate-100 border-slate-400', text: 'text-slate-700' };
    case 'rare':
      return { label: 'نادر', bg: 'bg-sky-100 border-sky-400', text: 'text-sky-800' };
    case 'epic':
      return { label: 'ملحمي', bg: 'bg-purple-100 border-purple-400', text: 'text-purple-800' };
    case 'mythic':
      return { label: 'بطل نادر', bg: 'bg-amber-100 border-amber-500', text: 'text-amber-900' };
    default:
      return { label: 'عادي', bg: 'bg-slate-100 border-slate-400', text: 'text-slate-700' };
  }
}

export function getTierPowerRange(tierId: 'common' | 'rare' | 'epic' | 'mythic'): string {
  const pets = PET_DEFINITIONS.filter((p) => p.rarity === tierId);
  if (pets.length === 0) return '';
  const minMult = Math.min(...pets.map((p) => p.tapMultiplier));
  const maxMult = Math.max(...pets.map((p) => p.tapMultiplier));
  return minMult === maxMult ? `×${minMult}` : `×${minMult} – ×${maxMult}`;
}

export function getPetSellPrice(rarity: string, isGolden = false): number {
  const tier = EGG_TIERS.find((t) => t.id === rarity);
  const baseRefund = tier ? Math.max(2, Math.round(tier.priceCash * 0.25)) : 2;
  return isGolden ? baseRefund * 2 : baseRefund;
}

export function rollEgg(tierId: 'common' | 'rare' | 'epic' | 'mythic'): PetDefinition {
  const rand = Math.random() * 100;

  if (tierId === 'common') {
    // $10 Egg: 1.2 (42%), 2.0 (30%), 3.0 (18%), 5.0 (10%)
    if (rand < 42) return PET_DEFINITIONS.find((p) => p.id === 'dog_basic')!;
    if (rand < 72) return PET_DEFINITIONS.find((p) => p.id === 'lion_brave')!;
    if (rand < 90) return PET_DEFINITIONS.find((p) => p.id === 'giraffe_tall')!;
    return PET_DEFINITIONS.find((p) => p.id === 'wolf_storm')!;
  }

  if (tierId === 'rare') {
    // $50 Egg: 10.0 (50%), 10.9 (32%), 15.7 (18%)
    if (rand < 50) return PET_DEFINITIONS.find((p) => p.id === 'lightning_dragon')!;
    if (rand < 82) return PET_DEFINITIONS.find((p) => p.id === 'fire_dragon')!;
    return PET_DEFINITIONS.find((p) => p.id === 'golden_lion')!;
  }

  // $500 Egg: 25.5 (50%), 30.9 (32%), 45.0 (18%)
  if (rand < 50) return PET_DEFINITIONS.find((p) => p.id === 'storm_dragon')!;
  if (rand < 82) return PET_DEFINITIONS.find((p) => p.id === 'spider_man')!;
  return PET_DEFINITIONS.find((p) => p.id === 'iron_man')!;
}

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

  // === $2,000 Minecraft Legend Egg (Lv.10+): Slime (48.0), Villager (58.9), ultra-rare Steve (80.0) ===
  {
    id: 'minecraft_slime',
    nameAr: 'سلايم ماين كرافت',
    nameEn: 'Minecraft Slime',
    rarity: 'minecraft',
    tapMultiplier: 48.0,
    cpsBonus: 0,
    description: 'سلايم ماين كرافت المكعب القوي يتفوق على بيضة $500 بقوة ×48.0 لكل نقرة.',
    emoji: '🟩',
    fluent3dUrl: 'custom:minecraft_slime',
  },
  {
    id: 'minecraft_villager',
    nameAr: 'الفلجر ماين كرافت',
    nameEn: 'Minecraft Villager',
    rarity: 'minecraft',
    tapMultiplier: 58.9,
    cpsBonus: 0,
    description: 'قروي ماين كرافت التاجر الأسطوري بقوة ×58.9 لكل نقرة.',
    emoji: '🧑‍🌾',
    fluent3dUrl: 'custom:minecraft_villager',
  },
  {
    id: 'minecraft_steve',
    nameAr: 'ستيف ماين كرافت',
    nameEn: 'Minecraft Steve',
    rarity: 'minecraft',
    tapMultiplier: 80.0,
    cpsBonus: 0,
    description: 'أقوى وأندر بت في اللعبة! صعب جداً تحصله (نسبة 0.15% — أقل من 1%) بقوة ×80.0!',
    emoji: '⛏️',
    fluent3dUrl: 'custom:minecraft_steve',
  },

  // === Christmas Event Exclusive Pets ($500 Egg tier power: x25.5 to x45.0) ===
  {
    id: 'xmas_gingerbread',
    nameAr: 'كعكة الزنجبيل',
    nameEn: 'Gingerbread Man',
    rarity: 'christmas',
    tapMultiplier: 25.5,
    cpsBonus: 0,
    description: 'حلوى الكرسمس الدافئة بقوة بيضة $500 — تمنح ×25.5 لكل نقرة!',
    emoji: '🍪',
    fluent3dUrl: 'custom:xmas_gingerbread',
  },
  {
    id: 'xmas_snowman',
    nameAr: 'رجل الثلج',
    nameEn: 'Frosty Snowman',
    rarity: 'christmas',
    tapMultiplier: 30.9,
    cpsBonus: 0,
    description: 'رجل ثلج شتوي مرح بمضاعف نقر ×30.9 طوال حدث الكرسمس!',
    emoji: '⛄',
    fluent3dUrl: 'custom:xmas_snowman',
  },
  {
    id: 'xmas_reindeer',
    nameAr: 'غزال الرنة',
    nameEn: 'Rudolph Reindeer',
    rarity: 'christmas',
    tapMultiplier: 38.5,
    cpsBonus: 0,
    description: 'رنة سانتا السريعة ذات الأنف المضيء بقوة ×38.5 لكل نقرة!',
    emoji: '🦌',
    fluent3dUrl: 'custom:xmas_reindeer',
  },
  {
    id: 'xmas_santa',
    nameAr: 'بابا نويل',
    nameEn: 'Santa Claus',
    rarity: 'christmas',
    tapMultiplier: 45.0,
    cpsBonus: 0,
    description: 'نجم حدث الكرسمس! بابا نويل الأسطوري بقوة ×45.0 مثل أقوى بت في بيضة $500!',
    emoji: '🎅',
    fluent3dUrl: 'custom:xmas_santa',
  },

  // === Real-Money Store Exclusive Pets ===
  {
    id: 'store_pet_50',
    nameAr: 'حيوان الأبطال الخارق (قوة 50)',
    nameEn: 'Store Pet x50',
    rarity: 'epic',
    tapMultiplier: 50.0,
    cpsBonus: 0,
    description: 'حيوان حصري من متجر اللعبة يمنحك قوة نقر خارقة ×50.0!',
    emoji: '🐅',
    fluent3dUrl: 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Tiger/3D/tiger_3d.png',
    storeOnly: true,
  },
  {
    id: 'store_pet_65',
    nameAr: 'وحش الأساطير المطلق (قوة 65)',
    nameEn: 'Store Pet x65',
    rarity: 'mythic',
    tapMultiplier: 65.0,
    cpsBonus: 0,
    description: 'وحش حصري من متجر اللعبة يمنحك مضاعف نقر أسطوري ×65.0!',
    emoji: '🦖',
    fluent3dUrl: 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/T-Rex/3D/t-rex_3d.png',
    storeOnly: true,
  },
];

export const VALID_PET_ID_SET = new Set(PET_DEFINITIONS.map((p) => p.id));

export const EGG_TIERS: EggTier[] = [
  {
    id: 'christmas',
    nameAr: 'بيضة الكرسمس الملكية 🎄',
    nameEn: 'Christmas Royal Egg',
    priceCash: 500,
    pricePoints: 50000,
    requiredLevel: 1,
    eventOnly: true,
    color: '#DC2626',
    borderColor: '#F87171',
    glowColor: 'rgba(220, 38, 38, 0.72)',
    dropRates: {
      common: 0,
      rare: 0,
      epic: 0,
      mythic: 0,
      christmas: 100,
    },
  },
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
  {
    id: 'minecraft',
    nameAr: 'بيضة ماين كرافت الأسطورية',
    nameEn: 'Minecraft Legend Egg',
    priceCash: 2000,
    pricePoints: 200000,
    requiredLevel: 10,
    color: '#10B981',
    borderColor: '#34D399',
    glowColor: 'rgba(16, 185, 129, 0.75)',
    dropRates: {
      common: 0,
      rare: 0,
      epic: 0,
      mythic: 0,
      minecraft: 100,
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
    title: 'قم بدمج 3 Pets متشابهة في مختبر الدمج',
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
    case 'christmas':
      return { label: 'كرسمس 🎄', bg: 'bg-red-100 border-red-400', text: 'text-red-900' };
    case 'common':
      return { label: 'عادي', bg: 'bg-slate-100 border-slate-400', text: 'text-slate-700' };
    case 'rare':
      return { label: 'نادر', bg: 'bg-sky-100 border-sky-400', text: 'text-sky-800' };
    case 'epic':
      return { label: 'ملحمي', bg: 'bg-purple-100 border-purple-400', text: 'text-purple-800' };
    case 'mythic':
      return { label: 'بطل نادر', bg: 'bg-amber-100 border-amber-500', text: 'text-amber-900' };
    case 'minecraft':
      return { label: 'ماين كرافت نادر', bg: 'bg-emerald-100 border-emerald-500', text: 'text-emerald-900' };
    default:
      return { label: 'عادي', bg: 'bg-slate-100 border-slate-400', text: 'text-slate-700' };
  }
}

export function getRequiredLevelForPet(pet: PetDefinition): number {
  if (pet.rarity === 'minecraft') return 10;
  if (pet.rarity === 'mythic') return pet.tapMultiplier >= 60 ? 10 : 6;
  if (pet.rarity === 'epic') return pet.tapMultiplier >= 60 ? 10 : 6;
  if (pet.rarity === 'rare') return 3;
  // Common and Christmas Event Pets are accessible from Lv.1
  return 1;
}

export function getTierPowerRange(
  tierId: 'common' | 'rare' | 'epic' | 'mythic' | 'minecraft' | 'christmas'
): string {
  const pets = PET_DEFINITIONS.filter((p) => p.rarity === tierId && !p.storeOnly);
  if (pets.length === 0) return '';
  const minMult = Math.min(...pets.map((p) => p.tapMultiplier));
  const maxMult = Math.max(...pets.map((p) => p.tapMultiplier));
  return minMult === maxMult ? `×${minMult}` : `×${minMult} – ×${maxMult}`;
}

export function getPetSellPrice(rarity: string, isGolden = false): number {
  const tier = EGG_TIERS.find((t) => t.id === rarity);
  const baseRefund = tier
    ? Math.max(2, Math.round(tier.priceCash * 0.25))
    : rarity === 'epic'
    ? 25
    : 2;
  return isGolden ? baseRefund * 2 : baseRefund;
}

export function rollEgg(
  tierId: 'common' | 'rare' | 'epic' | 'mythic' | 'minecraft' | 'christmas'
): PetDefinition {
  const rand = Math.random() * 100;

  if (tierId === 'christmas') {
    // $500 Christmas Egg: Gingerbread x25.5 (38%), Snowman x30.9 (30%), Reindeer x38.5 (20%), Santa x45.0 (12%)
    if (rand < 38) return PET_DEFINITIONS.find((p) => p.id === 'xmas_gingerbread')!;
    if (rand < 68) return PET_DEFINITIONS.find((p) => p.id === 'xmas_snowman')!;
    if (rand < 88) return PET_DEFINITIONS.find((p) => p.id === 'xmas_reindeer')!;
    return PET_DEFINITIONS.find((p) => p.id === 'xmas_santa')!;
  }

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

  if (tierId === 'minecraft') {
    // $2,000 Minecraft Egg: Steve x80.0 (0.15% < 1% ultra-rare!), Villager x58.9 (33.85%), Slime x48.0 (66%)
    if (rand < 0.15) return PET_DEFINITIONS.find((p) => p.id === 'minecraft_steve')!;
    if (rand < 34) return PET_DEFINITIONS.find((p) => p.id === 'minecraft_villager')!;
    return PET_DEFINITIONS.find((p) => p.id === 'minecraft_slime')!;
  }

  // $500 Egg: 25.5 (50%), 30.9 (32%), 45.0 (18%)
  if (rand < 50) return PET_DEFINITIONS.find((p) => p.id === 'storm_dragon')!;
  if (rand < 82) return PET_DEFINITIONS.find((p) => p.id === 'spider_man')!;
  return PET_DEFINITIONS.find((p) => p.id === 'iron_man')!;
}

const FUSION_UPGRADE_MAP: Record<string, string> = {
  dog_basic: 'lion_brave',
  lion_brave: 'giraffe_tall',
  giraffe_tall: 'wolf_storm',
  wolf_storm: 'lightning_dragon',
  lightning_dragon: 'fire_dragon',
  fire_dragon: 'golden_lion',
  golden_lion: 'storm_dragon',
  storm_dragon: 'spider_man',
  spider_man: 'iron_man',
  iron_man: 'minecraft_slime',
  xmas_gingerbread: 'xmas_snowman',
  xmas_snowman: 'xmas_reindeer',
  xmas_reindeer: 'xmas_santa',
  xmas_santa: 'minecraft_slime',
  minecraft_slime: 'minecraft_villager',
};

export type FusionValidationResult =
  | { ok: true; nextPet: PetDefinition }
  | { ok: false; reason: string };

/**
 * Strict Fusion Lab Rules:
 * 1) Must fuse exactly 3 unequipped Pets of the EXACT SAME petId (e.g. Slime + Slime + Slime).
 * 2) Mixed pet types are rejected ("ميصير").
 * 3) minecraft_steve NEVER comes out of fusion and cannot be fused — attempting to fuse
 *    Villager x3 (which sits right below Steve) or Steve x3 is blocked with "ميصير".
 */
export function validateFusionSelection(
  sacrificedPets: Array<{ petId: string; isGolden?: boolean }>
): FusionValidationResult {
  if (sacrificedPets.length !== 3) {
    return {
      ok: false,
      reason: 'اختر 3 بتات من نفس النوع لإتمام الدمج.',
    };
  }

  if (sacrificedPets.some((p) => p.petId === 'minecraft_steve')) {
    return {
      ok: false,
      reason: 'ميصير! ستيف ماين كرافت لا يمكن دمجه ولا يخرج من الدمج.',
    };
  }

  const distinctTypes = new Set(sacrificedPets.map((p) => p.petId));
  if (distinctTypes.size !== 1) {
    return {
      ok: false,
      reason: 'ميصير تدمج أنواع مختلفة! اختر 3 من نفس النوع فقط (مثل: سلايم + سلايم + سلايم).',
    };
  }

  const basePetId = sacrificedPets[0].petId;
  const baseDef = PET_DEFINITIONS.find((p) => p.id === basePetId);
  if (!baseDef || baseDef.storeOnly) {
    return {
      ok: false,
      reason: 'ميصير! لا يمكن دمج هذا النوع في مختبر الدمج.',
    };
  }

  if (basePetId === 'minecraft_villager') {
    return {
      ok: false,
      reason: 'ميصير! ستيف لا يخرج من الدمج — يُفتح حصرياً من بيضة ماين كرافت ($2,000).',
    };
  }

  const nextId = FUSION_UPGRADE_MAP[basePetId];
  const nextDef = nextId
    ? PET_DEFINITIONS.find((p) => p.id === nextId && !p.storeOnly && p.id !== 'minecraft_steve')
    : null;

  if (!nextDef) {
    return {
      ok: false,
      reason: 'ميصير! لا يوجد تطور أعلى متاح بالدمج لهذا النوع.',
    };
  }

  return { ok: true, nextPet: nextDef };
}

export function rollFusionPet(
  sacrificedPets: Array<{ petId: string; isGolden?: boolean }>
): PetDefinition | null {
  const result = validateFusionSelection(sacrificedPets);
  return result.ok ? result.nextPet : null;
}

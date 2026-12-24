import React, { useRef, useState } from 'react';
import { EGG_TIERS, PET_DEFINITIONS, rollEgg, getRarityLabel, getTierPowerRange, getPetSellPrice } from '../data/pets';
import { EggTier, PetDefinition, PetInstance } from '../types';
import { LevelInfo } from '../utils/level';
import { Pet3DIcon } from './Pet3DIcon';
import { RealisticEggHatch, TOTAL_CRACK_STEPS } from './RealisticEggHatch';
import { Egg, Sparkles, X, DollarSign, ArrowRight, ArrowUpRight, Check, Lock, Trophy, Tag, Shield } from 'lucide-react';
import { soundManager } from '../utils/audio';
import { getChristmasCountdown, isChristmasEventActive } from '../utils/events';

interface ExchangeShopTabProps {
  mode: 'buy' | 'sell';
  cash: number;
  levelInfo: LevelInfo;
  pets: PetInstance[];
  equippedPetIds: string[];
  soundEnabled: boolean;
  hapticEnabled?: boolean;
  onPurchaseEgg: (tier: EggTier, hatchedPet: PetDefinition, instanceId: string) => void;
  onEquipPetInstance: (instanceId: string) => void;
  onSellPet: (instanceId: string, cashRefund: number) => void;
  onBackToHome: () => void;
  onGoToBuyEggs: () => void;
}

const TIER_ORDER = ['common', 'rare', 'mythic', 'minecraft', 'christmas'];

export const ExchangeShopTab: React.FC<ExchangeShopTabProps> = ({
  mode,
  cash,
  levelInfo,
  pets,
  equippedPetIds,
  soundEnabled,
  hapticEnabled = true,
  onPurchaseEgg,
  onEquipPetInstance,
  onSellPet,
  onBackToHome,
  onGoToBuyEggs,
}) => {
  const [eggFilter, setEggFilter] = useState<'all' | 'unlocked'>('all');
  const [sellToast, setSellToast] = useState<string | null>(null);
  const [confirmSellAll, setConfirmSellAll] = useState(false);

  // Hatching Modal State (cash is ALREADY deducted & pet is saved when modal opens!)
  const [selectedTierForHatch, setSelectedTierForHatch] = useState<EggTier | null>(null);
  const [newlyHatchedPet, setNewlyHatchedPet] = useState<PetDefinition | null>(null);
  const [purchasedInstanceId, setPurchasedInstanceId] = useState<string | null>(null);
  const [hatchStep, setHatchStep] = useState<number>(0);
  const [hatchTotal, setHatchTotal] = useState<number>(TOTAL_CRACK_STEPS);
  const [isHatchRevealed, setIsHatchRevealed] = useState(false);

  const purchasingRef = useRef(false);
  const activeTierIndex = TIER_ORDER.indexOf(levelInfo.activeEggId);

  const showSellNotice = (text: string) => {
    setSellToast(text);
    window.setTimeout(() => setSellToast(null), 2400);
  };

  const handleSellOne = (instance: PetInstance, def: PetDefinition) => {
    if (equippedPetIds.includes(instance.instanceId)) return;
    const price = getPetSellPrice(def.rarity, Boolean(instance.isGolden));
    onSellPet(instance.instanceId, price);
    soundManager.playExchange(soundEnabled);
    showSellNotice(`تم بيع ${def.nameAr}${instance.isGolden ? ' الذهبي' : ''} مقابل $${price.toLocaleString()} ✓`);
  };

  const sellableRegularPets = pets.filter(
    (p) => !equippedPetIds.includes(p.instanceId) && !p.isGolden
  );

  const sellableRegularTotal = sellableRegularPets.reduce((sum, inst) => {
    const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
    return sum + (def ? getPetSellPrice(def.rarity, false) : 0);
  }, 0);

  const handleSellAllRegular = () => {
    if (sellableRegularPets.length === 0) return;
    let total = 0;
    sellableRegularPets.forEach((inst) => {
      const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
      if (!def) return;
      const price = getPetSellPrice(def.rarity, false);
      total += price;
      onSellPet(inst.instanceId, price);
    });
    setConfirmSellAll(false);
    soundManager.playExchange(soundEnabled);
    showSellNotice(`تم بيع ${sellableRegularPets.length} Pets مقابل $${total.toLocaleString()} ✓`);
  };

  const sortedOwnedPets = [...pets].sort((a, b) => {
    const aEq = equippedPetIds.includes(a.instanceId) ? 1 : 0;
    const bEq = equippedPetIds.includes(b.instanceId) ? 1 : 0;
    if (aEq !== bEq) return aEq - bEq; // Sellable unequipped first
    const aDef = PET_DEFINITIONS.find((d) => d.id === a.petId);
    const bDef = PET_DEFINITIONS.find((d) => d.id === b.petId);
    const aPrice = aDef ? getPetSellPrice(aDef.rarity, Boolean(a.isGolden)) : 0;
    const bPrice = bDef ? getPetSellPrice(bDef.rarity, Boolean(b.isGolden)) : 0;
    return bPrice - aPrice;
  });

  const handleStartHatch = (tier: EggTier) => {
    if (purchasingRef.current) return;
    if (levelInfo.level < (tier.requiredLevel ?? 1) || cash < tier.priceCash) return;

    purchasingRef.current = true;
    const pet = rollEgg(tier.id);
    const instanceId = `pet_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Commit purchase & deduct cash IMMEDIATELY (fixes cancel/reroll glitch!)
    onPurchaseEgg(tier, pet, instanceId);

    setNewlyHatchedPet(pet);
    setPurchasedInstanceId(instanceId);
    setSelectedTierForHatch(tier);
    setHatchStep(0);
    setHatchTotal(TOTAL_CRACK_STEPS);
    setIsHatchRevealed(false);
    soundManager.playClick(soundEnabled);

    window.setTimeout(() => {
      purchasingRef.current = false;
    }, 350);
  };

  const handleEquipAndClose = () => {
    if (purchasedInstanceId) {
      onEquipPetInstance(purchasedInstanceId);
      soundManager.playClick(soundEnabled);
    }
    closeModal();
  };

  const closeModal = () => {
    setSelectedTierForHatch(null);
    setHatchStep(0);
    setIsHatchRevealed(false);
    setNewlyHatchedPet(null);
    setPurchasedInstanceId(null);
  };

  const orderedEggTiers = React.useMemo(() => {
    const visible = EGG_TIERS.filter((t) => !t.eventOnly || isChristmasEventActive());
    // Put active Christmas Event egg first, followed by standard progression tiers sorted by price/level
    const sorted = [...visible].sort((a, b) => {
      if (a.id === 'christmas' && b.id !== 'christmas') return -1;
      if (b.id === 'christmas' && a.id !== 'christmas') return 1;
      return a.priceCash - b.priceCash;
    });
    if (eggFilter === 'unlocked') {
      return sorted.filter((t) => levelInfo.level >= (t.requiredLevel ?? 1));
    }
    return sorted;
  }, [eggFilter, levelInfo.level]);

  return (
    <div className="pb-4 pt-1 w-full">
      {/* Compact Header Row: Back + Current Cash */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <div className="text-[11px] font-black text-emerald-900 bg-emerald-50 border border-emerald-300 px-3 py-1 rounded-2xl font-mono tabular-nums">
          الكاش: ${cash.toLocaleString()}
        </div>
      </div>

      {sellToast && (
        <div className="mb-3 bg-emerald-600 text-white px-3 py-2 rounded-2xl text-xs font-black text-center shadow-md flex items-center justify-center gap-1.5">
          <Check className="w-4 h-4 shrink-0" />
          <span>{sellToast}</span>
        </div>
      )}

      {mode === 'buy' ? (
        <>
          {/* Compact Level Card + Quick Filter */}
          <div className="bg-white border-2 border-amber-400 rounded-3xl p-3 mb-3 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-amber-400 border border-amber-500 flex items-center justify-center text-slate-950 shrink-0">
                  <Egg className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-black text-slate-900 leading-tight">متجر البيض</h2>
                  <p className="text-[10px] font-bold text-slate-600 truncate">
                    مرتب من الحدث والأرخص للأقوى
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 p-0.5 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setEggFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ${
                    eggFilter === 'all' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setEggFilter('unlocked')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ${
                    eggFilter === 'unlocked' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'
                  }`}
                >
                  المتاحة
                </button>
              </div>
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-2xl px-2.5 py-1.5">
              <div className="flex items-center justify-between text-[10.5px] font-black text-sky-900 mb-1">
                <span className="flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-amber-500" />
                  Lv.{levelInfo.level} · {levelInfo.league.badge} {levelInfo.league.name}
                </span>
                <span className="font-mono text-sky-700">{levelInfo.progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-white rounded-full overflow-hidden border border-sky-200">
                <div
                  className="h-full bg-gradient-to-l from-sky-400 to-amber-400 rounded-full transition-all"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Clean Ordered Egg List */}
          <div className="space-y-3 mb-4">
            {orderedEggTiers.map((tier) => {
              const reqLevel = tier.requiredLevel ?? 1;
              const isCurrent = TIER_ORDER.indexOf(tier.id) === activeTierIndex;
              const isLocked = levelInfo.level < reqLevel;
              const canAfford = cash >= tier.priceCash;
              const canBuy = !isLocked && canAfford;
              const tierPets = PET_DEFINITIONS.filter((p) => p.rarity === tier.id && !p.storeOnly);
              const isMinecraftTier = tier.id === 'minecraft';
              const isChristmasTier = tier.id === 'christmas';
              const xmasCountdown = isChristmasTier ? getChristmasCountdown() : null;

              return (
                <div
                  key={tier.id}
                  className={`border-2 rounded-3xl p-3.5 shadow-sm transition relative overflow-hidden ${
                    isChristmasTier
                      ? 'bg-gradient-to-br from-red-50 via-[#FFFDF7] to-emerald-50 border-red-500 ring-2 ring-red-300 shadow-md'
                      : isMinecraftTier
                      ? 'bg-gradient-to-br from-emerald-50 via-[#FEF3C7] to-cyan-50 border-emerald-500 ring-2 ring-emerald-300 shadow-md'
                      : isCurrent
                      ? 'bg-[#FEF3C7] border-amber-500 ring-2 ring-amber-300 shadow-md'
                      : !isLocked
                      ? 'bg-white/95 border-amber-300'
                      : 'bg-white/75 border-slate-300 opacity-85'
                  }`}
                >
                  {/* Status Tag */}
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        isChristmasTier
                          ? 'bg-red-700 text-amber-200 border-red-800'
                          : isMinecraftTier
                          ? 'bg-emerald-700 text-amber-200 border-emerald-800'
                          : isCurrent
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : !isLocked
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-slate-800 text-amber-300 border-slate-700'
                      }`}
                    >
                      {isChristmasTier
                        ? `🎄 حدث الكرسمس · ينتهي 1 يناير (${xmasCountdown?.days ?? 0}ي)`
                        : isMinecraftTier
                        ? !isLocked
                          ? 'بيضة ماين كرافت (Lv.10+) • ستيف 0.15% نادر جداً'
                          : `تُفتح عند المستوى ${reqLevel} (الماسي)`
                        : !isLocked
                        ? `متاحة للشراء (Lv.${levelInfo.level})`
                        : `تُفتح عند المستوى ${reqLevel}`}
                    </span>
                    <span className="text-[10px] font-mono font-black text-amber-800 bg-white/80 border border-amber-300 px-2 py-0.5 rounded-lg">
                      {getTierPowerRange(tier.id)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center border-2 shadow-inner text-2xl shrink-0"
                        style={{ backgroundColor: `${tier.color}30`, borderColor: tier.borderColor }}
                      >
                        {isLocked ? '🔒' : isChristmasTier ? '🎅' : isMinecraftTier ? '🟩' : '🥚'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-black text-slate-900 truncate">{tier.nameAr}</h3>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-mono font-black text-emerald-700 flex items-center">
                            <DollarSign className="w-3.5 h-3.5" />
                            {tier.priceCash.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-amber-800 font-mono font-bold">
                            ({tier.pricePoints.toLocaleString()})
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartHatch(tier)}
                      disabled={!canBuy}
                      className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-[11px] font-black transition cursor-pointer shadow-sm flex items-center gap-1 shrink-0 active:scale-95 ${
                        canBuy
                          ? isChristmasTier
                            ? 'bg-gradient-to-r from-red-600 to-emerald-600 hover:from-red-500 hover:to-emerald-500 text-white'
                            : isMinecraftTier
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white'
                            : 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950'
                          : 'bg-slate-300 text-slate-500 cursor-not-allowed border border-slate-400'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>مغلقة</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3 h-3" />
                          <span>{canAfford ? 'شراء' : 'غير كافٍ'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Exact Pets Preview inside this egg */}
                  <div className="bg-white/90 border border-amber-300/80 rounded-2xl p-2 flex flex-wrap gap-1.5">
                    {tierPets.map((pet) => {
                      const mcChance =
                        pet.id === 'minecraft_steve'
                          ? '0.15% نادر جداً'
                          : pet.id === 'minecraft_villager'
                          ? '33.85%'
                          : pet.id === 'minecraft_slime'
                          ? '66%'
                          : pet.id === 'xmas_gingerbread'
                          ? '38%'
                          : pet.id === 'xmas_snowman'
                          ? '30%'
                          : pet.id === 'xmas_reindeer'
                          ? '20%'
                          : pet.id === 'xmas_santa'
                          ? '12%'
                          : null;
                      return (
                        <div
                          key={pet.id}
                          className={`flex items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-black ${
                            pet.id === 'minecraft_steve'
                              ? 'bg-cyan-50 border border-cyan-400 text-cyan-950'
                              : pet.id === 'xmas_santa'
                              ? 'bg-red-50 border border-red-400 text-red-950'
                              : 'bg-amber-50 border border-amber-200 text-slate-800'
                          }`}
                        >
                          <Pet3DIcon fluent3dUrl={pet.fluent3dUrl} emoji={pet.emoji} className="w-5 h-5" />
                          <span>{pet.nameAr}</span>
                          <span className="font-mono text-amber-700">×{pet.tapMultiplier}</span>
                          {mcChance && (
                            <span className="font-mono text-[9px] text-emerald-700">({mcChance})</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* Sell Pets Shop (No delete — cash sell only) */
        <div className="space-y-3 mb-4">
          <div className="bg-white border-2 border-emerald-400 rounded-3xl p-3.5 shadow-sm">
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500 border-2 border-emerald-600 flex items-center justify-center text-white shadow-inner shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900 leading-tight">بيع البتات مقابل كاش</h2>
                <p className="text-[10px] font-bold text-emerald-800 leading-tight mt-0.5">
                  لا يوجد حذف — يمكنك بيع البتات غير النشطة لكاش فوري أو دمجها
                </p>
              </div>
            </div>

            {sellableRegularPets.length >= 2 && (
              !confirmSellAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmSellAll(true)}
                  className="w-full py-2.5 px-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-400 text-emerald-900 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                >
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>
                    بيع كل العادية غير النشطة ({sellableRegularPets.length}) مقابل ${sellableRegularTotal.toLocaleString()}
                  </span>
                </button>
              ) : (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-2.5 text-center space-y-2">
                  <p className="text-[11px] font-black text-amber-950">
                    تأكيد بيع {sellableRegularPets.length} بتات غير نشطة مقابل ${sellableRegularTotal.toLocaleString()}؟
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmSellAll(false)}
                      className="py-1.5 rounded-xl bg-slate-200 text-slate-800 text-[11px] font-black cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleSellAllRegular}
                      className="py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                    >
                      تأكيد البيع
                    </button>
                  </div>
                </div>
              )
            )}
          </div>

          {sortedOwnedPets.length === 0 ? (
            <div className="bg-white border-2 border-amber-300 rounded-3xl p-6 text-center text-amber-900 shadow-sm space-y-3">
              <Shield className="w-10 h-10 mx-auto opacity-50 text-amber-600" />
              <div>
                <p className="text-xs font-black mb-1">لا توجد لديك بتات للبيع حالياً</p>
                <p className="text-[10.5px] font-bold text-slate-500">
                  افتح بيضة أولاً ثم ارجع هنا لبيع البتات الزائدة مقابل كاش.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToBuyEggs}
                className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer active:scale-95"
              >
                اذهب لشراء البيض
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedOwnedPets.map((instance) => {
                const def = PET_DEFINITIONS.find((d) => d.id === instance.petId);
                if (!def) return null;
                const isEquipped = equippedPetIds.includes(instance.instanceId);
                const rarityInfo = getRarityLabel(def.rarity);
                const sellPrice = getPetSellPrice(def.rarity, Boolean(instance.isGolden));
                const mult = instance.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;

                return (
                  <div
                    key={instance.instanceId}
                    className={`border-2 rounded-3xl p-3 flex items-center justify-between gap-2 shadow-sm ${
                      instance.isGolden
                        ? 'bg-amber-100 border-amber-500'
                        : isEquipped
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-white border-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className={`w-11 h-11 rounded-2xl ${rarityInfo.bg} flex items-center justify-center p-1 border-2 shrink-0`}>
                        <Pet3DIcon fluent3dUrl={def.fluent3dUrl} emoji={def.emoji} className="w-8 h-8" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <h4 className="text-xs font-black text-slate-900 truncate">
                            {instance.isGolden ? '⭐ ' : ''}
                            {def.nameAr}
                          </h4>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${rarityInfo.bg} ${rarityInfo.text}`}>
                            {rarityInfo.label}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-mono font-black text-amber-800">
                          ×{mult} نقر
                        </span>
                      </div>
                    </div>

                    {isEquipped ? (
                      <span className="min-h-[38px] px-3 py-1.5 rounded-2xl bg-emerald-100 border border-emerald-400 text-emerald-800 text-[10px] font-black flex items-center gap-1 shrink-0">
                        <Shield className="w-3.5 h-3.5" />
                        <span>نشط</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSellOne(instance, def)}
                        className="min-h-[38px] px-3 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 text-white text-[11px] font-black font-mono shadow-sm flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
                      >
                        <DollarSign className="w-3.5 h-3.5 shrink-0" />
                        <span>بيع {sellPrice.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Realistic Multi-Stage Hatching Modal (already purchased & saved!) */}
      {selectedTierForHatch && newlyHatchedPet && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-sm w-full p-5 text-center relative shadow-2xl">
            <button
              type="button"
              onClick={closeModal}
              aria-label="إغلاق (تم حفظ الـ Pet بحقيبتك)"
              className="absolute top-3.5 left-3.5 w-9 h-9 flex items-center justify-center rounded-full bg-amber-200 hover:bg-amber-300 text-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-black text-slate-900 mb-1">
              {isHatchRevealed ? 'مبروك! فقست البيضة' : `كسر ${selectedTierForHatch.nameAr}`}
            </h3>
            <p className="text-[10px] font-bold text-emerald-700 mb-2">
              تم خصم ${selectedTierForHatch.priceCash.toLocaleString()} وحفظ الـ Pet في حقيبتك ✓
            </p>

            {/* Smooth Cracking Progress Bar */}
            <div className="w-full bg-white rounded-full h-2.5 mb-3 overflow-hidden border border-amber-300">
              <div
                className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, (hatchStep / Math.max(1, hatchTotal)) * 100)}%` }}
              />
            </div>

            {!isHatchRevealed ? (
              <RealisticEggHatch
                tier={selectedTierForHatch}
                pet={newlyHatchedPet}
                soundEnabled={soundEnabled}
                hapticEnabled={hapticEnabled}
                onProgressChange={(s, total) => {
                  setHatchStep(s);
                  setHatchTotal(total);
                }}
                onHatchComplete={() => setIsHatchRevealed(true)}
              />
            ) : (
              <div className="my-2 p-4 rounded-2xl bg-white border-2 border-amber-400 flex flex-col items-center shadow-md">
                <div className="mb-3 p-4 rounded-2xl bg-amber-100 border-2 border-amber-300 animate-bounce">
                  <Pet3DIcon
                    fluent3dUrl={newlyHatchedPet.fluent3dUrl}
                    emoji={newlyHatchedPet.emoji}
                    className="w-16 h-16"
                  />
                </div>
                {(() => {
                  const rarity = getRarityLabel(newlyHatchedPet.rarity);
                  return (
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border mb-2 ${rarity.bg} ${rarity.text}`}>
                      {rarity.label}
                    </span>
                  );
                })()}
                <h4 className="text-lg font-black text-slate-900 mb-1">{newlyHatchedPet.nameAr}</h4>
                <p className="text-xs text-slate-600 mb-3">{newlyHatchedPet.description}</p>

                <div className="w-full mb-4 text-xs font-mono">
                  <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-center">
                    <span className="text-slate-500 block text-[10px]">مضاعف النقر</span>
                    <span className="font-black text-amber-800 text-sm">×{newlyHatchedPet.tapMultiplier}</span>
                  </div>
                </div>

                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="py-2.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-xs font-black text-slate-800 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>إبقاء بالحقيبة</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleEquipAndClose}
                    className="py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-xs font-black transition shadow-md cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تجهيز الآن</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

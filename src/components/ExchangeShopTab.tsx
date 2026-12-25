import React, { useRef, useState } from 'react';
import { EGG_TIERS, PET_DEFINITIONS, rollEgg, getTierPowerRange } from '../data/pets';
import { EggTier, PetDefinition, PetInstance } from '../types';
import { LevelInfo } from '../utils/level';
import { MarketListingRecord } from '../utils/petMarket';
import { Pet3DIcon } from './Pet3DIcon';
import { PetMarketPanel } from './PetMarketPanel';
import { StarkVaultModal } from './StarkVaultModal';
import { Egg, Sparkles, DollarSign, ArrowRight, Lock, Trophy } from 'lucide-react';
import { soundManager } from '../utils/audio';
import { getChristmasCountdown, isChristmasEventActive } from '../utils/events';

interface ExchangeShopTabProps {
  mode: 'buy' | 'sell';
  isSignedIn: boolean;
  currentUid: string | null;
  cash: number;
  levelInfo: LevelInfo;
  pets: PetInstance[];
  equippedPetIds: string[];
  soundEnabled: boolean;
  hapticEnabled?: boolean;
  onPurchaseEgg: (tier: EggTier, hatchedPet: PetDefinition, instanceId: string) => void;
  onEquipPetInstance: (instanceId: string) => void;
  onSellPet: (instanceId: string, cashRefund: number) => void;
  onOpenAccount: () => void;
  onCreateMarketListing: (petInstanceId: string, priceCash: number) => Promise<void>;
  onCancelMarketListing: (listingId: string) => Promise<void>;
  onBuyMarketListing: (listing: MarketListingRecord) => Promise<void>;
  onClaimMarketPayout: (listingId: string) => Promise<void>;
  onShareUnlockedPet?: (pet: PetDefinition) => void;
  onBackToHome: () => void;
  onGoToBuyEggs: () => void;
}

const TIER_ORDER = ['common', 'rare', 'mythic', 'minecraft', 'minecraft_pro', 'anime', 'christmas'];

export const ExchangeShopTab: React.FC<ExchangeShopTabProps> = ({
  mode,
  isSignedIn,
  currentUid,
  cash,
  levelInfo,
  pets,
  equippedPetIds,
  soundEnabled,
  hapticEnabled = true,
  onPurchaseEgg,
  onEquipPetInstance,
  onSellPet,
  onOpenAccount,
  onCreateMarketListing,
  onCancelMarketListing,
  onBuyMarketListing,
  onClaimMarketPayout,
  onShareUnlockedPet,
  onBackToHome,
  onGoToBuyEggs,
}) => {
  const [eggFilter, setEggFilter] = useState<'all' | 'unlocked'>('all');

  // Hatching Modal State (cash is ALREADY deducted & pet is saved when modal opens!)
  const [selectedTierForHatch, setSelectedTierForHatch] = useState<EggTier | null>(null);
  const [newlyHatchedPet, setNewlyHatchedPet] = useState<PetDefinition | null>(null);
  const [purchasedInstanceId, setPurchasedInstanceId] = useState<string | null>(null);

  const purchasingRef = useRef(false);
  const activeTierIndex = TIER_ORDER.indexOf(levelInfo.activeEggId);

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
              const isMinecraftProTier = tier.id === 'minecraft_pro';
              const isAnimeTier = tier.id === 'anime';
              const isChristmasTier = tier.id === 'christmas';
              const xmasCountdown = isChristmasTier ? getChristmasCountdown() : null;

              return (
                <div
                  key={tier.id}
                  className={`border-2 rounded-3xl p-3.5 shadow-sm transition relative overflow-hidden ${
                    isChristmasTier
                      ? 'bg-gradient-to-br from-red-50 via-[#FFFDF7] to-emerald-50 border-red-500 ring-2 ring-red-300 shadow-md'
                      : isAnimeTier
                      ? 'bg-gradient-to-br from-orange-50 via-[#FEF3C7] to-rose-50 border-orange-500 ring-2 ring-orange-300 shadow-md'
                      : isMinecraftProTier
                      ? 'bg-gradient-to-br from-purple-50 via-[#F5F3FF] to-cyan-50 border-purple-500 ring-2 ring-purple-300 shadow-md'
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
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        isChristmasTier
                          ? 'bg-red-700 text-amber-200 border-red-800'
                          : isAnimeTier
                          ? 'bg-orange-700 text-amber-100 border-orange-800'
                          : isMinecraftProTier
                          ? 'bg-purple-800 text-cyan-200 border-purple-900'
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
                        : isAnimeTier
                        ? !isLocked
                          ? 'بيضة الأنمي (Lv.25+) • دراغنبول ولوفي وزورو 1%–3%'
                          : `تُفتح عند المستوى ${reqLevel} (الأنمي)`
                        : isMinecraftProTier
                        ? !isLocked
                          ? 'ماين كرافت الاحترافية (Lv.25+) • إندرمان/واردين/تنين 1%–3%'
                          : `تُفتح عند المستوى ${reqLevel} (الماين الاحترافية)`
                        : isMinecraftTier
                        ? !isLocked
                          ? 'بيضة ماين كرافت (Lv.10+) • ستيف 5% نادر جداً'
                          : `تُفتح عند المستوى ${reqLevel} (الماسي)`
                        : !isLocked
                        ? `متاحة للشراء (Lv.${levelInfo.level})`
                        : `تُفتح عند المستوى ${reqLevel}`}
                    </span>
                    <span className="text-[10px] font-mono font-black text-amber-800 bg-white/80 border border-amber-300 px-2 py-0.5 rounded-lg shrink-0">
                      {getTierPowerRange(tier.id)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center border-2 shadow-inner text-2xl shrink-0"
                        style={{ backgroundColor: `${tier.color}30`, borderColor: tier.borderColor }}
                      >
                        {isLocked
                          ? '🔒'
                          : isChristmasTier
                          ? '🎅'
                          : isAnimeTier
                          ? '🔥'
                          : isMinecraftProTier
                          ? '🐉'
                          : isMinecraftTier
                          ? '🟩'
                          : '🥚'}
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
                            : isAnimeTier
                            ? 'bg-gradient-to-r from-orange-600 to-rose-600 hover:from-orange-500 hover:to-rose-500 text-white'
                            : isMinecraftProTier
                            ? 'bg-gradient-to-r from-purple-700 to-cyan-600 hover:from-purple-600 hover:to-cyan-500 text-white'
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
                      const mcChanceMap: Record<string, string> = {
                        minecraft_slime: '45%',
                        minecraft_villager: '35%',
                        minecraft_creeper: '15%',
                        minecraft_steve: '5% نادر جداً',
                        minecraft_zombie: '50%',
                        minecraft_skeleton: '44.5%',
                        minecraft_enderman: '3% نادر جداً',
                        minecraft_warden: '1.5% خارق',
                        minecraft_ender_dragon: '1% أسطوري',
                        anime_piccolo: '50%',
                        anime_frieza: '42.5%',
                        anime_vegeta: '3% نادر جداً',
                        anime_zoro: '2% نادر جداً',
                        anime_luffy: '1.5% خارق',
                        anime_goku: '1% أسطوري',
                        xmas_gingerbread: '38%',
                        xmas_snowman: '30%',
                        xmas_reindeer: '20%',
                        xmas_santa: '12%',
                      };
                      const mcChance = mcChanceMap[pet.id] ?? null;
                      const isHeadlinePull =
                        pet.id === 'minecraft_steve' ||
                        pet.id === 'minecraft_enderman' ||
                        pet.id === 'minecraft_warden' ||
                        pet.id === 'minecraft_ender_dragon' ||
                        pet.id === 'anime_vegeta' ||
                        pet.id === 'anime_zoro' ||
                        pet.id === 'anime_luffy' ||
                        pet.id === 'anime_goku' ||
                        pet.id === 'xmas_santa';

                      return (
                        <div
                          key={pet.id}
                          className={`flex items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-black ${
                            isHeadlinePull
                              ? pet.id === 'xmas_santa'
                                ? 'bg-red-50 border border-red-400 text-red-950'
                                : 'bg-cyan-50 border border-cyan-400 text-cyan-950'
                              : 'bg-amber-50 border border-amber-200 text-slate-800'
                          }`}
                        >
                          <Pet3DIcon fluent3dUrl={pet.fluent3dUrl} emoji={pet.emoji} className="w-5 h-5" />
                          <span>{pet.nameAr}</span>
                          <span className="font-mono text-amber-700">×{pet.tapMultiplier}</span>
                          {mcChance && (
                            <span
                              className={`font-mono text-[9px] ${
                                isHeadlinePull ? 'text-rose-700 font-black' : 'text-emerald-700'
                              }`}
                            >
                              ({mcChance})
                            </span>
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
        /* Player-to-Player Pet Marketplace + Quick NPC 25% Sell */
        <PetMarketPanel
          isSignedIn={isSignedIn}
          currentUid={currentUid}
          cash={cash}
          pets={pets}
          equippedPetIds={equippedPetIds}
          soundEnabled={soundEnabled}
          onOpenAccount={onOpenAccount}
          onGoToBuyEggs={onGoToBuyEggs}
          onCreateListing={onCreateMarketListing}
          onCancelListing={onCancelMarketListing}
          onBuyListing={onBuyMarketListing}
          onClaimPayout={onClaimMarketPayout}
          onQuickSellPet={onSellPet}
        />
      )}

      {/* Cinematic STARK Vault Reveal Sequence (already purchased & saved!) */}
      {selectedTierForHatch && newlyHatchedPet && (
        <StarkVaultModal
          isOpen={true}
          tier={selectedTierForHatch}
          pet={newlyHatchedPet}
          soundEnabled={soundEnabled}
          hapticEnabled={hapticEnabled}
          onEquipNow={handleEquipAndClose}
          onKeepInBag={closeModal}
          onRevealComplete={() => {
            if (newlyHatchedPet) {
              onShareUnlockedPet?.(newlyHatchedPet);
            }
          }}
        />
      )}
    </div>
  );
};

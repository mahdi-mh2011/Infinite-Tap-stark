import React, { useState } from 'react';
import { EGG_TIERS, rollEgg, getRarityLabel } from '../data/pets';
import { EggTier, PetDefinition, PetInstance } from '../types';
import { Pet3DIcon } from './Pet3DIcon';
import { ShoppingBag, Sparkles, X, DollarSign, ArrowUpRight, Check, ArrowRight } from 'lucide-react';
import { soundManager } from '../utils/audio';

interface EggShopTabProps {
  cash: number;
  soundEnabled: boolean;
  equippedPets: PetInstance[];
  allPets: PetInstance[];
  onBuyEgg: (tier: EggTier, hatchedPet: PetDefinition, shouldEquip: boolean) => void;
  onBackToHome: () => void;
}

export const EggShopTab: React.FC<EggShopTabProps> = ({
  cash,
  soundEnabled,
  equippedPets: _equippedPets,
  allPets: _allPets,
  onBuyEgg,
  onBackToHome,
}) => {
  const [selectedTierForHatch, setSelectedTierForHatch] = useState<EggTier | null>(null);
  const [hatchStep, setHatchStep] = useState<number>(0);
  const [newlyHatchedPet, setNewlyHatchedPet] = useState<PetDefinition | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  const handleStartHatch = (tier: EggTier) => {
    if (cash < tier.priceCash) return;
    const pet = rollEgg(tier.id);
    setNewlyHatchedPet(pet);
    setSelectedTierForHatch(tier);
    setHatchStep(0);
    soundManager.playClick(soundEnabled);
  };

  const handleEggTap = () => {
    if (!selectedTierForHatch || hatchStep >= 3 || !newlyHatchedPet) return;

    soundManager.playCrack(soundEnabled);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 400);

    const nextStep = hatchStep + 1;
    setHatchStep(nextStep);

    if (nextStep >= 3) {
      soundManager.playHatch(soundEnabled);
    }
  };

  const finalizeHatch = (shouldEquip: boolean) => {
    if (selectedTierForHatch && newlyHatchedPet) {
      onBuyEgg(selectedTierForHatch, newlyHatchedPet, shouldEquip);
    }
    closeModal();
  };

  const closeModal = () => {
    setSelectedTierForHatch(null);
    setHatchStep(0);
    setNewlyHatchedPet(null);
  };

  return (
    <div className="pb-32 pt-3 px-3 max-w-md mx-auto">
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-[#1C1C21] hover:bg-[#25252B] border border-white/10 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 transition cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 text-cyan-400" />
          <span>رجوع للرئيسية</span>
        </button>
      </div>

      {/* Title */}
      <div className="bg-[#1C1C21] border border-white/10 rounded-2xl p-4 mb-5 shadow-xl text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-purple-500/20 border border-amber-500/30 flex items-center justify-center mx-auto mb-3 text-amber-400">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">متجر الصناديق والأساطير</h2>
        <p className="text-xs text-slate-400 mt-1">اشترِ الصناديق الأربعة وافتحها لاكتشاف حيوانات STARK النادرة!</p>
      </div>

      {/* Egg Tiers Grid */}
      <div className="space-y-3.5 mb-5">
        {EGG_TIERS.map((tier) => {
          const canAfford = cash >= tier.priceCash;
          return (
            <div
              key={tier.id}
              className="bg-[#1C1C21] border border-white/10 hover:border-cyan-500/40 rounded-2xl p-4 shadow-xl transition relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-cyan-500/10 to-transparent pointer-events-none rounded-bl-full"></div>

              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center border shadow-inner text-2xl"
                    style={{ backgroundColor: `${tier.color}20`, borderColor: tier.borderColor }}
                  >
                    🥚
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{tier.nameAr}</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-0.5">
                        <DollarSign className="w-3 h-3" />
                        {tier.priceCash.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        ({tier.pricePoints.toLocaleString()} نقطة)
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleStartHatch(tier)}
                  disabled={!canAfford}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shadow-md flex items-center gap-1 ${
                    canAfford
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-cyan-500/20'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{canAfford ? 'شراء وفقس' : 'رصيد غير كافٍ'}</span>
                </button>
              </div>

              {/* Drop Rates Breakdown */}
              <div className="bg-black/40 border border-white/5 rounded-xl p-2.5 text-[11px] text-slate-400 grid grid-cols-4 gap-1 text-center">
                <div>
                  <span className="block text-slate-500 text-[10px]">عادي</span>
                  <span className="font-bold text-slate-300 font-mono">{tier.dropRates.common}%</span>
                </div>
                <div>
                  <span className="block text-blue-400 text-[10px]">نادر</span>
                  <span className="font-bold text-blue-300 font-mono">{tier.dropRates.rare}%</span>
                </div>
                <div>
                  <span className="block text-purple-400 text-[10px]">ملحمي</span>
                  <span className="font-bold text-purple-300 font-mono">{tier.dropRates.epic}%</span>
                </div>
                <div>
                  <span className="block text-amber-400 text-[10px]">أسطوري</span>
                  <span className="font-bold text-amber-300 font-mono">{tier.dropRates.mythic}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Logical 3-Stage Hatching Modal */}
      {selectedTierForHatch && newlyHatchedPet && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#1C1C21] border border-white/25 rounded-3xl max-w-sm w-full p-6 relative shadow-2xl animate-fade-in">
            <button
              onClick={closeModal}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-white mb-1">فتح {selectedTierForHatch.nameAr}</h3>
            <p className="text-xs text-slate-400 mb-4">
              {hatchStep < 3 ? 'اضغط على الصندوق 3 مرات لفتحه!' : 'مبروك! لقد فتحت صندوقاً وحصلت على بت جديد!'}
            </p>

            {/* Durability Progress Bar */}
            <div className="w-full bg-black/50 rounded-full h-2 mb-6 overflow-hidden border border-white/5">
              <div
                className="bg-gradient-to-r from-cyan-500 to-amber-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${(hatchStep / 3) * 100}%` }}
              ></div>
            </div>

            {hatchStep < 3 ? (
              <div
                onClick={handleEggTap}
                className={`relative w-48 h-56 mx-auto my-4 rounded-3xl bg-gradient-to-b from-[#25252B] to-[#141416] border-2 border-cyan-500/60 shadow-[0_0_50px_rgba(0,229,255,0.3)] flex flex-col items-center justify-center cursor-pointer transition-transform ${
                  isShaking ? 'animate-shake scale-105' : 'hover:scale-105'
                }`}
              >
                <div className="relative text-7xl select-none animate-pulse">
                  🥚
                  {hatchStep >= 1 && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 text-cyan-300 text-xs font-mono font-black">
                      ⚡ تصدع أول
                    </div>
                  )}
                  {hatchStep >= 2 && (
                    <div className="absolute inset-0 flex items-center justify-center text-amber-300 text-sm font-mono font-black animate-ping">
                      ✨ أشعة طاقة
                    </div>
                  )}
                </div>

                <div className="absolute bottom-4 text-xs font-bold text-cyan-300 font-mono">
                  الصلابة: {hatchStep} / 3
                </div>
              </div>
            ) : (
              <div className="my-4 p-5 rounded-2xl bg-black/40 border border-cyan-500/40 animate-fade-in flex flex-col items-center">
                <div className="mb-3 p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 animate-bounce">
                  <Pet3DIcon fluent3dUrl={newlyHatchedPet.fluent3dUrl} emoji={newlyHatchedPet.emoji} className="w-16 h-16" />
                </div>
                {(() => {
                  const rarity = getRarityLabel(newlyHatchedPet.rarity);
                  return (
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border mb-2 ${rarity.bg} ${rarity.text}`}>
                      {rarity.label}
                    </span>
                  );
                })()}
                <h4 className="text-lg font-black text-white mb-1">{newlyHatchedPet.nameAr}</h4>
                <p className="text-xs text-slate-400 mb-3">{newlyHatchedPet.description}</p>

                <div className="w-full grid grid-cols-2 gap-2 mb-4 text-xs font-mono">
                  <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                    <span className="text-slate-400 block text-[10px]">مضاعف النقر</span>
                    <span className="font-bold text-cyan-400">×{newlyHatchedPet.tapMultiplier}</span>
                  </div>
                  <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                    <span className="text-slate-400 block text-[10px]">التوليد التلقائي</span>
                    <span className="font-bold text-purple-400">+{newlyHatchedPet.cpsBonus}/ث</span>
                  </div>
                </div>

                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    onClick={() => finalizeHatch(false)}
                    className="py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-300 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>حفظ بالحقيبة</span>
                  </button>
                  <button
                    onClick={() => finalizeHatch(true)}
                    className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-500/20 cursor-pointer flex items-center justify-center gap-1"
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

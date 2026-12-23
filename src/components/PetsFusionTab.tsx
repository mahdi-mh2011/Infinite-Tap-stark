import React, { useState } from 'react';
import { PetInstance } from '../types';
import { PET_DEFINITIONS, getRarityLabel, getPetSellPrice } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { LevelInfo, PET_SLOT_UNLOCK_LEVELS } from '../utils/level';
import { Award, Shield, Trash2, CheckCircle, Zap, Sparkles, ArrowRight, Lock } from 'lucide-react';
import { soundManager } from '../utils/audio';

interface PetsFusionTabProps {
  pets: PetInstance[];
  equippedPetIds: string[];
  levelInfo: LevelInfo;
  soundEnabled: boolean;
  onToggleEquip: (instanceId: string) => void;
  onSellPet: (instanceId: string, cashRefund: number) => void;
  onFusePets: (petDefId: string) => boolean;
  onBackToHome: () => void;
}

export const PetsFusionTab: React.FC<PetsFusionTabProps> = ({
  pets,
  equippedPetIds,
  levelInfo,
  soundEnabled,
  onToggleEquip,
  onSellPet,
  onFusePets,
  onBackToHome,
}) => {
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [fusionToast, setFusionToast] = useState<string | null>(null);

  const filteredPets = pets.filter((instance) => {
    if (filterRarity === 'all') return true;
    const petDef = PET_DEFINITIONS.find(p => p.id === instance.petId);
    return petDef?.rarity === filterRarity;
  });

  // Calculate totals
  const totalTapMultiplier = equippedPetIds.reduce((sum, id) => {
    const inst = pets.find(p => p.instanceId === id);
    const def = inst ? PET_DEFINITIONS.find(p => p.id === inst.petId) : null;
    const mult = def ? def.tapMultiplier - 1 : 0;
    return sum + (inst?.isGolden ? mult * 3 : mult);
  }, 1);

  const getSellRefund = (rarity: string, isGolden = false) =>
    getPetSellPrice(rarity, isGolden);

  // Group unequipped non-golden pets by petId to check for fusion (3 -> 1)
  const unequippedPets = pets.filter(p => !equippedPetIds.includes(p.instanceId) && !p.isGolden);
  const fusionCounts: { [petId: string]: number } = {};
  unequippedPets.forEach(p => {
    fusionCounts[p.petId] = (fusionCounts[p.petId] || 0) + 1;
  });

  const handleAttemptFusion = (petDefId: string) => {
    const success = onFusePets(petDefId);
    if (success) {
      soundManager.playHatch(soundEnabled);
      setFusionToast('✨ تم دمج 3 Pets بنجاح إلى Pet ذهبي خارق (×3 قوة)!');
      setTimeout(() => setFusionToast(null), 3000);
    }
  };

  return (
    <div className="pb-4 pt-1 w-full">
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between mb-2.5">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-[#FEF3C7] hover:bg-amber-200 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>
      </div>

      {/* Title */}
      <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-3xl p-4 mb-4 shadow-md text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-400 border-2 border-amber-500 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-inner">
          <Award className="w-6 h-6" />
        </div>
        <h2 className="text-base font-black text-slate-900">Pets ومختبر الدمج</h2>
        <p className="text-xs text-amber-800 mt-1">جهّز حتى 4 Pets (تُفتح الخانات حسب مستواك)، أو ادمج 3 Pets متطابقة للحصول على نسخة ذهبية (×3)!</p>
      </div>

      {/* Active Boosts Summary */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-2xl p-3.5 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[11px] text-amber-800 font-bold block">إجمالي مضاعف النقر</span>
            <span className="text-sm font-black text-amber-950 font-mono">×{Math.round(totalTapMultiplier * 100) / 100}</span>
          </div>
          <Zap className="w-5 h-5 text-amber-600 fill-amber-400" />
        </div>

        <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-2xl p-3.5 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[11px] text-amber-800 font-bold block">Pets النشطة (حد 4)</span>
            <span className="text-sm font-black text-emerald-800 font-mono">
              {equippedPetIds.length} / {levelInfo.unlockedPetSlots}
            </span>
          </div>
          <Shield className="w-5 h-5 text-emerald-600" />
        </div>
      </div>

      {/* 4 Pet Slots Level Progress */}
      <div className="grid grid-cols-4 gap-1.5 mb-4">
        {PET_SLOT_UNLOCK_LEVELS.map((reqLv, idx) => {
          const unlocked = idx < levelInfo.unlockedPetSlots;
          const filled = idx < equippedPetIds.length;
          return (
            <div
              key={reqLv}
              className={`rounded-2xl py-2 px-1 border-2 text-center text-[10px] font-black flex flex-col items-center justify-center gap-0.5 ${
                filled
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                  : unlocked
                  ? 'bg-white border-amber-300 text-amber-900'
                  : 'bg-slate-200/80 border-slate-300 text-slate-600'
              }`}
            >
              {unlocked ? (
                <span>{filled ? `خانة ${idx + 1} ✓` : `خانة ${idx + 1}`}</span>
              ) : (
                <span className="flex items-center gap-0.5">
                  <Lock className="w-3 h-3" />
                  Lv.{reqLv}
                </span>
              )}
              <span className="text-[8.5px] font-bold opacity-80">
                {unlocked ? 'مفتوحة' : 'مقفلة'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Fusion Lab Section */}
      <div className="bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-400 rounded-3xl p-4 mb-4 shadow-md">
        <h3 className="text-xs font-black text-amber-950 mb-2 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-600 animate-spin" />
          مختبر دمج Pets (3 من نفس النوع ← 1 ذهبي ×3)
        </h3>
        {Object.entries(fusionCounts).filter(([, count]) => count >= 3).length === 0 ? (
          <p className="text-[11px] text-amber-800">تحتاج إلى 3 Pets غير مجهزة وغير نشطة من نفس النوع للدمج.</p>
        ) : (
          <div className="space-y-2 mt-2">
            {Object.entries(fusionCounts)
              .filter(([, count]) => count >= 3)
              .map(([petId]) => {
                const def = PET_DEFINITIONS.find(p => p.id === petId);
                if (!def) return null;
                return (
                  <div key={petId} className="bg-white border border-amber-300 rounded-2xl p-2.5 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{def.emoji}</span>
                      <span className="text-xs font-black text-slate-900">{def.nameAr} (متوفر 3+)</span>
                    </div>
                    <button
                      onClick={() => handleAttemptFusion(petId)}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 text-xs font-black shadow cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>دمج ذهبي</span>
                    </button>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {fusionToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-amber-600 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 animate-bounce font-bold text-xs">
          <Sparkles className="w-4 h-4" />
          <span>{fusionToast}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-1.5 mb-3 mobile-scroll-x pb-1">
        {[
          { id: 'all', label: 'الكل' },
          { id: 'common', label: 'عادي' },
          { id: 'rare', label: 'نادر' },
          { id: 'mythic', label: 'أبطال نوادر' },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setFilterRarity(tab.id)}
            className={`px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 active:scale-95 ${
              filterRarity === tab.id
                ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                : 'bg-[#FEF3C7] text-amber-900 hover:bg-amber-200 border border-amber-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pets Inventory Grid */}
      {filteredPets.length === 0 ? (
        <div className="bg-[#FEF3C7] border-2 border-amber-400 rounded-3xl p-8 text-center text-amber-900">
          <Shield className="w-10 h-10 mx-auto mb-2 opacity-60 text-amber-600" />
          <p className="text-xs font-bold">لا توجد Pets مطابقة في المخزون. اشتري بيضاً من البيض!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPets.map((instance) => {
            const petDef = PET_DEFINITIONS.find(p => p.id === instance.petId);
            if (!petDef) return null;

            const isEquipped = equippedPetIds.includes(instance.instanceId);
            const rarityInfo = getRarityLabel(petDef.rarity);
            const sellRefund = getSellRefund(petDef.rarity, Boolean(instance.isGolden));
            const multiplier = instance.isGolden ? petDef.tapMultiplier * 3 : petDef.tapMultiplier;

            return (
              <div
                key={instance.instanceId}
                className={`border-2 rounded-3xl p-3.5 flex items-center justify-between shadow-md transition ${
                  instance.isGolden ? 'bg-amber-100 border-amber-500 shadow-amber-300' : 'bg-[#FEF3C7] border-amber-400'
                } ${isEquipped ? 'ring-2 ring-emerald-500' : ''}`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className={`w-11 h-11 rounded-2xl ${rarityInfo.bg} flex items-center justify-center p-1 border-2 shrink-0`}>
                    <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-8 h-8" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                      <h4 className="text-xs font-black text-slate-900 truncate">
                        {instance.isGolden ? '⭐ ' : ''}{petDef.nameAr}
                      </h4>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${rarityInfo.bg} ${rarityInfo.text}`}>
                        {rarityInfo.label}
                      </span>
                    </div>
                    <div className="flex gap-3 text-[11px] font-mono font-bold text-amber-900">
                      <span>×{multiplier} نقر</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 mr-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick(soundEnabled);
                      onToggleEquip(instance.instanceId);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-1 active:scale-95 ${
                      isEquipped
                        ? 'bg-emerald-500 text-white shadow-md'
                        : 'bg-white hover:bg-amber-100 text-slate-800 border-2 border-amber-300'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isEquipped ? 'نشط' : 'تجهيز'}</span>
                  </button>

                  {!isEquipped && (
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick(soundEnabled);
                        onSellPet(instance.instanceId, sellRefund);
                      }}
                      className="min-w-[38px] min-h-[38px] p-2 rounded-2xl bg-red-100 hover:bg-red-200 border-2 border-red-300 text-red-700 transition cursor-pointer flex items-center justify-center active:scale-95"
                      title={`بيع مقابل استرداد 25% ($${sellRefund})`}
                      aria-label={`بيع مقابل $${sellRefund}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

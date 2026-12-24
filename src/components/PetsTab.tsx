import React, { useState } from 'react';
import { PetInstance } from '../types';
import { PET_DEFINITIONS, EGG_TIERS, getRarityLabel } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { Award, Shield, DollarSign, CheckCircle, Zap, TrendingUp, ArrowRight } from 'lucide-react';
import { soundManager } from '../utils/audio';

interface PetsTabProps {
  pets: PetInstance[];
  equippedPetIds: string[];
  soundEnabled: boolean;
  onToggleEquip: (instanceId: string) => void;
  onSellPet: (instanceId: string, cashRefund: number) => void;
  onBackToHome: () => void;
}

export const PetsTab: React.FC<PetsTabProps> = ({
  pets,
  equippedPetIds,
  soundEnabled,
  onToggleEquip,
  onSellPet,
  onBackToHome,
}) => {
  const [filterRarity, setFilterRarity] = useState<string>('all');

  const filteredPets = pets.filter((instance) => {
    if (filterRarity === 'all') return true;
    const petDef = PET_DEFINITIONS.find(p => p.id === instance.petId);
    return petDef?.rarity === filterRarity;
  });

  const totalTapMultiplier = equippedPetIds.reduce((sum, id) => {
    const inst = pets.find(p => p.instanceId === id);
    const def = inst ? PET_DEFINITIONS.find(p => p.id === inst.petId) : null;
    return sum + (def ? def.tapMultiplier - 1 : 0);
  }, 1);

  const totalCps = equippedPetIds.reduce((sum, id) => {
    const inst = pets.find(p => p.instanceId === id);
    const def = inst ? PET_DEFINITIONS.find(p => p.id === inst.petId) : null;
    return sum + (def?.cpsBonus || 0);
  }, 0);

  const getSellRefund = (rarity: string) => {
    switch (rarity) {
      case 'common': return Math.floor(EGG_TIERS[0].priceCash * 0.25);
      case 'rare': return Math.floor(EGG_TIERS[1].priceCash * 0.25);
      case 'epic': return Math.floor(EGG_TIERS[2].priceCash * 0.25);
      case 'mythic': return Math.floor(EGG_TIERS[3].priceCash * 0.25);
      default: return 5;
    }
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
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 flex items-center justify-center mx-auto mb-3 text-cyan-400">
          <Award className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">حيواناتي وقدراتي</h2>
        <p className="text-xs text-slate-400 mt-1">جهّز حتى 3 حيوانات لمضاعفة القوة والتوليد التلقائي!</p>
      </div>

      {/* Active Boosts Summary */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-[#1C1C21] border border-cyan-500/30 rounded-2xl p-3.5 flex items-center justify-between shadow-lg">
          <div>
            <span className="text-[11px] text-slate-400 block">إجمالي مضاعف النقر</span>
            <span className="text-sm font-bold text-cyan-400 font-mono">×{Math.round(totalTapMultiplier * 100) / 100}</span>
          </div>
          <Zap className="w-5 h-5 text-cyan-400" />
        </div>

        <div className="bg-[#1C1C21] border border-purple-500/30 rounded-2xl p-3.5 flex items-center justify-between shadow-lg">
          <div>
            <span className="text-[11px] text-slate-400 block">إجمالي التلقائي/ث</span>
            <span className="text-sm font-bold text-purple-400 font-mono">+{Math.round(totalCps * 10) / 10}/ث</span>
          </div>
          <TrendingUp className="w-5 h-5 text-purple-400" />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {[
          { id: 'all', label: 'الكل' },
          { id: 'common', label: 'عادي' },
          { id: 'rare', label: 'نادر' },
          { id: 'epic', label: 'ملحمي' },
          { id: 'mythic', label: 'أسطوري' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterRarity(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              filterRarity === tab.id
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pets Inventory List */}
      {filteredPets.length === 0 ? (
        <div className="bg-[#1C1C21] border border-white/10 rounded-2xl p-8 text-center text-slate-500">
          <Shield className="w-10 h-10 mx-auto mb-2 opacity-40" />
          <p className="text-xs">لا توجد حيوانات مطابقة في المخزون. اشتري بيضاً من المتجر!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPets.map((instance) => {
            const petDef = PET_DEFINITIONS.find(p => p.id === instance.petId);
            if (!petDef) return null;

            const isEquipped = equippedPetIds.includes(instance.instanceId);
            const rarityInfo = getRarityLabel(petDef.rarity);
            const sellRefund = getSellRefund(petDef.rarity);

            return (
              <div
                key={instance.instanceId}
                className={`bg-[#1C1C21] border rounded-2xl p-3.5 flex items-center justify-between shadow-lg transition ${
                  isEquipped ? 'border-cyan-500/60 bg-cyan-950/20' : 'border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl ${rarityInfo.bg} flex items-center justify-center p-1 border`}>
                    <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <h4 className="text-xs font-bold text-white">{petDef.nameAr}</h4>
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${rarityInfo.bg} ${rarityInfo.text}`}>
                        {rarityInfo.label}
                      </span>
                    </div>
                    <div className="flex gap-3 text-[11px] font-mono text-slate-400">
                      <span>×{petDef.tapMultiplier} ن爲</span>
                      <span>+{petDef.cpsBonus}/ث</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      soundManager.playClick(soundEnabled);
                      onToggleEquip(instance.instanceId);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      isEquipped
                        ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isEquipped ? 'نشط' : 'تجهيز'}</span>
                  </button>

                  {!isEquipped && (
                    <button
                      onClick={() => {
                        soundManager.playExchange(soundEnabled);
                        onSellPet(instance.instanceId, sellRefund);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black font-mono transition cursor-pointer flex items-center gap-1"
                      title={`بيع مقابل استرداد 25% ($${sellRefund})`}
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>بيع {sellRefund}</span>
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

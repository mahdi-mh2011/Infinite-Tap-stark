import React, { useMemo, useState } from 'react';
import { PetDefinition, PetInstance } from '../types';
import {
  FUSION_EXCLUSIVE_TOP_IDS,
  PET_DEFINITIONS,
  getRarityLabel,
  getPetSellPrice,
  validateFusionSelection,
} from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { LevelInfo, PET_SLOT_UNLOCK_LEVELS } from '../utils/level';
import {
  Shield,
  DollarSign,
  CheckCircle,
  Zap,
  Sparkles,
  ArrowRight,
  Lock,
  Plus,
  X,
  Wand2,
  AlertTriangle,
} from 'lucide-react';
import { soundManager } from '../utils/audio';

export type FuseResult =
  | { ok: true; pet: PetDefinition }
  | { ok: false; error: string };

interface PetsFusionTabProps {
  pets: PetInstance[];
  equippedPetIds: string[];
  levelInfo: LevelInfo;
  soundEnabled: boolean;
  onToggleEquip: (instanceId: string) => void;
  onSellPet: (instanceId: string, cashRefund: number) => void;
  onFusePets: (instanceIds: string[]) => FuseResult;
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
  const [subTab, setSubTab] = useState<'bag' | 'fusion'>('bag');
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [selectedFusionIds, setSelectedFusionIds] = useState<string[]>([]);
  const [fusionReward, setFusionReward] = useState<PetDefinition | null>(null);
  const [fusionError, setFusionError] = useState<string | null>(null);

  const filteredPets = pets.filter((instance) => {
    if (filterRarity === 'all') return true;
    const petDef = PET_DEFINITIONS.find((p) => p.id === instance.petId);
    return petDef?.rarity === filterRarity;
  });

  // Calculate totals
  const totalTapMultiplier = equippedPetIds.reduce((sum, id) => {
    const inst = pets.find((p) => p.instanceId === id);
    const def = inst ? PET_DEFINITIONS.find((p) => p.id === inst.petId) : null;
    const mult = def ? def.tapMultiplier - 1 : 0;
    return sum + (inst?.isGolden ? mult * 3 : mult);
  }, 1);

  const getSellRefund = (rarity: string, isGolden = false) =>
    getPetSellPrice(rarity, isGolden);

  const validSelectedIds = useMemo(
    () =>
      selectedFusionIds.filter(
        (id) =>
          pets.some((p) => p.instanceId === id) && !equippedPetIds.includes(id)
      ),
    [selectedFusionIds, pets, equippedPetIds]
  );

  const selectedInstances = useMemo(
    () =>
      validSelectedIds
        .map((id) => pets.find((p) => p.instanceId === id))
        .filter((p): p is PetInstance => Boolean(p)),
    [validSelectedIds, pets]
  );

  const selectedTypePetId =
    selectedInstances.length > 0 ? selectedInstances[0].petId : null;

  const fusionValidation = useMemo(() => {
    if (selectedInstances.length !== 3) return null;
    return validateFusionSelection(selectedInstances);
  }, [selectedInstances]);

  const unequippedPetsSorted = useMemo(() => {
    return pets
      .filter((p) => !equippedPetIds.includes(p.instanceId))
      .sort((a, b) => {
        const defA = PET_DEFINITIONS.find((d) => d.id === a.petId);
        const defB = PET_DEFINITIONS.find((d) => d.id === b.petId);
        const powA = (defA?.tapMultiplier ?? 1) * (a.isGolden ? 3 : 1);
        const powB = (defB?.tapMultiplier ?? 1) * (b.isGolden ? 3 : 1);
        return powA - powB;
      });
  }, [pets, equippedPetIds]);

  const matchingTripleAvailable = useMemo(() => {
    const byType = new Map<string, PetInstance[]>();
    for (const inst of unequippedPetsSorted) {
      const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
      if (
        !def ||
        def.storeOnly ||
        def.id === 'minecraft_creeper' ||
        def.id === 'minecraft_skeleton' ||
        def.id === 'anime_frieza' ||
        FUSION_EXCLUSIVE_TOP_IDS.has(def.id)
      ) {
        continue;
      }
      const list = byType.get(inst.petId) ?? [];
      list.push(inst);
      byType.set(inst.petId, list);
    }
    for (const list of byType.values()) {
      if (list.length >= 3) {
        return list.slice(0, 3).map((p) => p.instanceId);
      }
    }
    return null;
  }, [unequippedPetsSorted]);

  const toggleSelectForFusion = (instanceId: string) => {
    if (equippedPetIds.includes(instanceId)) return;
    const clickedInst = pets.find((p) => p.instanceId === instanceId);
    if (!clickedInst) return;

    soundManager.playClick(soundEnabled);
    setFusionReward(null);

    const cleanPrev = selectedFusionIds.filter(
      (id) =>
        pets.some((p) => p.instanceId === id) && !equippedPetIds.includes(id)
    );

    if (cleanPrev.includes(instanceId)) {
      setFusionError(null);
      setSelectedFusionIds(cleanPrev.filter((id) => id !== instanceId));
      return;
    }

    if (clickedInst.petId === 'minecraft_steve') {
      setFusionError('ميصير! ستيف ماين كرافت لا يمكن دمجه ولا يخرج من الدمج.');
      return;
    }

    if (FUSION_EXCLUSIVE_TOP_IDS.has(clickedInst.petId)) {
      setFusionError('ميصير! الشخصيات الأسطورية النادرة (1%-3%) خاصة ببيض المستوى 25 فقط.');
      return;
    }

    const firstId = cleanPrev[0];
    const firstInst = firstId ? pets.find((p) => p.instanceId === firstId) : null;
    if (firstInst && firstInst.petId !== clickedInst.petId) {
      setFusionError(
        'ميصير تدمج بتات مختلفة! لازم 3 من نفس النوع بالضبط (مثل: سلايم + سلايم + سلايم).'
      );
      return;
    }

    setFusionError(null);
    if (cleanPrev.length >= 3) {
      setSelectedFusionIds([...cleanPrev.slice(1), instanceId]);
    } else {
      setSelectedFusionIds([...cleanPrev, instanceId]);
    }
  };

  const handleAutoSelectSameThree = () => {
    setFusionReward(null);
    if (!matchingTripleAvailable) {
      setFusionError(
        'تحتاج 3 بتات متشابهة من نفس النوع غير مجهزة (ما عدا ستيف والفلجر).'
      );
      return;
    }
    soundManager.playClick(soundEnabled);
    setFusionError(null);
    setSelectedFusionIds(matchingTripleAvailable);
  };

  const handleAttemptFusion = () => {
    if (validSelectedIds.length !== 3) return;
    const res = onFusePets(validSelectedIds);
    if (res.ok) {
      soundManager.playHatch(soundEnabled);
      setSelectedFusionIds([]);
      setFusionError(null);
      setFusionReward(res.pet);
    } else {
      setFusionError(res.error);
      setFusionReward(null);
    }
  };

  return (
    <div className="pb-4 pt-1 w-full space-y-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <span className="text-[11px] font-black text-amber-900">
          {pets.length} Pet في الحقيبة · ×{Math.round(totalTapMultiplier * 100) / 100}
        </span>
      </div>

      {/* Organized Sub-Tab Switcher */}
      <div className="grid grid-cols-2 gap-1.5 bg-amber-100 border-2 border-amber-300 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('bag');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            subTab === 'bag'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>حقيبتي ({pets.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('fusion');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            subTab === 'fusion'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>مختبر الدمج (3←1)</span>
        </button>
      </div>

      {/* Compact Active Boosts + Slots Strip */}
      <div className="bg-white border-2 border-amber-400 rounded-3xl p-3 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between text-xs font-black">
          <span className="flex items-center gap-1.5 text-amber-950">
            <Zap className="w-4 h-4 text-amber-500 fill-amber-400" />
            مضاعف النقر: ×{Math.round(totalTapMultiplier * 100) / 100}
          </span>
          <span className="text-emerald-800 font-mono tabular-nums">
            نشط {equippedPetIds.length}/{levelInfo.unlockedPetSlots}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {PET_SLOT_UNLOCK_LEVELS.map((reqLv, idx) => {
            const unlocked = idx < levelInfo.unlockedPetSlots;
            const filled = idx < equippedPetIds.length;
            return (
              <div
                key={reqLv}
                className={`rounded-xl py-1.5 px-1 border text-center text-[10px] font-black flex flex-col items-center justify-center ${
                  filled
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                    : unlocked
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-100 border-slate-300 text-slate-500'
                }`}
              >
                {unlocked ? (
                  <span>{filled ? `خانة ${idx + 1} ✓` : `خانة ${idx + 1}`}</span>
                ) : (
                  <span className="flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    Lv.{reqLv}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {subTab === 'fusion' ? (
        /* FUSION LAB VIEW */
        <div className="space-y-3">
          <div className="bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100 border-2 border-amber-500 rounded-3xl p-4 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>دمج 3 Pets متشابهة ← Pet أعلى</span>
              </h3>
              {matchingTripleAvailable && (
                <button
                  type="button"
                  onClick={handleAutoSelectSameThree}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 border border-amber-400 text-amber-950 text-[10px] font-black cursor-pointer flex items-center gap-1 shrink-0 active:scale-95"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>تحديد 3 متشابهة</span>
                </button>
              )}
            </div>

            <p className="text-[11px] font-bold text-amber-900 leading-relaxed">
              لازم تدمج <span className="font-black text-slate-900">3 من نفس الصنف فقط</span> (مثل: سلايم + سلايم + سلايم — ميصير تدمج أنواع مختلفة).{' '}
              <span className="text-rose-700 font-black">
                (ستيف 5% ونجوم Lv.25 تأتي من البيض فقط)
              </span>
            </p>

            {/* 3 Fusion Slots */}
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((slotIdx) => {
                const instId = validSelectedIds[slotIdx];
                const inst = instId ? pets.find((p) => p.instanceId === instId) : null;
                const def = inst ? PET_DEFINITIONS.find((d) => d.id === inst.petId) : null;

                return (
                  <div
                    key={slotIdx}
                    className={`rounded-2xl border-2 p-2 min-h-[82px] flex flex-col items-center justify-center text-center relative transition ${
                      def
                        ? 'bg-white border-amber-500 shadow-sm'
                        : 'bg-amber-50/70 border-dashed border-amber-400 text-amber-700'
                    }`}
                  >
                    {def && inst ? (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleSelectForFusion(inst.instanceId)}
                          aria-label="إزالة من الدمج"
                          className="absolute top-1 left-1 w-5 h-5 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <Pet3DIcon
                          fluent3dUrl={def.fluent3dUrl}
                          emoji={def.emoji}
                          className="w-9 h-9 mb-1"
                        />
                        <span className="text-[10px] font-black text-slate-900 truncate max-w-full">
                          {def.nameAr}
                        </span>
                        <span className="text-[9.5px] font-mono font-bold text-amber-700">
                          ×{inst.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier}
                        </span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 opacity-70 mb-0.5" />
                        <span className="text-[10px] font-bold">خانة {slotIdx + 1}</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {fusionValidation && !fusionValidation.ok && (
              <div className="bg-rose-100 border-2 border-rose-400 rounded-2xl px-3 py-2 flex items-center gap-2 text-[11px] font-black text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{fusionValidation.reason}</span>
              </div>
            )}

            {fusionError && (!fusionValidation || fusionValidation.ok) && (
              <div className="bg-rose-100 border-2 border-rose-400 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-black text-rose-900">
                <span className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{fusionError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFusionError(null)}
                  className="p-0.5 rounded-full hover:bg-rose-200 cursor-pointer shrink-0"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={
                validSelectedIds.length !== 3 ||
                Boolean(fusionValidation && !fusionValidation.ok)
              }
              onClick={handleAttemptFusion}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 shadow-md ${
                validSelectedIds.length === 3 && fusionValidation?.ok
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.98] text-slate-950 cursor-pointer border-2 border-amber-600'
                  : 'bg-slate-200 text-slate-500 border-2 border-slate-300 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {validSelectedIds.length === 3
                  ? fusionValidation?.ok
                    ? `دمج 3 ← ${fusionValidation.nextPet.nameAr} (×${fusionValidation.nextPet.tapMultiplier})`
                    : 'ميصير الدمج!'
                  : unequippedPetsSorted.length < 3
                  ? `تحتاج 3 Pets متشابهة (المتاح ${unequippedPetsSorted.length}/3)`
                  : `اختر ${3 - validSelectedIds.length} Pet من نفس النوع (${validSelectedIds.length}/3)`}
              </span>
            </button>

            {fusionReward && (
              <div className="bg-emerald-600 text-white rounded-2xl p-3 border-2 border-emerald-300 shadow-lg flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/95 flex items-center justify-center p-1 shrink-0 shadow">
                    <Pet3DIcon
                      fluent3dUrl={fusionReward.fluent3dUrl}
                      emoji={fusionReward.emoji}
                      className="w-9 h-9"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-emerald-100 block">
                      ✨ مبروك! نتج عن الدمج:
                    </span>
                    <p className="text-xs font-black truncate">
                      {fusionReward.nameAr} (قوة ×{fusionReward.tapMultiplier})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFusionReward(null)}
                  aria-label="إغلاق النتيجة"
                  className="p-1.5 rounded-full bg-emerald-700 hover:bg-emerald-500 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Selectable Unequipped Pets List */}
          <div className="space-y-2">
            <h4 className="text-xs font-black text-amber-950 px-1">
              اضغط لاختيار 3 Pets متشابهة غير مجهزة ({unequippedPetsSorted.length}):
            </h4>
            {unequippedPetsSorted.length === 0 ? (
              <div className="bg-white border-2 border-amber-300 rounded-3xl p-6 text-center text-xs font-bold text-amber-900">
                لا توجد Pets غير مجهزة متاحة للدمج حالياً.
              </div>
            ) : (
              unequippedPetsSorted.map((instance) => {
                const petDef = PET_DEFINITIONS.find((p) => p.id === instance.petId);
                if (!petDef) return null;
                const isSelected = validSelectedIds.includes(instance.instanceId);
                const isMismatched =
                  Boolean(selectedTypePetId) && selectedTypePetId !== instance.petId;
                const isBlockedExclusive = FUSION_EXCLUSIVE_TOP_IDS.has(instance.petId);
                const rarityInfo = getRarityLabel(petDef.rarity);
                const multiplier = instance.isGolden ? petDef.tapMultiplier * 3 : petDef.tapMultiplier;

                return (
                  <button
                    key={instance.instanceId}
                    type="button"
                    onClick={() => toggleSelectForFusion(instance.instanceId)}
                    className={`w-full border-2 rounded-2xl p-2.5 flex items-center justify-between gap-2 text-right transition cursor-pointer active:scale-[0.99] ${
                      isSelected
                        ? 'bg-amber-200 border-amber-600 shadow-sm'
                        : isMismatched || isBlockedExclusive
                        ? 'bg-slate-100 border-slate-200 opacity-65'
                        : 'bg-white border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-10 h-10 rounded-xl ${rarityInfo.bg} flex items-center justify-center p-1 border shrink-0`}>
                        <Pet3DIcon fluent3dUrl={petDef.fluent3dUrl} emoji={petDef.emoji} className="w-7 h-7" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">
                          {instance.isGolden ? '⭐ ' : ''}{petDef.nameAr}
                        </p>
                        <span className="text-[10.5px] font-mono font-bold text-amber-800">
                          ×{multiplier} · {rarityInfo.label}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 ${
                        isSelected
                          ? 'bg-amber-600 text-white'
                          : isBlockedExclusive || isMismatched
                          ? 'bg-rose-100 text-rose-700 border border-rose-300'
                          : 'bg-amber-100 text-amber-950 border border-amber-300'
                      }`}
                    >
                      {isSelected
                        ? 'تم الاختيار ✓'
                        : isBlockedExclusive
                        ? 'ميصير'
                        : isMismatched
                        ? 'نوع مختلف'
                        : 'اختيار'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* INVENTORY & EQUIP VIEW (Equip, Sell for Cash, or Fuse — no delete) */
        <div className="space-y-2.5">
          <div className="bg-emerald-50/90 border border-emerald-300 rounded-2xl px-3 py-1.5 text-[10.5px] font-bold text-emerald-900 flex items-center justify-between gap-2">
            <span>يمكنك تجهيز البتات، أو بيعها مقابل كاش، أو دمج 3 متشابهة</span>
            <span className="font-mono font-black text-emerald-700 shrink-0">{pets.length}</span>
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-1.5 mobile-scroll-x pb-1">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'christmas', label: '🎄 كرسمس' },
              { id: 'common', label: 'عادي' },
              { id: 'rare', label: 'نادر' },
              { id: 'mythic', label: 'أبطال' },
              { id: 'minecraft', label: 'ماين كرافت' },
              { id: 'minecraft_pro', label: 'ماين كرافت Lv.25' },
              { id: 'anime', label: 'أنمي Lv.25' },
              { id: 'epic', label: 'المتجر' },
            ].map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => setFilterRarity(tab.id)}
                className={`px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 active:scale-95 ${
                  filterRarity === tab.id
                    ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                    : 'bg-white text-amber-900 hover:bg-amber-100 border border-amber-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredPets.length === 0 ? (
            <div className="bg-white border-2 border-amber-400 rounded-3xl p-8 text-center text-amber-900">
              <Shield className="w-10 h-10 mx-auto mb-2 opacity-60 text-amber-600" />
              <p className="text-xs font-bold">لا توجد Pets مطابقة في المخزون. افتح بيضة من السوق!</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPets.map((instance) => {
                const petDef = PET_DEFINITIONS.find((p) => p.id === instance.petId);
                if (!petDef) return null;

                const isEquipped = equippedPetIds.includes(instance.instanceId);
                const rarityInfo = getRarityLabel(petDef.rarity);
                const sellRefund = getSellRefund(petDef.rarity, Boolean(instance.isGolden));
                const multiplier = instance.isGolden ? petDef.tapMultiplier * 3 : petDef.tapMultiplier;

                return (
                  <div
                    key={instance.instanceId}
                    className={`border-2 rounded-3xl p-3 flex items-center justify-between gap-2 shadow-sm transition ${
                      instance.isGolden
                        ? 'bg-amber-100 border-amber-500'
                        : 'bg-white border-amber-300'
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
                          <span className="text-[10px] font-bold text-slate-500">
                            · {rarityInfo.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-amber-800">
                          ×{multiplier} نقر
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick(soundEnabled);
                          onToggleEquip(instance.instanceId);
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-2xl text-[11px] font-black transition cursor-pointer flex items-center gap-1 active:scale-95 ${
                          isEquipped
                            ? 'bg-emerald-500 text-white shadow-md'
                            : 'bg-amber-50 hover:bg-amber-100 text-slate-800 border-2 border-amber-300'
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>{isEquipped ? 'نشط' : 'تجهيز'}</span>
                      </button>

                      {!isEquipped && (
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playExchange(soundEnabled);
                            onSellPet(instance.instanceId, sellRefund);
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black font-mono shadow-sm transition cursor-pointer flex items-center gap-1 active:scale-95"
                          title={`بيع مقابل $${sellRefund}`}
                          aria-label={`بيع مقابل $${sellRefund}`}
                        >
                          <DollarSign className="w-3.5 h-3.5 shrink-0" />
                          <span>بيع {sellRefund.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

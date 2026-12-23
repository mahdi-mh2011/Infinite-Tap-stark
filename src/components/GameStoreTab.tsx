import React, { useState } from 'react';
import { ArrowRight, Check, CreditCard, Info, ShieldCheck, Sparkles, Star, Zap } from 'lucide-react';
import { soundManager } from '../utils/audio';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { EggTier, PetDefinition, PetInstance } from '../types';
import { PET_DEFINITIONS, EGG_TIERS } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';

interface GameStoreTabProps {
  soundEnabled: boolean;
  autoTapEnabled?: boolean;
  autoTapExpiresAt?: number | null;
  onBackToHome: () => void;
  onPurchaseStorePet?: (petDef: PetDefinition, priceIqd: number, instanceId: string) => void;
}

interface SubscriptionPlan {
  id: 'week' | 'month' | 'quarter';
  label: string;
  durationLabel: string;
  priceIqd: number;
  badge?: string;
}

interface RealMoneyPetOffer {
  id: string;
  name: string;
  priceIqd: number;
  guaranteedMultiplier: number;
  description: string;
  emoji: string;
  fluent3dUrl: string;
  rarity: 'epic' | 'mythic';
}

const AUTO_TAP_PLANS: SubscriptionPlan[] = [
  {
    id: 'week',
    label: 'أسبوع',
    durationLabel: '7 أيام',
    priceIqd: 500,
  },
  {
    id: 'month',
    label: 'شهر',
    durationLabel: '30 يوم',
    priceIqd: 1500,
    badge: 'الأكثر طلباً',
  },
  {
    id: 'quarter',
    label: '3 أشهر',
    durationLabel: '90 يوم',
    priceIqd: 3000,
    badge: 'أفضل توفير',
  },
];

const REAL_MONEY_PET_OFFERS: RealMoneyPetOffer[] = [
  {
    id: 'store_pet_50',
    name: 'حيوان الأبطال الخارق (قوة 50)',
    priceIqd: 2000,
    guaranteedMultiplier: 50.0,
    description: 'حيوان عشوائي خاص بمتجر الدفع الحقيقي يمنحك قوة ن接著قرة خارقة بقوة ×50.0!',
    emoji: '🐅',
    fluent3dUrl: 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Tiger/3D/tiger_3d.png',
    rarity: 'epic',
  },
  {
    id: 'store_pet_65',
    name: 'وحش الأساطير المطلق (قوة 65)',
    priceIqd: 3500,
    guaranteedMultiplier: 65.0,
    description: 'الوحش الأقوى في متجر الدفع الحقيقي يمنحك مضاعف نقر أسطوري بقوة ×65.0!',
    emoji: '🦖',
    fluent3dUrl: 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/T-Rex/3D/t-rex_3d.png',
    rarity: 'mythic',
  },
];

export const GameStoreTab: React.FC<GameStoreTabProps> = ({
  soundEnabled,
  autoTapEnabled = false,
  autoTapExpiresAt = null,
  onBackToHome,
  onPurchaseStorePet,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('month');
  const [selectedPetOfferId, setSelectedPetOfferId] = useState<string>('store_pet_50');
  const [showGatewayNote, setShowGatewayNote] = useState(false);
  const [purchaseToast, setPurchaseToast] = useState<string | null>(null);

  const selectedPlan =
    AUTO_TAP_PLANS.find((plan) => plan.id === selectedPlanId) ?? AUTO_TAP_PLANS[0];

  const selectedPetOffer =
    REAL_MONEY_PET_OFFERS.find((offer) => offer.id === selectedPetOfferId) ?? REAL_MONEY_PET_OFFERS[0];

  const handleBuyStorePet = () => {
    soundManager.playHatch(soundEnabled);
    const instanceId = 'store_pet_' + Math.random().toString(36).substring(2, 9);
    
    // Create custom PetDefinition with the exact requested multiplier
    const customPetDef: PetDefinition = {
      id: `custom_real_money_${selectedPetOffer.guaranteedMultiplier}_${Math.random().toString(36).substring(2, 6)}`,
      nameAr: selectedPetOffer.name,
      nameEn: `Store Pet x${selectedPetOffer.guaranteedMultiplier}`,
      rarity: selectedPetOffer.rarity,
      tapMultiplier: selectedPetOffer.guaranteedMultiplier,
      cpsBonus: 0,
      description: selectedPetOffer.description,
      emoji: selectedPetOffer.emoji,
      fluent3dUrl: selectedPetOffer.fluent3dUrl,
    };

    if (onPurchaseStorePet) {
      onPurchaseStorePet(customPetDef, selectedPetOffer.priceIqd, instanceId);
    }

    setPurchaseToast(`🎉 تم شراء وحصلت على ${selectedPetOffer.name} بنجاح (قوة ×${selectedPetOffer.guaranteedMultiplier})!`);
    window.setTimeout(() => setPurchaseToast(null), 3500);
  };

  return (
    <div className="pb-4 pt-1 w-full space-y-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-900 text-amber-300 text-[10px] font-black border border-emerald-700 shadow-sm">
          <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
          <span>دفع حقيقي • د.ع</span>
        </span>
      </div>

      {purchaseToast && (
        <div className="bg-emerald-600 text-white p-3 rounded-2xl text-xs font-black text-center shadow-lg flex items-center justify-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4" />
          <span>{purchaseToast}</span>
        </div>
      )}

      {/* Distinct Official Game Store Header */}
      <div className="bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 border-2 border-amber-400 rounded-3xl p-4 shadow-md text-center text-white relative overflow-hidden">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 border-2 border-white/60 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-md">
          <CreditCard className="w-6 h-6" />
        </div>
        <h2 className="text-base font-black text-amber-300 tracking-wide">
          مـتـجـر اللعبة المدفوع
        </h2>
        <p className="text-[11px] font-bold text-emerald-100 mt-1">
          اشترِ اشتراكات التكبيس التلقائي وحيوانات Pets الخارقة (قوة 50 و 65) بفلوس حقيقية
        </p>
        <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold text-amber-200">
          <ShieldCheck className="w-3 h-3" />
          <span>بوابة الدفع قيد الإعداد حالياً</span>
        </div>
      </div>

      {/* Live Subscription Countdown Status Panel */}
      <SubscriptionStatusCard
        autoTapEnabled={autoTapEnabled}
        autoTapExpiresAt={autoTapExpiresAt}
      />

      {/* Real-Money Pets Store Card */}
      <div className="bg-gradient-to-b from-white to-purple-50/70 border-2 border-purple-500 rounded-3xl p-4 shadow-md space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 border-2 border-purple-300 flex items-center justify-center text-white shadow-sm shrink-0">
            <Sparkles className="w-7 h-7 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block px-2 py-0.5 rounded-full bg-purple-900 text-amber-300 text-[9px] font-black mb-1">
              حيوانات حصرية • قوة خارقة
            </span>
            <h3 className="text-sm font-black text-slate-900 leading-tight">
              متجر Pets الخارقة (دفع حقيقي)
            </h3>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5 leading-snug">
              احصل فوراً على حيوانات Pets مميزة بقوة نقر 50 أو 65 لتتضاعف قوتك بشكل جنوني.
            </p>
          </div>
        </div>

        {/* Pet Offer Selection Cards */}
        <div className="grid grid-cols-2 gap-2">
          {REAL_MONEY_PET_OFFERS.map((offer) => {
            const isSelected = offer.id === selectedPetOffer.id;
            return (
              <button
                key={offer.id}
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setSelectedPetOfferId(offer.id);
                }}
                className={`rounded-2xl p-3 border-2 text-center transition cursor-pointer active:scale-95 flex flex-col items-center justify-between ${
                  isSelected
                    ? 'bg-purple-50 border-purple-600 shadow-md ring-2 ring-purple-300/60'
                    : 'bg-white border-slate-200 hover:border-purple-300'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center p-1 mb-1 shadow-inner">
                  <Pet3DIcon fluent3dUrl={offer.fluent3dUrl} emoji={offer.emoji} className="w-10 h-10" />
                </div>
                <span className="text-xs font-black text-slate-900 leading-tight">
                  {offer.name}
                </span>
                <span className="text-[10px] font-bold text-purple-700 font-mono my-1">
                  ×{offer.guaranteedMultiplier} قوة
                </span>
                <span className="text-xs font-black font-mono text-amber-800">
                  {offer.priceIqd.toLocaleString()} د.ع
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-purple-50 border-2 border-purple-300 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-black text-purple-950 truncate">
              {selectedPetOffer.name}
            </span>
            <span className="text-[10px] font-bold text-purple-700">
              مضاعف نقر فوري ×{selectedPetOffer.guaranteedMultiplier}
            </span>
          </div>
          <span className="text-base font-black text-purple-800 font-mono shrink-0">
            {selectedPetOffer.priceIqd.toLocaleString()} د.ع
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            handleBuyStorePet();
          }}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-md"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>
            شراء {selectedPetOffer.name} — {selectedPetOffer.priceIqd.toLocaleString()} د.ع (تجربة فورية)
          </span>
        </button>
      </div>

      {/* Auto-Tap Subscription Plans Card */}
      <div className="bg-gradient-to-b from-white to-amber-50/70 border-2 border-emerald-500 rounded-3xl p-4 shadow-md">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-300 border-2 border-amber-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
            <Zap className="w-7 h-7 fill-slate-950 text-amber-200" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-900 text-amber-300 text-[9px] font-black mb-1">
              اشتراك رسمي • قريباً
            </span>
            <h3 className="text-sm font-black text-slate-900 leading-tight">
              اشتراك التكبيس التلقائي
            </h3>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5 leading-snug">
              اختر المدة المناسبة لتفعيل التكبيس التلقائي المستمر بدلاً من النقر اليدوي.
            </p>
          </div>
        </div>

        {/* 3 Subscription Tiers */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          {AUTO_TAP_PLANS.map((plan) => {
            const isSelected = plan.id === selectedPlan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setSelectedPlanId(plan.id);
                }}
                className={`relative rounded-2xl p-2.5 border-2 text-center transition cursor-pointer active:scale-95 flex flex-col items-center justify-between min-h-[104px] ${
                  isSelected
                    ? 'bg-emerald-50 border-emerald-600 shadow-md ring-2 ring-emerald-300/60'
                    : 'bg-white border-amber-300 hover:border-emerald-400'
                }`}
              >
                {plan.badge && (
                  <span
                    className={`absolute -top-2.5 px-1.5 py-0.5 rounded-full text-[8.5px] font-black whitespace-nowrap shadow-sm ${
                      plan.id === 'quarter'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {plan.badge}
                  </span>
                )}

                <span className="text-xs font-black text-slate-900 mt-1">
                  {plan.label}
                </span>
                <span className="text-[9.5px] font-bold text-slate-500">
                  {plan.durationLabel}
                </span>
                <span
                  className={`text-xs font-black font-mono leading-tight ${
                    isSelected ? 'text-emerald-700' : 'text-amber-800'
                  }`}
                >
                  {plan.priceIqd.toLocaleString()} د.ع
                </span>

                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center mt-0.5 ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-slate-50'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5" />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Plan Summary */}
        <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl px-3.5 py-2.5 flex items-center justify-between mb-3">
          <div className="flex flex-col">
            <span className="text-xs font-black text-emerald-950">
              باقة {selectedPlan.label}
            </span>
            <span className="text-[10px] font-bold text-emerald-700">
              لمدة {selectedPlan.durationLabel}
            </span>
          </div>
          <span className="text-lg font-black text-emerald-700 font-mono">
            {selectedPlan.priceIqd.toLocaleString()} د.ع
          </span>
        </div>

        {autoTapEnabled ? (
          <div className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black text-xs text-center shadow-sm flex items-center justify-center gap-1.5">
            <Zap className="w-4 h-4 fill-amber-300 text-amber-200" />
            <span>مفعّل في حسابك ✓ (هدية من الإدارة)</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(soundEnabled);
              setShowGatewayNote(true);
            }}
            className="w-full py-3 rounded-2xl bg-slate-200 hover:bg-slate-300 active:scale-[0.98] border-2 border-slate-300 text-slate-800 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <CreditCard className="w-4 h-4 text-emerald-700" />
            <span>
              اشتراك {selectedPlan.label} — {selectedPlan.priceIqd.toLocaleString()} د.ع (بوابة الدفع قريباً)
            </span>
          </button>
        )}

        {showGatewayNote && (
          <div className="mt-3 bg-sky-50 border-2 border-sky-300 rounded-2xl p-3 flex items-start gap-2 text-[11px] font-bold text-sky-900">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              لا توجد بوابة دفع إلكتروني مربوطة حالياً. لم يتم خصم أي مبلغ، وسيتم تفعيل شراء{' '}
              <strong>
                اشتراك التكبيس التلقائي — باقة {selectedPlan.label} ({selectedPlan.priceIqd.toLocaleString()} د.ع)
              </strong>{' '}
              فور ربط بوابة الدفع.
            </p>
          </div>
        )}
      </div>

      {/* Tiny Brand Credit */}
      <div className="text-center text-[10px] font-bold text-slate-500 pt-1">
        مـتـجـر Infinite Tap الرسمي • STARK
      </div>
    </div>
  );
};

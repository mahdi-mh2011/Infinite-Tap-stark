import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CreditCard,
  Crown,
  Info,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { soundManager } from '../utils/audio';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { PetDefinition } from '../types';
import { PET_DEFINITIONS } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import { AUTO_TAP_CLICKS_PER_SECOND } from '../utils/subscription';

interface GameStoreTabProps {
  soundEnabled: boolean;
  autoTapEnabled?: boolean;
  autoTapExpiresAt?: number | null;
  isFreeStoreOwner?: boolean;
  petsCount?: number;
  onBackToHome: () => void;
  onPurchaseStorePet?: (
    petDef: PetDefinition,
    priceIqd: number,
    instanceId: string
  ) => boolean;
  onActivateFreeAutoTap?: (
    duration: 'week' | 'month' | 'quarter' | 'unlimited'
  ) => Promise<boolean>;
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
  rarity: 'epic' | 'mythic' | 'minecraft';
  featuredLabel?: string;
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
    description: 'حيوان حصري بمتجر الدفع الحقيقي يمنحك قوة نقر خارقة بقوة ×50.0!',
    emoji: '🐅',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Tiger/3D/tiger_3d.png',
    rarity: 'epic',
  },
  {
    id: 'store_pet_65',
    name: 'وحش الأساطير المطلق (قوة 65)',
    priceIqd: 3500,
    guaranteedMultiplier: 65.0,
    description: 'وحش حصري في متجر الدفع الحقيقي يمنحك مضاعف نقر أسطوري بقوة ×65.0!',
    emoji: '🦖',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/T-Rex/3D/t-rex_3d.png',
    rarity: 'mythic',
    featuredLabel: 'الأقوى في المتجر',
  },
];

export const GameStoreTab: React.FC<GameStoreTabProps> = ({
  soundEnabled,
  autoTapEnabled = false,
  autoTapExpiresAt = null,
  isFreeStoreOwner = false,
  petsCount = 0,
  onBackToHome,
  onPurchaseStorePet,
  onActivateFreeAutoTap,
}) => {
  const [storeSection, setStoreSection] = useState<'pets' | 'autotap'>('pets');
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('month');
  const [selectedPetOfferId, setSelectedPetOfferId] = useState<string>('store_pet_65');
  const [showGatewayNote, setShowGatewayNote] = useState(false);
  const [showPetGatewayNote, setShowPetGatewayNote] = useState(false);
  const [purchaseToast, setPurchaseToast] = useState<string | null>(null);
  const [activatingSub, setActivatingSub] = useState(false);

  const selectedPlan =
    AUTO_TAP_PLANS.find((plan) => plan.id === selectedPlanId) ?? AUTO_TAP_PLANS[0];

  const selectedPetOffer =
    REAL_MONEY_PET_OFFERS.find((offer) => offer.id === selectedPetOfferId) ??
    REAL_MONEY_PET_OFFERS[0];

  const showToast = (msg: string) => {
    setPurchaseToast(msg);
    window.setTimeout(() => setPurchaseToast(null), 3200);
  };

  const handleBuyStorePet = () => {
    soundManager.playClick(soundEnabled);

    if (!isFreeStoreOwner) {
      setShowPetGatewayNote(true);
      return;
    }

    if (petsCount >= 200) {
      showToast('⚠️ حقيبة Pets ممتلئة (200/200). بِع أو ادمج بعض Pets أولاً!');
      return;
    }

    const instanceId =
      'store_pet_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);

    const canonicalDef = PET_DEFINITIONS.find((p) => p.id === selectedPetOffer.id) ?? {
      id: selectedPetOffer.id,
      nameAr: selectedPetOffer.name,
      nameEn: `Store Pet x${selectedPetOffer.guaranteedMultiplier}`,
      rarity: selectedPetOffer.rarity,
      tapMultiplier: selectedPetOffer.guaranteedMultiplier,
      cpsBonus: 0,
      description: selectedPetOffer.description,
      emoji: selectedPetOffer.emoji,
      fluent3dUrl: selectedPetOffer.fluent3dUrl,
      storeOnly: true,
    };

    const ok = onPurchaseStorePet
      ? onPurchaseStorePet(canonicalDef, selectedPetOffer.priceIqd, instanceId)
      : false;

    if (ok) {
      soundManager.playHatch(soundEnabled);
      showToast(
        `👑 تم إضافة ${selectedPetOffer.name} مجاناً لحسابك (قوة ×${selectedPetOffer.guaranteedMultiplier})!`
      );
    }
  };

  const handleActivateOwnerSub = async (
    duration: 'week' | 'month' | 'quarter' | 'unlimited'
  ) => {
    soundManager.playClick(soundEnabled);
    if (!isFreeStoreOwner || !onActivateFreeAutoTap) {
      setShowGatewayNote(true);
      return;
    }
    setActivatingSub(true);
    try {
      const ok = await onActivateFreeAutoTap(duration);
      if (ok) {
        soundManager.playHatch(soundEnabled);
        const label =
          duration === 'unlimited'
            ? 'اشتراك مفتوح لا نهائي'
            : duration === 'week'
            ? 'أسبوع'
            : duration === 'month'
            ? 'شهر'
            : '3 أشهر';
        showToast(`⚡ تم تفعيل التكبيس التلقائي (${label}) مجاناً لحساب المالك!`);
      }
    } finally {
      setActivatingSub(false);
    }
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

        {isFreeStoreOwner ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black border border-amber-500 shadow-sm">
            <Crown className="w-3 h-3 fill-slate-950" />
            <span>حساب المالك • مجاني لا نهائي</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-900 text-amber-300 text-[10px] font-black border border-emerald-700 shadow-sm">
            <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
            <span>دفع حقيقي • د.ع</span>
          </span>
        )}
      </div>

      {purchaseToast && (
        <div className="bg-emerald-600 text-white p-3 rounded-2xl text-xs font-black text-center shadow-lg flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{purchaseToast}</span>
        </div>
      )}

      {/* Store Header */}
      <div className="bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 border-2 border-amber-400 rounded-3xl p-4 shadow-md text-center text-white">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 border-2 border-white/60 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-md">
          {isFreeStoreOwner ? (
            <Crown className="w-5 h-5" />
          ) : (
            <CreditCard className="w-5 h-5" />
          )}
        </div>
        <h2 className="text-base font-black text-amber-300 tracking-wide">
          مـتـجـر اللعبة المدفوع
        </h2>
        <p className="text-[11px] font-bold text-emerald-100 mt-1">
          {isFreeStoreOwner
            ? 'وصول مجاني لا نهائي حصري لحسابك (بدون دفع)'
            : 'Pets الحصرية الخارقة (قوة ×50 و ×65) واشتراكات التكبيس التلقائي'}
        </p>
        {!isFreeStoreOwner && (
          <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold text-amber-200">
            <ShieldCheck className="w-3 h-3" />
            <span>بوابة الدفع قيد الإعداد حالياً</span>
          </div>
        )}
      </div>

      {/* Organized Segmented Switcher for Store Sections */}
      <div className="grid grid-cols-2 gap-1.5 bg-amber-100/90 border-2 border-amber-300 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setStoreSection('pets');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            storeSection === 'pets'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Pets المتجر (×50–×65)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setStoreSection('autotap');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            storeSection === 'autotap'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>التكبيس التلقائي</span>
        </button>
      </div>

      {storeSection === 'pets' ? (
        /* Real-Money Pets Store Section */
        <div className="bg-gradient-to-b from-white to-purple-50/70 border-2 border-purple-500 rounded-3xl p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 leading-tight">
                متجر Pets الأسطورية
              </h3>
              <p className="text-[11px] font-bold text-slate-600 mt-0.5">
                اختر الـ Pet لإضافته لحسابك فوراً عند تفعيل الدفع
              </p>
            </div>
            <span className="text-[10px] font-black text-purple-800 whitespace-nowrap">
              قوة ×50 إلى ×65
            </span>
          </div>

          {/* 2 Exclusive Store Pet Offer Rows */}
          <div className="space-y-2">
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
                  className={`w-full rounded-2xl p-3 border-2 text-right transition cursor-pointer active:scale-[0.99] flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-purple-50 border-purple-600 shadow-md ring-2 ring-purple-300/60'
                      : 'bg-white border-slate-200 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center p-1 shrink-0 shadow-inner">
                      <Pet3DIcon
                        fluent3dUrl={offer.fluent3dUrl}
                        emoji={offer.emoji}
                        className="w-10 h-10"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-900 truncate">
                          {offer.name}
                        </span>
                        {offer.featuredLabel && (
                          <span className="text-[9px] font-black text-emerald-700">
                            · {offer.featuredLabel}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-purple-700 font-mono block mt-0.5">
                        قوة النقر: ×{offer.guaranteedMultiplier}
                      </span>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <span className="text-xs font-black font-mono text-amber-800 block tabular-nums">
                      {offer.priceIqd.toLocaleString()} د.ع
                    </span>
                    {isFreeStoreOwner && (
                      <span className="text-[10px] font-black text-emerald-700 block">
                        مجاني 👑
                      </span>
                    )}
                  </div>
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
            <span className="text-base font-black text-purple-800 font-mono shrink-0 tabular-nums">
              {isFreeStoreOwner
                ? '0 د.ع (لا نهائي)'
                : `${selectedPetOffer.priceIqd.toLocaleString()} د.ع`}
            </span>
          </div>

          {isFreeStoreOwner ? (
            <button
              type="button"
              onClick={handleBuyStorePet}
              className="w-full min-h-[44px] py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-105 active:scale-[0.98] text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-md border-2 border-amber-600"
            >
              <Crown className="w-4 h-4" />
              <span>إضافة {selectedPetOffer.name} مجاناً (لا نهائي)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBuyStorePet}
              className="w-full min-h-[44px] py-3 rounded-2xl bg-slate-200 hover:bg-slate-300 active:scale-[0.98] border-2 border-slate-300 text-slate-800 font-black text-xs transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4 text-purple-700" />
              <span>
                شراء {selectedPetOffer.name} — {selectedPetOffer.priceIqd.toLocaleString()} د.ع
              </span>
            </button>
          )}

          {showPetGatewayNote && !isFreeStoreOwner && (
            <div className="bg-sky-50 border-2 border-sky-300 rounded-2xl p-3 flex items-start gap-2 text-[11px] font-bold text-sky-900">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                لا توجد بوابة دفع إلكتروني مربوطة حالياً. لم يتم خصم أي مبلغ، وسيتاح شراء{' '}
                <strong>
                  {selectedPetOffer.name} ({selectedPetOffer.priceIqd.toLocaleString()} د.ع)
                </strong>{' '}
                فور ربط بوابة الدفع.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Auto-Tap Subscription Plans Section */
        <div className="space-y-3">
          <SubscriptionStatusCard
            autoTapEnabled={autoTapEnabled}
            autoTapExpiresAt={autoTapExpiresAt}
          />

          <div className="bg-gradient-to-b from-white to-amber-50/70 border-2 border-emerald-500 rounded-3xl p-4 shadow-md">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-300 border-2 border-amber-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
                <Zap className="w-6 h-6 fill-slate-950 text-amber-200" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-black text-slate-900 leading-tight">
                  اشتراك التكبيس التلقائي
                </h3>
                <p className="text-[11px] font-bold text-slate-600 mt-0.5 leading-snug">
                  تفعيل التكبيس التلقائي بسرعة {AUTO_TAP_CLICKS_PER_SECOND} ضغطات في الثانية.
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
                      className={`text-xs font-black font-mono leading-tight tabular-nums ${
                        isSelected ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {isFreeStoreOwner ? 'مجاني 👑' : `${plan.priceIqd.toLocaleString()} د.ع`}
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
              <span className="text-lg font-black text-emerald-700 font-mono tabular-nums">
                {isFreeStoreOwner ? '0 د.ع (مجاني)' : `${selectedPlan.priceIqd.toLocaleString()} د.ع`}
              </span>
            </div>

            {isFreeStoreOwner ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={activatingSub}
                  onClick={() => void handleActivateOwnerSub(selectedPlan.id)}
                  className="w-full min-h-[44px] py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-105 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Zap className="w-4 h-4 fill-amber-300 text-amber-200" />
                  <span>
                    {activatingSub
                      ? 'جاري التفعيل...'
                      : `تفعيل باقة ${selectedPlan.label} مجاناً الآن`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={activatingSub}
                  onClick={() => void handleActivateOwnerSub('unlimited')}
                  className="w-full min-h-[42px] py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] border-2 border-amber-500 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Crown className="w-4 h-4" />
                  <span>تفعيل اشتراك مفتوح لا نهائي مجاناً</span>
                </button>
              </div>
            ) : autoTapEnabled ? (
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
                className="w-full min-h-[44px] py-3 rounded-2xl bg-slate-200 hover:bg-slate-300 active:scale-[0.98] border-2 border-slate-300 text-slate-800 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-4 h-4 text-emerald-700" />
                <span>
                  اشتراك {selectedPlan.label} — {selectedPlan.priceIqd.toLocaleString()} د.ع (قريباً)
                </span>
              </button>
            )}

            {showGatewayNote && !isFreeStoreOwner && (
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
        </div>
      )}

      {/* Brand Credit */}
      <div className="text-center text-[10px] font-bold text-slate-500 pt-1">
        مـتـجـر Infinite Tap الرسمي · STARK
      </div>
    </div>
  );
};

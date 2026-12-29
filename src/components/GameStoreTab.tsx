import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Coins,
  Crown,
  DollarSign,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { soundManager } from '../utils/audio';
import { SubscriptionStatusCard } from './SubscriptionStatusCard';
import { PetDefinition } from '../types';
import { PET_DEFINITIONS } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import {
  AUTO_TAP_CLICKS_PER_SECOND,
  INFINITY_TAB_ONE_CASH_BONUS,
  INFINITY_TAB_ONE_NAME,
  INFINITY_TAB_ONE_PLANS,
  SubscriptionDurationKey,
  getInfinityTabOnePlanPriceCash,
} from '../utils/subscription';

type StoreSection = 'points' | 'cash' | 'pets' | 'infinity';

interface CurrencyPack {
  id: string;
  label: string;
  amount: number;
  priceIqd: number;
  bonusLabel?: string;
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

const POINTS_PACKS: CurrencyPack[] = [
  { id: 'pts_50k', label: 'باقة البداية', amount: 50_000, priceIqd: 1_000 },
  { id: 'pts_250k', label: 'باقة التقدم', amount: 250_000, priceIqd: 3_000, bonusLabel: 'الأكثر طلباً' },
  { id: 'pts_1m', label: 'باقة الأبطال', amount: 1_000_000, priceIqd: 10_000, bonusLabel: 'توفير 50%' },
  { id: 'pts_5m', label: 'باقة الأساطير', amount: 5_000_000, priceIqd: 35_000, bonusLabel: 'أفضل قيمة' },
];

const CASH_PACKS: CurrencyPack[] = [
  { id: 'cash_1k', label: 'حقيبة صغيرة', amount: 1_000, priceIqd: 1_000 },
  { id: 'cash_5k', label: 'حقيبة متوسطة', amount: 5_000, priceIqd: 3_000, bonusLabel: 'الأكثر طلباً' },
  { id: 'cash_20k', label: 'خزنة كبيرة', amount: 20_000, priceIqd: 10_000, bonusLabel: 'توفير 50%' },
  { id: 'cash_100k', label: 'خزنة الأساطير', amount: 100_000, priceIqd: 35_000, bonusLabel: 'أفضل قيمة' },
];

const REAL_MONEY_PET_OFFERS: RealMoneyPetOffer[] = [
  {
    id: 'store_pet_50',
    name: 'حيوان الأبطال الخارق',
    priceIqd: 5_000,
    guaranteedMultiplier: 50.0,
    description: 'حيوان حصري يمنحك قوة نقر خارقة بقوة ×50.0!',
    emoji: '🐅',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Tiger/3D/tiger_3d.png',
    rarity: 'epic',
  },
  {
    id: 'store_pet_65',
    name: 'وحش الأساطير المطلق',
    priceIqd: 10_000,
    guaranteedMultiplier: 65.0,
    description: 'وحش حصري يمنحك مضاعف نقر أسطوري بقوة ×65.0!',
    emoji: '🦖',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/T-Rex/3D/t-rex_3d.png',
    rarity: 'mythic',
    featuredLabel: 'الأقوى في المتجر',
  },
];

interface GameStoreTabProps {
  soundEnabled: boolean;
  points?: number;
  cash?: number;
  isSignedIn?: boolean;
  starkId?: string | null;
  autoTapEnabled?: boolean;
  autoTapExpiresAt?: number | null;
  infinityTabOneEnabled?: boolean;
  infinityTabOneExpiresAt?: number | null;
  isFreeStoreOwner?: boolean;
  petsCount?: number;
  onBackToHome: () => void;
  onOpenAccount?: () => void;
  onPurchaseStorePet?: (
    petDef: PetDefinition,
    priceIqd: number,
    instanceId: string
  ) => boolean;
  onGrantStoreCurrency?: (type: 'points' | 'cash', amount: number) => boolean;
  onSubscribeInfinityTabOne?: (
    duration: SubscriptionDurationKey
  ) => Promise<{ bonusCash: number; nextExpiresAt: number | null }>;
}

export const GameStoreTab: React.FC<GameStoreTabProps> = ({
  soundEnabled,
  points = 0,
  cash = 0,
  isSignedIn = false,
  starkId = null,
  autoTapEnabled = false,
  autoTapExpiresAt = null,
  infinityTabOneEnabled = false,
  infinityTabOneExpiresAt = null,
  isFreeStoreOwner = false,
  petsCount = 0,
  onBackToHome,
  onOpenAccount,
  onPurchaseStorePet,
  onGrantStoreCurrency,
  onSubscribeInfinityTabOne,
}) => {
  const [storeSection, setStoreSection] = useState<StoreSection>('points');
  const [selectedPointsId, setSelectedPointsId] = useState<string>(POINTS_PACKS[1].id);
  const [selectedCashId, setSelectedCashId] = useState<string>(CASH_PACKS[1].id);
  const [selectedPetOfferId, setSelectedPetOfferId] = useState<string>('store_pet_65');
  const [activatingSub, setActivatingSub] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [purchaseToast, setPurchaseToast] = useState<string | null>(null);

  const selectedPlan = INFINITY_TAB_ONE_PLANS[0];
  const selectedPointsPack =
    POINTS_PACKS.find((p) => p.id === selectedPointsId) ?? POINTS_PACKS[0];
  const selectedCashPack =
    CASH_PACKS.find((p) => p.id === selectedCashId) ?? CASH_PACKS[0];
  const selectedPetOffer =
    REAL_MONEY_PET_OFFERS.find((o) => o.id === selectedPetOfferId) ?? REAL_MONEY_PET_OFFERS[0];

  const showToast = (msg: string) => {
    setPurchaseToast(msg);
    window.setTimeout(() => setPurchaseToast((prev) => (prev === msg ? null : prev)), 4500);
  };

  const switchSection = (section: StoreSection) => {
    soundManager.playClick(soundEnabled);
    setStoreSection(section);
    setActionError(null);
  };

  const handleCurrencyAction = (type: 'points' | 'cash', pack: CurrencyPack) => {
    soundManager.playClick(soundEnabled);
    setActionError(null);

    if (!isFreeStoreOwner || !onGrantStoreCurrency) {
      return;
    }

    const ok = onGrantStoreCurrency(type, pack.amount);
    if (ok) {
      showToast(
        type === 'points'
          ? `تم إضافة ${pack.amount.toLocaleString()} نقطة لحسابك مجاناً 👑`
          : `تم إضافة $${pack.amount.toLocaleString()} كاش لحسابك مجاناً 👑`
      );
    }
  };

  const handleBuyStorePet = () => {
    soundManager.playClick(soundEnabled);
    setActionError(null);

    if (!isFreeStoreOwner) {
      return;
    }

    if (petsCount >= 200) {
      showToast('حقيبة البتات ممتلئة (200/200). ادمج بعض البتات أولاً!');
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
      showToast(
        `تم إضافة ${selectedPetOffer.name} مجاناً لحسابك (قوة ×${selectedPetOffer.guaranteedMultiplier})!`
      );
    }
  };

  const handleSubscribeSubmit = async (durationOverride?: SubscriptionDurationKey) => {
    const duration: SubscriptionDurationKey = durationOverride || selectedPlan.id;
    soundManager.playClick(soundEnabled);
    setActionError(null);

    if (!isSignedIn) {
      if (onOpenAccount) onOpenAccount();
      else setActionError('سجّل الدخول بحساب STARK ID أولاً.');
      return;
    }

    const priceCash = isFreeStoreOwner ? 0 : getInfinityTabOnePlanPriceCash(duration);
    if (!onSubscribeInfinityTabOne) return;
    if (!isFreeStoreOwner && cash + 0.001 < priceCash) {
      setActionError(
        `رصيد الكاش لديك ($${Math.floor(cash).toLocaleString()}) لا يكفي. السعر $${priceCash.toLocaleString()} كاش.`
      );
      return;
    }

    setActivatingSub(true);
    try {
      const res = await onSubscribeInfinityTabOne(duration);
      showToast(
        `تم تفعيل ${INFINITY_TAB_ONE_NAME} بنجاح! تكبيس تلقائي + $${res.bonusCash.toLocaleString()} كاش`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `تعذر تفعيل اشتراك ${INFINITY_TAB_ONE_NAME} الآن.`
      );
    } finally {
      setActivatingSub(false);
    }
  };

  const activePriceCash = isFreeStoreOwner ? 0 : selectedPlan.priceCash;
  const canAffordPlan = isFreeStoreOwner || cash + 0.001 >= activePriceCash;

  const tabs: { id: StoreSection; label: string; activeClass: string; icon: React.ReactNode }[] = [
    {
      id: 'points',
      label: 'نقاط',
      activeClass: 'bg-sky-600 text-white shadow-sm',
      icon: <Coins className="w-3.5 h-3.5" />,
    },
    {
      id: 'cash',
      label: 'كاش',
      activeClass: 'bg-emerald-600 text-white shadow-sm',
      icon: <Banknote className="w-3.5 h-3.5" />,
    },
    {
      id: 'pets',
      label: 'البتات',
      activeClass: 'bg-purple-600 text-white shadow-sm',
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
    {
      id: 'infinity',
      label: 'الاشتراك',
      activeClass: 'bg-amber-500 text-slate-950 shadow-sm',
      icon: <Zap className="w-3.5 h-3.5" />,
    },
  ];

  const renderOrderFooter = (
    itemTitle: string,
    itemSubtitle: string,
    priceIqd: number,
    accentClass: string,
    onConfirm: () => void,
    ownerLabel: string
  ) => (
    <div className="space-y-2.5 pt-1">
      <div className="bg-white border-2 border-slate-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-black text-slate-900 truncate">{itemTitle}</div>
          <div className="text-[10px] font-bold text-slate-500 truncate">{itemSubtitle}</div>
        </div>
        <span className="text-sm font-black font-mono text-slate-900 shrink-0 tabular-nums">
          {isFreeStoreOwner ? 'مجاني 👑' : `${priceIqd.toLocaleString()} د.ع`}
        </span>
      </div>

      {isFreeStoreOwner ? (
        <button
          type="button"
          onClick={onConfirm}
          className={`w-full min-h-[46px] py-3 rounded-2xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-md active:scale-[0.98] ${accentClass}`}
        >
          <Crown className="w-4 h-4" />
          <span>{ownerLabel}</span>
        </button>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="w-full min-h-[46px] py-3 rounded-2xl bg-slate-200 border-2 border-slate-300 text-slate-500 font-black text-xs flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>الشراء مغلق حالياً — لا توجد بوابة دفع</span>
          </button>
          <p className="text-[10.5px] font-bold text-slate-500 text-center leading-relaxed">
            الأسعار للعرض فقط. لن يُسمح بأي عملية شراء حتى يتم ربط بوابة الدفع الرسمية.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="pb-4 pt-1 w-full space-y-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1.5 rounded-2xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-900 text-sky-200 text-[10px] font-black border border-sky-700 shadow-sm font-mono tabular-nums">
            <Coins className="w-3 h-3 text-sky-300" />
            <span>{Math.floor(points).toLocaleString()}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-900 text-amber-300 text-[10px] font-black border border-emerald-700 shadow-sm font-mono tabular-nums">
            <DollarSign className="w-3 h-3 text-emerald-300" />
            <span>${Math.floor(cash).toLocaleString()}</span>
          </span>
        </div>
      </div>

      {purchaseToast && (
        <div className="bg-emerald-600 text-white p-3 rounded-2xl text-xs font-black text-center shadow-lg flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{purchaseToast}</span>
        </div>
      )}

      {/* Clean Store Header */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 border-2 border-amber-400 rounded-3xl p-4 shadow-md text-center text-white">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 border-2 border-white/60 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-md">
          <Crown className="w-5 h-5" />
        </div>
        <h2 className="text-base font-black text-amber-300">متجر Infinite Tap · STARK</h2>
        <p className="text-[11px] font-bold text-slate-200 mt-1">
          {isFreeStoreOwner
            ? 'قائمة الأسعار الرسمية · حساب المالك يملك صلاحية الإضافة المجانية'
            : 'الأسعار الرسمية للعرض فقط — الشراء مغلق حالياً لعدم وجود بوابة دفع'}
        </p>
        {isFreeStoreOwner && (
          <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-black">
            <Crown className="w-3 h-3 fill-slate-950" />
            <span>حساب المالك · كل المتجر مجاني</span>
          </div>
        )}
      </div>

      {/* 4 Clean Store Category Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-amber-100/90 border-2 border-amber-300 p-1 rounded-2xl">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchSection(tab.id)}
            className={`min-h-[40px] py-1.5 px-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              storeSection === tab.id ? tab.activeClass : 'text-amber-950 hover:bg-amber-200/60'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Section 1: Real-Money Points Packs */}
      {storeSection === 'points' && (
        <div className="bg-white border-2 border-sky-400 rounded-3xl p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">باقات النقاط</h3>
              <p className="text-[11px] font-bold text-slate-500">
                اشحن نقاطاً حقيقية لتسريع رفع مستواك ورتبتك
              </p>
            </div>
            <Coins className="w-6 h-6 text-sky-600 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {POINTS_PACKS.map((pack) => {
              const isSelected = pack.id === selectedPointsPack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setSelectedPointsId(pack.id);
                  }}
                  className={`rounded-2xl p-3 border-2 text-right transition cursor-pointer active:scale-[0.99] flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900">{pack.label}</div>
                    <div className="text-sm font-black font-mono text-sky-700 tabular-nums mt-0.5">
                      +{pack.amount.toLocaleString()} نقطة
                    </div>
                    {pack.bonusLabel && (
                      <div className="text-[9.5px] font-black text-amber-700 mt-0.5">
                        {pack.bonusLabel}
                      </div>
                    )}
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-xs font-black font-mono text-slate-900 tabular-nums">
                      {isFreeStoreOwner ? 'مجاني' : `${pack.priceIqd.toLocaleString()} د.ع`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {renderOrderFooter(
            `${selectedPointsPack.amount.toLocaleString()} نقطة`,
            selectedPointsPack.label,
            selectedPointsPack.priceIqd,
            isFreeStoreOwner
              ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-2 border-amber-600'
              : 'bg-gradient-to-r from-sky-600 to-blue-600 text-white',
            () => void handleCurrencyAction('points', selectedPointsPack),
            `إضافة ${selectedPointsPack.amount.toLocaleString()} نقطة مجاناً`
          )}
        </div>
      )}

      {/* Section 2: Real-Money Cash Packs */}
      {storeSection === 'cash' && (
        <div className="bg-white border-2 border-emerald-500 rounded-3xl p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">باقات الكاش</h3>
              <p className="text-[11px] font-bold text-slate-500">
                اشترِ كاش مباشرة لفتح الصناديق الأسطورية بسرعة
              </p>
            </div>
            <Banknote className="w-6 h-6 text-emerald-600 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CASH_PACKS.map((pack) => {
              const isSelected = pack.id === selectedCashPack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setSelectedCashId(pack.id);
                  }}
                  className={`rounded-2xl p-3 border-2 text-right transition cursor-pointer active:scale-[0.99] flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900">{pack.label}</div>
                    <div className="text-sm font-black font-mono text-emerald-700 tabular-nums mt-0.5" dir="ltr">
                      +${pack.amount.toLocaleString()}
                    </div>
                    {pack.bonusLabel && (
                      <div className="text-[9.5px] font-black text-amber-700 mt-0.5">
                        {pack.bonusLabel}
                      </div>
                    )}
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-xs font-black font-mono text-slate-900 tabular-nums">
                      {isFreeStoreOwner ? 'مجاني' : `${pack.priceIqd.toLocaleString()} د.ع`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {renderOrderFooter(
            `$${selectedCashPack.amount.toLocaleString()} كاش`,
            selectedCashPack.label,
            selectedCashPack.priceIqd,
            isFreeStoreOwner
              ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-2 border-amber-600'
              : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white',
            () => void handleCurrencyAction('cash', selectedCashPack),
            `إضافة $${selectedCashPack.amount.toLocaleString()} كاش مجاناً`
          )}
        </div>
      )}

      {/* Section 3: Exclusive Store Pets */}
      {storeSection === 'pets' && (
        <div className="bg-white border-2 border-purple-500 rounded-3xl p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">البتات الحصرية</h3>
              <p className="text-[11px] font-bold text-slate-500">
                أقوى البتات في اللعبة بمضاعفات ×50 إلى ×65
              </p>
            </div>
            <Sparkles className="w-6 h-6 text-purple-600 shrink-0" />
          </div>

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
                      ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0 shadow-inner">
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
                          <span className="text-[9.5px] font-black text-purple-700">
                            · {offer.featuredLabel}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-purple-700 font-mono block mt-0.5">
                        قوة النقر: ×{offer.guaranteedMultiplier}
                      </span>
                    </div>
                  </div>
                  <div className="text-left shrink-0 text-xs font-black font-mono text-slate-900 tabular-nums">
                    {isFreeStoreOwner ? 'مجاني' : `${offer.priceIqd.toLocaleString()} د.ع`}
                  </div>
                </button>
              );
            })}
          </div>

          {renderOrderFooter(
            selectedPetOffer.name,
            `قوة النقر ×${selectedPetOffer.guaranteedMultiplier}`,
            selectedPetOffer.priceIqd,
            isFreeStoreOwner
              ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-2 border-amber-600'
              : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white',
            () => void handleBuyStorePet(),
            `إضافة ${selectedPetOffer.name} مجاناً`
          )}
        </div>
      )}

      {/* Section 4: Infinity Tab One Subscription (in-game cash) */}
      {storeSection === 'infinity' && (
        <div className="space-y-3">
          <SubscriptionStatusCard
            autoTapEnabled={autoTapEnabled}
            autoTapExpiresAt={autoTapExpiresAt}
            infinityTabOneEnabled={infinityTabOneEnabled}
            infinityTabOneExpiresAt={infinityTabOneExpiresAt}
          />

          <div className="bg-white border-2 border-amber-400 rounded-3xl p-4 shadow-md space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-950 to-emerald-900 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-black text-slate-900" dir="ltr">
                  {INFINITY_TAB_ONE_NAME}
                </h3>
                <p className="text-[11px] font-bold text-slate-600 mt-0.5 leading-snug">
                  اشتراك شهري بكاش اللعبة يمنحك تكبيساً تلقائياً ومكافأة كاش فورية.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-center space-y-1">
                <Zap className="w-4 h-4 text-amber-600 mx-auto" />
                <div className="text-[11px] font-black text-slate-900">تكبيس تلقائي</div>
                <div className="text-[10px] font-bold text-slate-600">
                  {AUTO_TAP_CLICKS_PER_SECOND} ضغطات / ثانية
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-center space-y-1">
                <DollarSign className="w-4 h-4 text-emerald-600 mx-auto" />
                <div className="text-[11px] font-black text-slate-900 font-mono" dir="ltr">
                  +${INFINITY_TAB_ONE_CASH_BONUS.toLocaleString()}
                </div>
                <div className="text-[10px] font-bold text-slate-600">مكافأة كاش فورية</div>
              </div>
            </div>

            <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black text-emerald-950">
                  باقة {selectedPlan.label} ({selectedPlan.durationLabel})
                </div>
                <div className="text-[10px] font-bold text-emerald-700">
                  الدفع من رصيد كاش اللعبة
                </div>
              </div>
              <span className="text-base font-black text-emerald-700 font-mono shrink-0 tabular-nums">
                {isFreeStoreOwner ? 'مجاني 👑' : `$${selectedPlan.priceCash.toLocaleString()}`}
              </span>
            </div>

            {actionError && (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {!isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  onOpenAccount?.();
                }}
                className="w-full min-h-[46px] py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-xs border-2 border-amber-500 shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>سجّل الدخول بـ STARK ID للاشتراك</span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={activatingSub || !canAffordPlan}
                  onClick={() => void handleSubscribeSubmit()}
                  className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-105 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {activatingSub ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Crown className="w-4 h-4 text-amber-300" />
                  )}
                  <span>
                    {activatingSub
                      ? 'جاري التنفيذ...'
                      : isFreeStoreOwner
                        ? `تفعيل ${INFINITY_TAB_ONE_NAME} مجاناً`
                        : `اشترك الآن — $${selectedPlan.priceCash.toLocaleString()} كاش`}
                  </span>
                </button>

                {!canAffordPlan && (
                  <p className="text-[10.5px] font-bold text-rose-700 text-center">
                    تحتاج إلى ${(activePriceCash - Math.floor(cash)).toLocaleString()} كاش إضافي (أو اشحن من قسم كاش).
                  </p>
                )}

                {isFreeStoreOwner && (
                  <button
                    type="button"
                    disabled={activatingSub}
                    onClick={() => void handleSubscribeSubmit('unlimited')}
                    className="w-full min-h-[42px] py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] border-2 border-amber-500 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <Crown className="w-4 h-4" />
                    <span>تفعيل اشتراك مفتوح لا نهائي مجاناً</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="text-center text-[10px] font-bold text-slate-500 pt-1">
        متجر Infinite Tap الرسمي · STARK
      </div>
    </div>
  );
};

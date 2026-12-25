import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Crown,
  DollarSign,
  Gift,
  Info,
  Loader2,
  Lock,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Volume2,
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
import {
  StarkPublicProfile,
  isValidStarkId,
  lookupFriendByStarkId,
} from '../utils/cloudSave';

export interface SavedFriendQuickEntry {
  uid: string;
  starkId: string;
  displayName: string;
  level: number;
}

interface GameStoreTabProps {
  soundEnabled: boolean;
  cash?: number;
  isSignedIn?: boolean;
  myStarkId?: string | null;
  savedFriends?: SavedFriendQuickEntry[];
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
  onSubscribeInfinityTabOne?: (
    duration: SubscriptionDurationKey
  ) => Promise<{ bonusCash: number; nextExpiresAt: number | null }>;
  onGiftInfinityTabOneById?: (
    friend: StarkPublicProfile,
    duration: SubscriptionDurationKey
  ) => Promise<void>;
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

const REAL_MONEY_PET_OFFERS: RealMoneyPetOffer[] = [
  {
    id: 'store_pet_50',
    name: 'حيوان الأبطال الخارق (قوة 50)',
    priceIqd: 2000,
    guaranteedMultiplier: 50.0,
    description: 'حيوان حصري يمنحك قوة نقر خارقة بقوة ×50.0!',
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
    description: 'وحش حصري يمنحك مضاعف نقر أسطوري بقوة ×65.0!',
    emoji: '🦖',
    fluent3dUrl:
      'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/T-Rex/3D/t-rex_3d.png',
    rarity: 'mythic',
    featuredLabel: 'الأقوى في المتجر',
  },
];

export const GameStoreTab: React.FC<GameStoreTabProps> = ({
  soundEnabled,
  cash = 0,
  isSignedIn = false,
  myStarkId = null,
  savedFriends = [],
  autoTapEnabled = false,
  autoTapExpiresAt = null,
  infinityTabOneEnabled = false,
  infinityTabOneExpiresAt = null,
  isFreeStoreOwner = false,
  petsCount = 0,
  onBackToHome,
  onOpenAccount,
  onPurchaseStorePet,
  onSubscribeInfinityTabOne,
  onGiftInfinityTabOneById,
}) => {
  const [storeSection, setStoreSection] = useState<'infinity' | 'pets'>('infinity');
  const [subTargetMode, setSubTargetMode] = useState<'self' | 'friend'>('self');
  const [friendIdInput, setFriendIdInput] = useState('');
  const [friendLookupLoading, setFriendLookupLoading] = useState(false);
  const [friendLookupError, setFriendLookupError] = useState<string | null>(null);
  const [verifiedFriend, setVerifiedFriend] = useState<StarkPublicProfile | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [selectedPetOfferId, setSelectedPetOfferId] = useState<string>('store_pet_65');
  const [showPetGatewayNote, setShowPetGatewayNote] = useState(false);
  const [purchaseToast, setPurchaseToast] = useState<string | null>(null);
  const [activatingSub, setActivatingSub] = useState(false);

  const selectedPlan = INFINITY_TAB_ONE_PLANS[0];

  const selectedPetOffer =
    REAL_MONEY_PET_OFFERS.find((offer) => offer.id === selectedPetOfferId) ??
    REAL_MONEY_PET_OFFERS[0];

  const showToast = (msg: string) => {
    setPurchaseToast(msg);
    window.setTimeout(() => setPurchaseToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  const handleLookupFriend = async (rawCode: string) => {
    const clean = rawCode.replace(/\D/g, '').slice(0, 6);
    setFriendLookupError(null);
    setActionError(null);

    if (!isSignedIn) {
      setVerifiedFriend(null);
      setFriendLookupError('سجّل الدخول بـ STARK ID أولاً للبحث عن صديقك.');
      return;
    }
    if (!isValidStarkId(clean)) {
      setVerifiedFriend(null);
      setFriendLookupError('أدخل رقم STARK ID مكون من 6 أرقام صحيحة.');
      return;
    }
    if (myStarkId && clean === myStarkId) {
      setVerifiedFriend(null);
      setFriendLookupError('هذا هو رقم STARK ID الخاص بك! استخدم خيار "اشترك لنفسي".');
      return;
    }

    setFriendLookupLoading(true);
    try {
      const profile = await lookupFriendByStarkId(clean);
      if (!profile) {
        setVerifiedFriend(null);
        setFriendLookupError(`لم يتم العثور على لاعب بالمعرف #${clean}`);
      } else {
        setVerifiedFriend(profile);
        soundManager.playClick(soundEnabled);
      }
    } catch {
      setVerifiedFriend(null);
      setFriendLookupError('تعذر البحث عن الصديق الآن. تحقق من اتصالك بالإنترنت.');
    } finally {
      setFriendLookupLoading(false);
    }
  };

  const handleFriendIdChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 6);
    setFriendIdInput(digits);
    setActionError(null);
    if (digits.length < 6) {
      setVerifiedFriend(null);
      setFriendLookupError(null);
    } else if (isSignedIn) {
      void handleLookupFriend(digits);
    }
  };

  const handleQuickPickFriend = (friend: SavedFriendQuickEntry) => {
    soundManager.playClick(soundEnabled);
    setFriendIdInput(friend.starkId);
    setFriendLookupError(null);
    setActionError(null);
    setVerifiedFriend({
      uid: friend.uid,
      starkId: friend.starkId,
      displayName: friend.displayName,
      level: friend.level,
    });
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

    if (subTargetMode === 'self') {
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
        soundManager.playHatch(soundEnabled);
        showToast(
          `تم تفعيل ${INFINITY_TAB_ONE_NAME} بنجاح! حصلت على صوت الشات + التكبيس التلقائي + $${res.bonusCash.toLocaleString()} كاش`
        );
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'تعذر تفعيل اشتراك Infinity Tab One الآن.'
        );
      } finally {
        setActivatingSub(false);
      }
      return;
    }

    // Gift Infinity Tab One to a Friend via 6-digit STARK ID
    if (!verifiedFriend) {
      setActionError('ابحث عن صديقك عبر STARK ID المكون من 6 أرقام أولاً.');
      return;
    }
    if (!onGiftInfinityTabOneById) return;
    if (!isFreeStoreOwner && cash + 0.001 < priceCash) {
      setActionError(
        `رصيد الكاش لديك ($${Math.floor(cash).toLocaleString()}) لا يكفي لإهداء الباقة ($${priceCash.toLocaleString()}).`
      );
      return;
    }

    setActivatingSub(true);
    try {
      await onGiftInfinityTabOneById(verifiedFriend, duration);
      soundManager.playExchange(soundEnabled);
      showToast(
        `تم اشتراك ${INFINITY_TAB_ONE_NAME} لصديقك ${verifiedFriend.displayName} (#${verifiedFriend.starkId})! سيستلم صوت الشات + التكبيس التلقائي + $1,000 كاش فورياً ✓`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'تعذر إهداء اشتراك Infinity Tab One الآن.'
      );
    } finally {
      setActivatingSub(false);
    }
  };

  const handleBuyStorePet = () => {
    soundManager.playClick(soundEnabled);

    if (!isFreeStoreOwner) {
      setShowPetGatewayNote(true);
      return;
    }

    if (petsCount >= 200) {
      showToast('حقيبة Pets ممتلئة (200/200). بع أو ادمج بعض Pets أولاً!');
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
        `تم إضافة ${selectedPetOffer.name} مجاناً لحسابك (قوة ×${selectedPetOffer.guaranteedMultiplier})!`
      );
    }
  };

  const activePriceCash = isFreeStoreOwner ? 0 : selectedPlan.priceCash;
  const canAffordPlan = isFreeStoreOwner || cash + 0.001 >= activePriceCash;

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
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-black border border-amber-500 shadow-sm">
            <Crown className="w-3 h-3 fill-slate-950" />
            <span>حساب المالك · مجاني</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-900 text-amber-300 text-[10px] font-black border border-emerald-700 shadow-sm font-mono">
            <DollarSign className="w-3 h-3 text-emerald-300" />
            <span>رصيدك: ${Math.floor(cash).toLocaleString()}</span>
          </span>
        )}
      </div>

      {purchaseToast && (
        <div className="bg-emerald-600 text-white p-3 rounded-2xl text-xs font-black text-center shadow-lg flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{purchaseToast}</span>
        </div>
      )}

      {/* Store Header */}
      <div className="bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 border-2 border-amber-400 rounded-3xl p-4 shadow-md text-center text-white">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 border-2 border-white/60 flex items-center justify-center mx-auto mb-2 text-slate-950 shadow-md">
          <Crown className="w-5 h-5" />
        </div>
        <h2 className="text-base font-black text-amber-300 tracking-wide">
          متجر Infinite Tap · STARK
        </h2>
        <p className="text-[11px] font-bold text-emerald-100 mt-1">
          اشترك في <span dir="ltr" className="text-amber-300 font-black">{INFINITY_TAB_ONE_NAME}</span> لنفسك أو أهدِه لصديقك عبر STARK ID
        </p>
      </div>

      {/* Store Sections Switcher */}
      <div className="grid grid-cols-2 gap-1.5 bg-amber-100/90 border-2 border-amber-300 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setStoreSection('infinity');
          }}
          className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            storeSection === 'infinity'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span dir="ltr">{INFINITY_TAB_ONE_NAME}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setStoreSection('pets');
          }}
          className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
            storeSection === 'pets'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Pets المتجر (×50–×65)</span>
        </button>
      </div>

      {storeSection === 'infinity' ? (
        <div className="space-y-3">
          <SubscriptionStatusCard
            autoTapEnabled={autoTapEnabled}
            autoTapExpiresAt={autoTapExpiresAt}
            infinityTabOneEnabled={infinityTabOneEnabled}
            infinityTabOneExpiresAt={infinityTabOneExpiresAt}
          />

          {/* Infinity Tab One Main Subscription & Friend Gifting Card */}
          <div className="bg-gradient-to-b from-white to-emerald-50/60 border-2 border-emerald-500 rounded-3xl p-4 shadow-md space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-950 to-emerald-900 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-black text-slate-900 leading-tight" dir="ltr">
                    {INFINITY_TAB_ONE_NAME}
                  </h3>
                  <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-lg">
                    الاشتراك الشامل
                  </span>
                </div>
                <p className="text-[11px] font-bold text-slate-600 mt-0.5 leading-snug">
                  باقة متكاملة تفتح لك مزايا الصوت والتكبيس التلقائي ومكافأة كاش فورية.
                </p>
              </div>
            </div>

            {/* Exact 3 Included Perks */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 text-center space-y-1">
                <Volume2 className="w-4 h-4 text-sky-600 mx-auto" />
                <div className="text-[11px] font-black text-slate-900">صوت الشات</div>
                <div className="text-[9.5px] font-bold text-slate-600">سماع الرسائل بوضوح</div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 text-center space-y-1">
                <Zap className="w-4 h-4 text-amber-600 mx-auto" />
                <div className="text-[11px] font-black text-slate-900">تكبيس تلقائي</div>
                <div className="text-[9.5px] font-bold text-slate-600">
                  {AUTO_TAP_CLICKS_PER_SECOND} ضغطات / ثانية
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 text-center space-y-1">
                <DollarSign className="w-4 h-4 text-emerald-600 mx-auto" />
                <div className="text-[11px] font-black text-slate-900 font-mono" dir="ltr">
                  +${INFINITY_TAB_ONE_CASH_BONUS.toLocaleString()}
                </div>
                <div className="text-[9.5px] font-bold text-slate-600">هدية كاش فورية</div>
              </div>
            </div>

            {/* Audience Mode Toggle: Self vs Friend by ID */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 border border-slate-200 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setSubTargetMode('self');
                  setActionError(null);
                }}
                className={`min-h-[40px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  subTargetMode === 'self'
                    ? 'bg-slate-900 text-amber-300 shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>اشترك لنفسي</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setSubTargetMode('friend');
                  setActionError(null);
                }}
                className={`min-h-[40px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  subTargetMode === 'friend'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>اشترك لصديق بـ ID</span>
              </button>
            </div>

            {/* Single 1-Month Plan Card ($2,000 for 30 Days) */}
            <div className="bg-emerald-50 border-2 border-emerald-600 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-sm">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-slate-900">
                    اشتراك {selectedPlan.label} ({selectedPlan.durationLabel})
                  </span>
                  <span className="text-[10px] font-black text-emerald-800 bg-emerald-200/70 border border-emerald-400 px-2 py-0.5 rounded-lg">
                    الباقة المعتمدة
                  </span>
                </div>
                <p className="text-[10.5px] font-bold text-slate-600">
                  مدة صالحة 30 يوم كاملة • صوت الشات + تكبيس تلقائي + $1,000 كاش فوري
                </p>
              </div>
              <div className="text-left shrink-0">
                <div className="text-lg font-black font-mono text-emerald-700 tabular-nums leading-none">
                  {isFreeStoreOwner ? 'مجاني 👑' : `$${selectedPlan.priceCash.toLocaleString()}`}
                </div>
                <div className="text-[10px] font-bold text-slate-500 mt-1 text-center">
                  شهر واحد
                </div>
              </div>
            </div>

            {/* Friend Lookup Panel when subTargetMode === 'friend' */}
            {subTargetMode === 'friend' && (
              <div className="bg-sky-50/90 border-2 border-sky-300 rounded-2xl p-3 space-y-2.5">
                <div>
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-600" />
                    <span>أدخل STARK ID صديقك (6 أرقام)</span>
                  </div>
                  <p className="text-[10px] font-bold text-slate-600 mt-0.5">
                    سيصل لصديقك اشتراك {INFINITY_TAB_ONE_NAME} مع صوت الشات والتكبيس التلقائي و$1,000 كاش فورياً.
                  </p>
                </div>

                {savedFriends.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {savedFriends.map((f) => {
                      const active = verifiedFriend?.uid === f.uid;
                      return (
                        <button
                          key={f.uid}
                          type="button"
                          onClick={() => handleQuickPickFriend(f)}
                          className={`shrink-0 px-2.5 py-1 rounded-xl text-[10.5px] font-black border cursor-pointer transition ${
                            active
                              ? 'bg-sky-600 text-white border-sky-700'
                              : 'bg-white text-slate-800 border-sky-200 hover:bg-sky-100'
                          }`}
                        >
                          {f.displayName} (#{f.starkId})
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={6}
                    value={friendIdInput}
                    onChange={(e) => handleFriendIdChange(e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleLookupFriend(friendIdInput);
                      }
                    }}
                    placeholder="123456"
                    className="flex-1 min-w-0 bg-white border-2 border-sky-300 focus:border-sky-600 rounded-xl px-3 py-2 text-center text-base font-mono font-black tracking-[0.22em] text-slate-900 outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={friendLookupLoading || friendIdInput.length !== 6}
                    onClick={() => void handleLookupFriend(friendIdInput)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {friendLookupLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>تحقق</span>
                  </button>
                </div>

                {friendLookupError && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-[11px] font-bold text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{friendLookupError}</span>
                  </div>
                )}

                {verifiedFriend && (
                  <div className="bg-white border-2 border-emerald-400 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          {verifiedFriend.displayName}
                        </div>
                        <div className="text-[10px] font-bold text-emerald-700">
                          جاهز لاستلام {INFINITY_TAB_ONE_NAME}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 font-mono text-[10.5px] font-black">
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                        Lv.{verifiedFriend.level}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900" dir="ltr">
                        #{verifiedFriend.starkId}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Price Summary Row */}
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-black text-emerald-950 truncate">
                  {INFINITY_TAB_ONE_NAME} — باقة {selectedPlan.label}
                </span>
                <span className="text-[10px] font-bold text-emerald-700">
                  {subTargetMode === 'friend'
                    ? verifiedFriend
                      ? `هدية إلى ${verifiedFriend.displayName} (#${verifiedFriend.starkId})`
                      : 'اكتب STARK ID صديقك بالأعلى'
                    : 'صوت الشات + تكبيس تلقائي + $1,000 كاش'}
                </span>
              </div>
              <span className="text-base font-black text-emerald-700 font-mono tabular-nums shrink-0">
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
                  disabled={
                    activatingSub ||
                    (subTargetMode === 'friend' && !verifiedFriend) ||
                    !canAffordPlan
                  }
                  onClick={() => void handleSubscribeSubmit()}
                  className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-105 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {activatingSub ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : subTargetMode === 'friend' ? (
                    <Send className="w-4 h-4" />
                  ) : (
                    <Crown className="w-4 h-4 text-amber-300" />
                  )}
                  <span>
                    {activatingSub
                      ? 'جاري التنفيذ...'
                      : subTargetMode === 'friend'
                        ? verifiedFriend
                          ? `اشترك لـ ${verifiedFriend.displayName} — ${isFreeStoreOwner ? 'مجاناً 👑' : `$${selectedPlan.priceCash.toLocaleString()}`}`
                          : 'اختر صديقاً عبر STARK ID أولاً'
                        : isFreeStoreOwner
                          ? `تفعيل ${INFINITY_TAB_ONE_NAME} (${selectedPlan.label}) مجاناً`
                          : `اشترك الآن في ${INFINITY_TAB_ONE_NAME} — $${selectedPlan.priceCash.toLocaleString()}`}
                  </span>
                </button>

                {!canAffordPlan && (
                  <p className="text-[10.5px] font-bold text-rose-700 text-center">
                    تحتاج إلى ${(activePriceCash - Math.floor(cash)).toLocaleString()} كاش إضافي (حوّل نقاطك من صفحة التحويل).
                  </p>
                )}

                {isFreeStoreOwner && (
                  <button
                    type="button"
                    disabled={
                      activatingSub || (subTargetMode === 'friend' && !verifiedFriend)
                    }
                    onClick={() => void handleSubscribeSubmit('unlimited')}
                    className="w-full min-h-[42px] py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] border-2 border-amber-500 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <Crown className="w-4 h-4" />
                    <span>
                      {subTargetMode === 'friend'
                        ? 'إهداء اشتراك مفتوح لا نهائي لصديقك مجاناً'
                        : 'تفعيل اشتراك مفتوح لا نهائي مجاناً'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Exclusive Store Pets Section */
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
      )}

      <div className="text-center text-[10px] font-bold text-slate-500 pt-1">
        متجر Infinite Tap الرسمي · STARK
      </div>
    </div>
  );
};

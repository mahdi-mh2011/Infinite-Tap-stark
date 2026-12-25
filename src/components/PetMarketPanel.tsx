import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  DollarSign,
  Loader2,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Undo2,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  PET_DEFINITIONS,
  getPetSellPrice,
  getRarityLabel,
} from '../data/pets';
import { PetDefinition, PetInstance } from '../types';
import {
  MARKET_MAX_PRICE_CASH,
  MARKET_MIN_PRICE_CASH,
  MarketListingRecord,
  subscribeActiveMarketListings,
  subscribeMyMarketListings,
} from '../utils/petMarket';
import { soundManager } from '../utils/audio';
import { Pet3DIcon } from './Pet3DIcon';

type MarketSubTab = 'browse' | 'list' | 'mine' | 'quick_sell';
type SortMode = 'newest' | 'cheapest' | 'strongest';

interface PetMarketPanelProps {
  isSignedIn: boolean;
  currentUid: string | null;
  cash: number;
  pets: PetInstance[];
  equippedPetIds: string[];
  soundEnabled: boolean;
  onOpenAccount: () => void;
  onGoToBuyEggs: () => void;
  onCreateListing: (petInstanceId: string, priceCash: number) => Promise<void>;
  onCancelListing: (listingId: string) => Promise<void>;
  onBuyListing: (listing: MarketListingRecord) => Promise<void>;
  onClaimPayout: (listingId: string) => Promise<void>;
  onQuickSellPet: (instanceId: string, cashRefund: number) => void;
}

function extractMarketError(err: unknown): string {
  if (!err) return 'حدث خطأ غير متوقع.';
  if (err instanceof Error) {
    if (/[\u0600-\u06FF]/.test(err.message)) return err.message;
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error.slice(0, 120);
    } catch {
      // Plain error message
    }
    return err.message.slice(0, 120);
  }
  return String(err).slice(0, 120);
}

export const PetMarketPanel: React.FC<PetMarketPanelProps> = ({
  isSignedIn,
  currentUid,
  cash,
  pets,
  equippedPetIds,
  soundEnabled,
  onOpenAccount,
  onGoToBuyEggs,
  onCreateListing,
  onCancelListing,
  onBuyListing,
  onClaimPayout,
  onQuickSellPet,
}) => {
  const [subTab, setSubTab] = useState<MarketSubTab>('browse');
  const [activeListings, setActiveListings] = useState<MarketListingRecord[]>([]);
  const [myListings, setMyListings] = useState<MarketListingRecord[]>([]);
  const [loadingMarket, setLoadingMarket] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [rarityFilter, setRarityFilter] = useState<string>('all');

  // List a pet state
  const [selectedPetInstanceId, setSelectedPetInstanceId] = useState<string>('');
  const [priceInput, setPriceInput] = useState<string>('250');
  const [creatingListing, setCreatingListing] = useState(false);

  // Action busy state
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [confirmSellAll, setConfirmSellAll] = useState(false);

  const [notice, setNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const showNotice = (kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Subscribe to all active market listings when signed in
  useEffect(() => {
    if (!isSignedIn || !currentUid) {
      setActiveListings([]);
      setMyListings([]);
      return;
    }
    setLoadingMarket(true);
    const unsubAll = subscribeActiveMarketListings(
      (list) => {
        setActiveListings(list);
        setLoadingMarket(false);
      },
      () => {
        setLoadingMarket(false);
      }
    );
    const unsubMine = subscribeMyMarketListings(
      currentUid,
      (list) => setMyListings(list),
      () => {}
    );
    return () => {
      unsubAll();
      unsubMine();
    };
  }, [isSignedIn, currentUid]);

  // Unequipped pets eligible for listing or quick sell
  const unequippedPets = useMemo(() => {
    return [...pets]
      .filter((p) => !equippedPetIds.includes(p.instanceId))
      .sort((a, b) => {
        const aDef = PET_DEFINITIONS.find((d) => d.id === a.petId);
        const bDef = PET_DEFINITIONS.find((d) => d.id === b.petId);
        const aPow = (aDef?.tapMultiplier ?? 1) * (a.isGolden ? 3 : 1);
        const bPow = (bDef?.tapMultiplier ?? 1) * (b.isGolden ? 3 : 1);
        return bPow - aPow;
      });
  }, [pets, equippedPetIds]);

  const sellableRegularPets = useMemo(
    () => unequippedPets.filter((p) => !p.isGolden),
    [unequippedPets]
  );

  const sellableRegularTotal = useMemo(() => {
    return sellableRegularPets.reduce((sum, inst) => {
      const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
      return sum + (def ? getPetSellPrice(def.rarity, false) : 0);
    }, 0);
  }, [sellableRegularPets]);

  useEffect(() => {
    if (
      selectedPetInstanceId &&
      !unequippedPets.some((p) => p.instanceId === selectedPetInstanceId)
    ) {
      setSelectedPetInstanceId('');
    }
  }, [unequippedPets, selectedPetInstanceId]);

  const filteredMarketListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeListings.filter((item) => {
      const def = PET_DEFINITIONS.find((d) => d.id === item.pet.petId);
      if (!def) return false;
      if (rarityFilter !== 'all' && def.rarity !== rarityFilter) return false;
      if (!q) return true;
      return (
        def.nameAr.toLowerCase().includes(q) ||
        def.nameEn.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortMode === 'cheapest') {
        return a.priceCash - b.priceCash;
      }
      if (sortMode === 'strongest') {
        const aDef = PET_DEFINITIONS.find((d) => d.id === a.pet.petId);
        const bDef = PET_DEFINITIONS.find((d) => d.id === b.pet.petId);
        const aPow = (aDef?.tapMultiplier ?? 1) * (a.pet.isGolden ? 3 : 1);
        const bPow = (bDef?.tapMultiplier ?? 1) * (b.pet.isGolden ? 3 : 1);
        return bPow - aPow;
      }
      return b.createdAtMs - a.createdAtMs;
    });
    return list;
  }, [activeListings, searchQuery, sortMode, rarityFilter]);

  const myActiveListings = useMemo(
    () => myListings.filter((l) => l.status === 'active'),
    [myListings]
  );
  const myPendingPayouts = useMemo(
    () => myListings.filter((l) => l.status === 'sold' && !l.payoutClaimed),
    [myListings]
  );
  const mySoldClaimed = useMemo(
    () => myListings.filter((l) => l.status === 'sold' && l.payoutClaimed).slice(0, 8),
    [myListings]
  );

  const selectedPetForList = unequippedPets.find((p) => p.instanceId === selectedPetInstanceId);
  const selectedPetDefForList = selectedPetForList
    ? PET_DEFINITIONS.find((d) => d.id === selectedPetForList.petId)
    : null;

  const handlePublishListing = async () => {
    if (!selectedPetInstanceId || creatingListing) return;
    const cleanPrice = Math.round(Number(priceInput) || 0);
    if (cleanPrice < MARKET_MIN_PRICE_CASH || cleanPrice > MARKET_MAX_PRICE_CASH) {
      showNotice(
        'error',
        `أدخل سعراً صحيحاً بين $${MARKET_MIN_PRICE_CASH.toLocaleString()} و $${MARKET_MAX_PRICE_CASH.toLocaleString()}.`
      );
      return;
    }

    setCreatingListing(true);
    try {
      await onCreateListing(selectedPetInstanceId, cleanPrice);
      soundManager.playExchange(soundEnabled);
      showNotice(
        'success',
        `تم عرض ${selectedPetDefForList?.nameAr || 'الـ Pet'} في السوق مقابل $${cleanPrice.toLocaleString()} ✓`
      );
      setSelectedPetInstanceId('');
      setSubTab('browse');
    } catch (err) {
      showNotice('error', extractMarketError(err));
    } finally {
      setCreatingListing(false);
    }
  };

  const handleBuyItem = async (listing: MarketListingRecord, def: PetDefinition) => {
    if (busyListingId) return;
    setBusyListingId(listing.id);
    try {
      await onBuyListing(listing);
      soundManager.playHatch(soundEnabled);
      showNotice(
        'success',
        `مبروك! اشتريت ${listing.pet.isGolden ? '⭐ ' : ''}${def.nameAr} مقابل $${listing.priceCash.toLocaleString()} 🎉`
      );
    } catch (err) {
      showNotice('error', extractMarketError(err));
    } finally {
      setBusyListingId(null);
    }
  };

  const handleCancelItem = async (listing: MarketListingRecord) => {
    if (busyListingId) return;
    setBusyListingId(listing.id);
    try {
      await onCancelListing(listing.id);
      soundManager.playClick(soundEnabled);
      showNotice('success', 'تم سحب العرض وإرجاع الـ Pet إلى حقيبتك ✓');
    } catch (err) {
      showNotice('error', extractMarketError(err));
    } finally {
      setBusyListingId(null);
    }
  };

  const handleClaimItemPayout = async (listing: MarketListingRecord) => {
    if (busyListingId) return;
    setBusyListingId(listing.id);
    try {
      await onClaimPayout(listing.id);
      soundManager.playExchange(soundEnabled);
      showNotice('success', `تم استلام +$${listing.priceCash.toLocaleString()} كاش ✓`);
    } catch (err) {
      showNotice('error', extractMarketError(err));
    } finally {
      setBusyListingId(null);
    }
  };

  const handleQuickSellOne = (instance: PetInstance, def: PetDefinition) => {
    if (equippedPetIds.includes(instance.instanceId)) return;
    const price = getPetSellPrice(def.rarity, Boolean(instance.isGolden));
    onQuickSellPet(instance.instanceId, price);
    soundManager.playExchange(soundEnabled);
    showNotice(
      'success',
      `تم البيع السريع لـ ${def.nameAr}${instance.isGolden ? ' الذهبي' : ''} مقابل $${price.toLocaleString()} ✓`
    );
  };

  const handleSellAllRegular = () => {
    if (sellableRegularPets.length === 0) return;
    let total = 0;
    sellableRegularPets.forEach((inst) => {
      const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
      if (!def) return;
      const price = getPetSellPrice(def.rarity, false);
      total += price;
      onQuickSellPet(inst.instanceId, price);
    });
    setConfirmSellAll(false);
    soundManager.playExchange(soundEnabled);
    showNotice(
      'success',
      `تم بيع ${sellableRegularPets.length} بتات مقابل $${total.toLocaleString()} ✓`
    );
  };

  return (
    <div className="space-y-3 mb-4">
      {/* Marketplace Banner */}
      <div className="bg-gradient-to-l from-slate-950 via-emerald-950 to-slate-950 border-2 border-emerald-400 rounded-3xl p-3.5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black text-white leading-tight">
                سوق البتات الحر (شراء وبيع للجميع)
              </h2>
              <p className="text-[10.5px] font-bold text-emerald-200 leading-snug mt-0.5">
                اعرض بتاتك بسعرك الخاص، والكل يقدر يشتري من أي مستوى بدون قيود!
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/20 text-[11px] font-mono font-black text-amber-300 tabular-nums shrink-0">
            معروض الآن: {activeListings.length}
          </span>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-amber-100 border-2 border-amber-300 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('browse');
          }}
          className={`min-h-[40px] px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
            subTab === 'browse'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-white/70'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
          <span>شراء ({activeListings.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('list');
          }}
          className={`min-h-[40px] px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
            subTab === 'list'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-amber-950 hover:bg-white/70'
          }`}
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>عرض للبيع</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('mine');
          }}
          className={`min-h-[40px] px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
            subTab === 'mine'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-amber-950 hover:bg-white/70'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span>
            معروضاتي ({myActiveListings.length + myPendingPayouts.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playClick(soundEnabled);
            setSubTab('quick_sell');
          }}
          className={`min-h-[40px] px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
            subTab === 'quick_sell'
              ? 'bg-slate-900 text-amber-300 shadow-sm'
              : 'text-amber-950 hover:bg-white/70'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5 shrink-0" />
          <span>بيع سريع 25%</span>
        </button>
      </div>

      {notice && (
        <div
          className={`px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 border shadow-sm ${
            notice.kind === 'success'
              ? 'bg-emerald-600 text-white border-emerald-700'
              : 'bg-rose-50 text-rose-900 border-rose-300'
          }`}
        >
          {notice.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="leading-snug">{notice.text}</span>
        </div>
      )}

      {/* Signed-Out Gate for Player Marketplace */}
      {!isSignedIn && subTab !== 'quick_sell' ? (
        <div className="bg-white border-2 border-amber-400 rounded-3xl p-6 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-sm">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              سجّل الدخول بـ STARK ID لدخول سوق اللاعبين
            </h3>
            <p className="text-xs font-bold text-slate-600 mt-1">
              اعرض بتاتك للبيع أو اشترِ أي بت يعرضه اللاعبون فوراً بعد تسجيل الدخول.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-6 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs border-2 border-amber-500 cursor-pointer shadow-sm"
          >
            فتح STARK ID الآن
          </button>
        </div>
      ) : subTab === 'browse' ? (
        /* BROWSE PLAYER LISTINGS */
        <div className="space-y-3">
          {/* Search + Sort + Filter Bar */}
          <div className="bg-white border-2 border-amber-300 rounded-2xl p-2.5 space-y-2 shadow-sm">
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="auto"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="ابحث باسم البت أو البائع (لوفي، زورو، ستيف، غوكو)..."
                  className="w-full min-h-[38px] bg-slate-100 border border-slate-200 focus:border-emerald-400 rounded-xl pr-9 pl-3 py-1.5 text-xs font-bold text-slate-900 outline-none"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {(
                  [
                    { id: 'newest', label: 'الأحدث' },
                    { id: 'cheapest', label: 'الأرخص' },
                    { id: 'strongest', label: 'الأقوى' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortMode(s.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black cursor-pointer transition ${
                      sortMode === s.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-50 text-amber-950 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5 mobile-scroll-x pb-0.5">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'anime', label: 'أنمي Lv.25' },
                { id: 'minecraft_pro', label: 'ماين كرافت Lv.25' },
                { id: 'minecraft', label: 'ماين كرافت' },
                { id: 'mythic', label: 'أبطال' },
                { id: 'christmas', label: 'كرسمس' },
                { id: 'rare', label: 'نادر' },
                { id: 'common', label: 'عادي' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setRarityFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap shrink-0 transition ${
                    rarityFilter === chip.id
                      ? 'bg-slate-900 text-amber-300'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {loadingMarket && activeListings.length === 0 ? (
            <div className="bg-white border-2 border-amber-300 rounded-3xl p-8 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span className="text-xs font-bold">جاري تحميل عروض السوق...</span>
            </div>
          ) : filteredMarketListings.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-amber-300 rounded-3xl p-7 text-center space-y-2.5">
              <Store className="w-10 h-10 mx-auto text-emerald-600 opacity-75" />
              <p className="text-xs font-black text-slate-900">
                {searchQuery.trim() || rarityFilter !== 'all'
                  ? 'لا توجد بتات معروضة تطابق بحثك حالياً'
                  : 'السوق فارغ حالياً — كن أول من يعرض بت للبيع!'}
              </p>
              <button
                type="button"
                onClick={() => setSubTab('list')}
                className="px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                + اعرض بت من حقيبتك
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredMarketListings.map((listing) => {
                const def = PET_DEFINITIONS.find((d) => d.id === listing.pet.petId);
                if (!def) return null;
                const rarity = getRarityLabel(def.rarity);
                const mult = listing.pet.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;
                const isMine = listing.sellerUid === currentUid;
                const canAfford = cash + 0.001 >= listing.priceCash;
                const isBusy = busyListingId === listing.id;

                return (
                  <div
                    key={listing.id}
                    className={`border-2 rounded-3xl p-3 shadow-sm flex flex-col justify-between gap-2.5 ${
                      listing.pet.isGolden
                        ? 'bg-amber-50 border-amber-400'
                        : isMine
                        ? 'bg-sky-50/70 border-sky-300'
                        : 'bg-white border-amber-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-2xl ${rarity.bg} border-2 flex items-center justify-center p-1 shrink-0`}
                      >
                        <Pet3DIcon
                          fluent3dUrl={def.fluent3dUrl}
                          emoji={def.emoji}
                          className="w-9 h-9"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <h4 className="text-xs font-black text-slate-950 truncate">
                            {listing.pet.isGolden ? '⭐ ' : ''}
                            {def.nameAr}
                          </h4>
                          <span className="text-[11px] font-mono font-black text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-lg shrink-0">
                            ×{mult}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-bold text-slate-600 truncate">
                          {rarity.label} · البائع:{' '}
                          <span className="text-slate-900 font-black">
                            {isMine ? 'أنت' : listing.sellerName}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                      <div className="flex items-center gap-0.5 text-sm font-mono font-black text-emerald-700 tabular-nums">
                        <DollarSign className="w-4 h-4 shrink-0" />
                        <span>{listing.priceCash.toLocaleString()}</span>
                      </div>

                      {isMine ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelItem(listing)}
                          className="min-h-[36px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Undo2 className="w-3.5 h-3.5" />
                          )}
                          <span>سحب العرض</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || !canAfford}
                          onClick={() => void handleBuyItem(listing, def)}
                          className={`min-h-[36px] px-3.5 rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer transition active:scale-95 disabled:opacity-50 ${
                            canAfford
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShoppingBag className="w-3.5 h-3.5" />
                          )}
                          <span>{canAfford ? 'شراء الآن' : 'كاش غير كافٍ'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === 'list' ? (
        /* CREATE A MARKET LISTING */
        <div className="bg-white border-2 border-amber-400 rounded-3xl p-3.5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>اختر بتاً غير مجهز وحدد السعر</span>
            </h3>
            <span className="text-[10.5px] font-mono font-black text-slate-600">
              المتاح: {unequippedPets.length}
            </span>
          </div>

          {unequippedPets.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-2.5">
              <Shield className="w-9 h-9 mx-auto text-amber-600 opacity-60" />
              <p className="text-xs font-black text-amber-950">
                لا توجد بتات غير مجهزة متاحة للعرض حالياً
              </p>
              <p className="text-[10.5px] font-bold text-slate-600">
                انزع التجهيز من صفحة Pets أو افتح بيضة جديدة لعرضها في السوق.
              </p>
              <button
                type="button"
                onClick={onGoToBuyEggs}
                className="px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                شراء بيضة جديدة
              </button>
            </div>
          ) : (
            <>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
                {unequippedPets.map((inst) => {
                  const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
                  if (!def) return null;
                  const rarity = getRarityLabel(def.rarity);
                  const mult = inst.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;
                  const selected = selectedPetInstanceId === inst.instanceId;
                  return (
                    <button
                      key={inst.instanceId}
                      type="button"
                      onClick={() => {
                        soundManager.playClick(soundEnabled);
                        setSelectedPetInstanceId(inst.instanceId);
                        const suggested = Math.max(
                          10,
                          getPetSellPrice(def.rarity, Boolean(inst.isGolden)) * 3
                        );
                        setPriceInput(String(suggested));
                      }}
                      className={`w-full rounded-2xl p-2 border-2 flex items-center justify-between gap-2 text-right transition cursor-pointer ${
                        selected
                          ? 'bg-amber-100 border-amber-500 shadow-sm'
                          : 'bg-slate-50 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl ${rarity.bg} border flex items-center justify-center shrink-0`}
                        >
                          <Pet3DIcon
                            fluent3dUrl={def.fluent3dUrl}
                            emoji={def.emoji}
                            className="w-6 h-6"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {inst.isGolden ? '⭐ ' : ''}
                            {def.nameAr}
                          </div>
                          <div className="text-[10px] font-mono font-bold text-amber-800">
                            ×{mult} نقر · {rarity.label}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black shrink-0 ${
                          selected
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {selected ? 'مختار ✓' : 'اختيار'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3 space-y-2.5">
                <label className="text-xs font-black text-emerald-950 block">
                  حدد سعر البيع بالدولار ($)
                </label>
                <div className="relative">
                  <DollarSign className="w-4 h-4 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="number"
                    min={MARKET_MIN_PRICE_CASH}
                    max={MARKET_MAX_PRICE_CASH}
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="w-full min-h-[42px] bg-white border-2 border-emerald-400 focus:border-emerald-600 rounded-xl pr-9 pl-3 py-2 text-sm font-mono font-black text-slate-900 outline-none tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[250, 1000, 3000, 10000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPriceInput(String(preset))}
                      className="py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10.5px] font-mono font-black cursor-pointer"
                    >
                      ${preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedPetInstanceId || creatingListing}
                onClick={() => void handlePublishListing()}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-500 hover:from-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {creatingListing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                <span>
                  {selectedPetDefForList
                    ? `نشر ${selectedPetDefForList.nameAr} في السوق بـ $${Math.max(
                        1,
                        Math.round(Number(priceInput) || 0)
                      ).toLocaleString()}`
                    : 'اختر بتاً لعرضه في السوق'}
                </span>
              </button>
            </>
          )}
        </div>
      ) : subTab === 'mine' ? (
        /* MY ACTIVE LISTINGS + SALES PAYOUTS */
        <div className="space-y-2.5">
          {myPendingPayouts.length > 0 && (
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-3xl p-3 space-y-2">
              <div className="text-xs font-black text-emerald-950">
                مبيعات بانتظار التحصيل ({myPendingPayouts.length})
              </div>
              {myPendingPayouts.map((item) => {
                const def = PET_DEFINITIONS.find((d) => d.id === item.pet.petId);
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-emerald-300 rounded-2xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        {def?.nameAr || item.pet.petId} · اشتراه {item.buyerName || 'لاعب'}
                      </div>
                      <div className="text-[11px] font-mono font-black text-emerald-700">
                        +${item.priceCash.toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyListingId === item.id}
                      onClick={() => void handleClaimItemPayout(item)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {busyListingId === item.id ? 'جاري...' : 'استلام الكاش'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white border-2 border-sky-300 rounded-3xl p-3 space-y-2 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900">
                معروضاتي النشطة ({myActiveListings.length})
              </span>
              <button
                type="button"
                onClick={() => setSubTab('list')}
                className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-black cursor-pointer"
              >
                + عرض جديد
              </button>
            </div>

            {myActiveListings.length === 0 ? (
              <p className="text-[11px] font-bold text-slate-500 text-center py-4">
                ليس لديك أي بتات معروضة في السوق حالياً.
              </p>
            ) : (
              <div className="space-y-2">
                {myActiveListings.map((item) => {
                  const def = PET_DEFINITIONS.find((d) => d.id === item.pet.petId);
                  if (!def) return null;
                  const rarity = getRarityLabel(def.rarity);
                  const isBusy = busyListingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="bg-sky-50/60 border border-sky-200 rounded-2xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${rarity.bg} border flex items-center justify-center shrink-0`}
                        >
                          <Pet3DIcon
                            fluent3dUrl={def.fluent3dUrl}
                            emoji={def.emoji}
                            className="w-7 h-7"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {item.pet.isGolden ? '⭐ ' : ''}
                            {def.nameAr}
                          </div>
                          <div className="text-[11px] font-mono font-black text-emerald-700">
                            ${item.priceCash.toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCancelItem(item)}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Undo2 className="w-3.5 h-3.5" />
                        )}
                        <span>سحب</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {mySoldClaimed.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-1.5">
              <div className="text-[11px] font-black text-slate-700">
                آخر مبيعاتك المكتملة ✓
              </div>
              {mySoldClaimed.map((item) => {
                const def = PET_DEFINITIONS.find((d) => d.id === item.pet.petId);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-[11px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
                  >
                    <span className="font-bold text-slate-800 truncate">
                      {def?.nameAr || item.pet.petId} ← {item.buyerName || 'مشتري'}
                    </span>
                    <span className="font-mono font-black text-emerald-700 shrink-0">
                      +${item.priceCash.toLocaleString()} ✓
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* QUICK NPC 25% INSTANT SELL (Original convenience preserved) */
        <div className="space-y-2.5">
          <div className="bg-white border-2 border-emerald-400 rounded-3xl p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black text-slate-900">بيع فوري مقابل كاش (25%)</h3>
                <p className="text-[10px] font-bold text-slate-600">
                  بيع سريع للنظام مباشرة — أو اعرضها للاعبين في تبويب «عرض للبيع» لسعر أعلى
                </p>
              </div>
            </div>

            {sellableRegularPets.length >= 2 &&
              (!confirmSellAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmSellAll(true)}
                  className="w-full py-2.5 px-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-400 text-emerald-900 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>
                    بيع كل العادية غير النشطة ({sellableRegularPets.length}) مقابل $
                    {sellableRegularTotal.toLocaleString()}
                  </span>
                </button>
              ) : (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-2.5 text-center space-y-2">
                  <p className="text-[11px] font-black text-amber-950">
                    تأكيد بيع {sellableRegularPets.length} بتات غير نشطة مقابل $
                    {sellableRegularTotal.toLocaleString()}؟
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
              ))}
          </div>

          {unequippedPets.length === 0 ? (
            <div className="bg-white border-2 border-amber-300 rounded-3xl p-6 text-center text-amber-900 shadow-sm space-y-2.5">
              <Check className="w-8 h-8 mx-auto text-emerald-600 opacity-75" />
              <p className="text-xs font-black">لا توجد بتات غير نشطة متاحة للبيع</p>
            </div>
          ) : (
            <div className="space-y-2">
              {unequippedPets.map((instance) => {
                const def = PET_DEFINITIONS.find((d) => d.id === instance.petId);
                if (!def) return null;
                const rarityInfo = getRarityLabel(def.rarity);
                const sellPrice = getPetSellPrice(def.rarity, Boolean(instance.isGolden));
                const mult = instance.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;

                return (
                  <div
                    key={instance.instanceId}
                    className={`border-2 rounded-3xl p-3 flex items-center justify-between gap-2 shadow-sm ${
                      instance.isGolden
                        ? 'bg-amber-100 border-amber-500'
                        : 'bg-white border-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        className={`w-11 h-11 rounded-2xl ${rarityInfo.bg} flex items-center justify-center p-1 border-2 shrink-0`}
                      >
                        <Pet3DIcon
                          fluent3dUrl={def.fluent3dUrl}
                          emoji={def.emoji}
                          className="w-8 h-8"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <h4 className="text-xs font-black text-slate-900 truncate">
                            {instance.isGolden ? '⭐ ' : ''}
                            {def.nameAr}
                          </h4>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${rarityInfo.bg} ${rarityInfo.text}`}
                          >
                            {rarityInfo.label}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-mono font-black text-amber-800">
                          ×{mult} نقر
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleQuickSellOne(instance, def)}
                      className="min-h-[38px] px-3 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 text-white text-[11px] font-black font-mono shadow-sm flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
                    >
                      <DollarSign className="w-3.5 h-3.5 shrink-0" />
                      <span>بيع {sellPrice.toLocaleString()}</span>
                    </button>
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

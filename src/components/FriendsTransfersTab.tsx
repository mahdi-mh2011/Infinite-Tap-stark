import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Gift,
  History,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { PetInstance } from '../types';
import { PET_DEFINITIONS } from '../data/pets';
import { Pet3DIcon } from './Pet3DIcon';
import {
  FriendRequestRecord,
  FriendTransferRecord,
  StarkPublicProfile,
  isValidStarkId,
  lookupFriendByStarkId,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

type FriendsSubTab = 'friends' | 'transfer' | 'history';
type TransferMode = 'cash' | 'pet';

interface FriendsTransfersTabProps {
  isSignedIn: boolean;
  myUid: string | null;
  myStarkId: string | null;
  cash: number;
  pets: PetInstance[];
  equippedPetIds: string[];
  incomingFriendRequests: FriendRequestRecord[];
  sentFriendRequests: FriendRequestRecord[];
  incomingTransfers: FriendTransferRecord[];
  sentTransfers: FriendTransferRecord[];
  soundEnabled: boolean;
  onBackToHome: () => void;
  onOpenAccount: () => void;
  onSendFriendRequest: (friend: StarkPublicProfile) => Promise<void>;
  onRespondFriendRequest: (requestId: string, status: 'accepted' | 'rejected') => Promise<void>;
  onRemoveFriend: (requestId: string) => Promise<void>;
  onSendCash: (friend: StarkPublicProfile, amount: number) => Promise<void>;
  onSendPet: (friend: StarkPublicProfile, petInstanceId: string) => Promise<void>;
  onManualClaimTransfer: (transferId: string) => Promise<void>;
  onHideTransfer: (transferId: string, direction: 'in' | 'out') => Promise<void>;
  onClearClaimedHistory: () => Promise<void>;
}

export const FriendsTransfersTab: React.FC<FriendsTransfersTabProps> = ({
  isSignedIn,
  myUid,
  myStarkId,
  cash,
  pets,
  equippedPetIds,
  incomingFriendRequests,
  sentFriendRequests,
  incomingTransfers,
  sentTransfers,
  soundEnabled,
  onBackToHome,
  onOpenAccount,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onSendCash,
  onSendPet,
  onManualClaimTransfer,
  onHideTransfer,
  onClearClaimedHistory,
}) => {
  const [subTab, setSubTab] = useState<FriendsSubTab>('friends');
  const [transferMode, setTransferMode] = useState<TransferMode>('cash');
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundProfile, setFoundProfile] = useState<StarkPublicProfile | null>(null);
  const [selectedRecipient, setSelectedRecipient] = useState<StarkPublicProfile | null>(null);
  const [cashInput, setCashInput] = useState('');
  const [selectedPetInstanceId, setSelectedPetInstanceId] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
    window.setTimeout(() => setSuccessMsg((prev) => (prev === msg ? null : prev)), 3800);
  };

  const pendingIncomingRequests = useMemo(
    () => incomingFriendRequests.filter((r) => r.status === 'pending'),
    [incomingFriendRequests]
  );

  const acceptedFriends = useMemo(() => {
    if (!myUid) return [];
    const list: { requestId: string; profile: StarkPublicProfile }[] = [];
    const seen = new Set<string>();
    for (const r of incomingFriendRequests) {
      if (r.status === 'accepted' && r.senderUid !== myUid && !seen.has(r.senderUid)) {
        seen.add(r.senderUid);
        list.push({
          requestId: r.id,
          profile: {
            uid: r.senderUid,
            starkId: r.senderStarkId,
            displayName: r.senderName,
            level: r.senderLevel,
          },
        });
      }
    }
    for (const r of sentFriendRequests) {
      if (r.status === 'accepted' && r.recipientUid !== myUid && !seen.has(r.recipientUid)) {
        seen.add(r.recipientUid);
        list.push({
          requestId: r.id,
          profile: {
            uid: r.recipientUid,
            starkId: r.recipientStarkId,
            displayName: r.recipientName,
            level: r.recipientLevel,
          },
        });
      }
    }
    return list;
  }, [myUid, incomingFriendRequests, sentFriendRequests]);

  const unequippedPets = useMemo(
    () => pets.filter((p) => !equippedPetIds.includes(p.instanceId)),
    [pets, equippedPetIds]
  );

  const pendingIncomingTransfers = useMemo(
    () => incomingTransfers.filter((t) => t.status === 'pending'),
    [incomingTransfers]
  );

  const mergedHistory = useMemo(() => {
    const items = [
      ...incomingTransfers.map((t) => ({ ...t, direction: 'in' as const })),
      ...sentTransfers.map((t) => ({ ...t, direction: 'out' as const })),
    ];
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  }, [incomingTransfers, sentTransfers]);

  const handleCopyMyId = () => {
    if (!myStarkId) return;
    soundManager.playClick(soundEnabled);
    try {
      void navigator.clipboard.writeText(myStarkId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    soundManager.playClick(soundEnabled);
    setErrorMsg(null);
    setFoundProfile(null);
    const clean = searchId.trim();
    if (!isValidStarkId(clean)) {
      setErrorMsg('أدخل ايدي الأصدقاء (Infinite Tap ID) صحيح مكون من 6 أرقام.');
      return;
    }
    if (clean === myStarkId) {
      setErrorMsg('هذا هو رقم حسابك الشخصي.');
      return;
    }
    setSearching(true);
    try {
      const profile = await lookupFriendByStarkId(clean);
      if (!profile) {
        setErrorMsg('لم يتم العثور على لاعب بهذا الرقم.');
      } else {
        setFoundProfile(profile);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر البحث الآن.');
    } finally {
      setSearching(false);
    }
  };

  const handleAddFriend = async (profile: StarkPublicProfile) => {
    soundManager.playClick(soundEnabled);
    setErrorMsg(null);
    setBusyAction(`add_${profile.uid}`);
    try {
      await onSendFriendRequest(profile);
      setFoundProfile(null);
      setSearchId('');
      showSuccess(`تم إرسال طلب صداقة إلى ${profile.displayName} ✓`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال طلب الصداقة.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartTransferTo = (profile: StarkPublicProfile, mode: TransferMode) => {
    soundManager.playClick(soundEnabled);
    setSelectedRecipient(profile);
    setTransferMode(mode);
    setErrorMsg(null);
    setSubTab('transfer');
  };

  const handleSendTransfer = async () => {
    soundManager.playClick(soundEnabled);
    setErrorMsg(null);
    if (!selectedRecipient) {
      setErrorMsg('اختر صديقاً من القائمة أو ابحث عنه عبر ايدي الأصدقاء (Infinite Tap ID) أولاً.');
      return;
    }

    if (transferMode === 'cash') {
      const amount = Math.floor(Number(cashInput) || 0);
      if (amount < 1) {
        setErrorMsg('أدخل مبلغاً لا يقل عن $1.');
        return;
      }
      if (amount > Math.floor(cash)) {
        setErrorMsg('رصيد الكاش لديك غير كافٍ.');
        return;
      }
      setBusyAction('send_transfer');
      try {
        await onSendCash(selectedRecipient, amount);
        setCashInput('');
        showSuccess(`تم إرسال $${amount.toLocaleString()} إلى ${selectedRecipient.displayName} ✓`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال الكاش.');
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (!selectedPetInstanceId) {
      setErrorMsg('اختر بتاً غير مجهّز لإرساله أولاً.');
      return;
    }
    setBusyAction('send_transfer');
    try {
      await onSendPet(selectedRecipient, selectedPetInstanceId);
      setSelectedPetInstanceId('');
      showSuccess(`تم إرسال البت بنجاح إلى ${selectedRecipient.displayName} ✓`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال البت.');
    } finally {
      setBusyAction(null);
    }
  };

  const getPetMeta = (petId: string) =>
    PET_DEFINITIONS.find((d) => d.id === petId) ?? null;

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

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-900 text-amber-300 text-[10px] font-black border border-emerald-700 shadow-sm font-mono tabular-nums">
          <DollarSign className="w-3 h-3 text-emerald-300" />
          <span>${Math.floor(cash).toLocaleString()}</span>
        </span>
      </div>

      {/* Hero Header with My STARK ID */}
      <div className="bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 border-2 border-amber-400 rounded-3xl p-4 shadow-md text-white space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-amber-300 leading-tight">
                الأصدقاء والتحويلات
              </h2>
              <p className="text-[11px] font-bold text-slate-300 mt-0.5 truncate">
                أضف أصدقاءك وحوّل لهم كاش أو بتات بأمان
              </p>
            </div>
          </div>
          {pendingIncomingRequests.length + pendingIncomingTransfers.length > 0 && (
            <span className="px-2 py-1 rounded-xl bg-rose-500 text-white text-[10px] font-black shrink-0">
              {pendingIncomingRequests.length + pendingIncomingTransfers.length} جديد
            </span>
          )}
        </div>

        {isSignedIn && (
          <div className="bg-white/10 border border-white/15 rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[9.5px] font-bold text-slate-300">
                ايدي الأصدقاء (Infinite Tap ID · 6 أرقام)
              </div>
              <div className="text-base font-black font-mono text-amber-300 tracking-[0.16em]" dir="ltr">
                {myStarkId ? `#${myStarkId}` : '......'}
              </div>
              <div className="text-[9.5px] font-semibold text-slate-200/90 mt-0.5 truncate">
                شارك هذا الرقم مع أصدقائك للإضافة واستلام الكاش والبتات
              </div>
            </div>
            {myStarkId && (
              <button
                type="button"
                onClick={handleCopyMyId}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition shrink-0"
              >
                {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sign-in Gate */}
      {!isSignedIn ? (
        <div className="bg-white border-2 border-amber-300 rounded-3xl p-5 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">سجّل الدخول للحصول على Infinite Tap ID</h3>
            <p className="text-[11px] font-bold text-slate-500 mt-1 leading-relaxed">
              تحتاج إلى حساب للحصول على ايدي اللعبة (Infinite Tap ID من 6 أرقام) لإضافة الأصدقاء وإرسال أو استلام الكاش والبتات.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(soundEnabled);
              onOpenAccount();
            }}
            className="w-full min-h-[44px] py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 text-xs font-black border-2 border-amber-500 shadow-sm cursor-pointer"
          >
            تسجيل الدخول / إنشاء حساب
          </button>
        </div>
      ) : (
        <>
          {/* 3 Clean Sub-tabs */}
          <div className="grid grid-cols-3 gap-1 bg-amber-100/90 border-2 border-amber-300 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setSubTab('friends');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                subTab === 'friends' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-white/50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>الأصدقاء</span>
              {pendingIncomingRequests.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                  {pendingIncomingRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setSubTab('transfer');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                subTab === 'transfer' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-white/50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تحويل</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setSubTab('history');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                subTab === 'history' ? 'bg-white text-slate-950 shadow-sm' : 'text-amber-950 hover:bg-white/50'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>السجل</span>
              {pendingIncomingTransfers.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center">
                  {pendingIncomingTransfers.length}
                </span>
              )}
            </button>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-300 rounded-2xl px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-600 text-white rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-[11px] font-black shadow-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* SUBTAB 1: FRIENDS LIST & ADD */}
          {subTab === 'friends' && (
            <div className="space-y-3">
              {/* Search by STARK ID */}
              <form
                onSubmit={handleLookup}
                className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-2.5"
              >
                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  <span>إضافة صديق عبر Infinite Tap ID</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="أدخل ايدي اللعبة (6 أرقام)..."
                    dir="ltr"
                    className="flex-1 min-w-0 bg-amber-50/70 border-2 border-amber-300 rounded-2xl px-3 py-2 text-sm font-mono font-black text-slate-900 placeholder:text-slate-400 outline-none focus:border-amber-500 text-center tracking-widest"
                  />
                  <button
                    type="submit"
                    disabled={searching || searchId.length !== 6}
                    className="px-4 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {searching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>بحث</span>
                  </button>
                </div>

                {foundProfile && (
                  <div className="bg-sky-50 border-2 border-sky-300 rounded-2xl p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        {foundProfile.displayName}
                      </div>
                      <div className="text-[10.5px] font-bold text-sky-800 font-mono" dir="ltr">
                        #{foundProfile.starkId} · Lv.{foundProfile.level}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyAction === `add_${foundProfile.uid}`}
                        onClick={() => void handleAddFriend(foundProfile)}
                        className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                      >
                        إضافة
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartTransferTo(foundProfile, 'cash')}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black cursor-pointer"
                      >
                        تحويل
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {/* Incoming Friend Requests */}
              {pendingIncomingRequests.length > 0 && (
                <div className="bg-white border-2 border-rose-300 rounded-3xl p-3.5 shadow-sm space-y-2">
                  <div className="text-xs font-black text-rose-900">
                    طلبات الصداقة الواردة ({pendingIncomingRequests.length})
                  </div>
                  <div className="space-y-2">
                    {pendingIncomingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="bg-rose-50/70 border border-rose-200 rounded-2xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {req.senderName}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500 font-mono" dir="ltr">
                            #{req.senderStarkId} · Lv.{req.senderLevel}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onRespondFriendRequest(req.id, 'accepted')}
                            className="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                            aria-label="قبول"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRespondFriendRequest(req.id, 'rejected')}
                            className="w-8 h-8 rounded-xl bg-slate-200 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
                            aria-label="رفض"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Saved Friends List */}
              <div className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-2.5">
                <div className="text-xs font-black text-slate-900">
                  قائمة الأصدقاء ({acceptedFriends.length})
                </div>

                {acceptedFriends.length === 0 ? (
                  <div className="py-6 text-center text-[11px] font-bold text-slate-500">
                    لا يوجد أصدقاء بعد. ابحث عن صديقك برقم Infinite Tap ID وأضفه الآن!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {acceptedFriends.map(({ requestId, profile }) => (
                      <div
                        key={profile.uid}
                        className="bg-amber-50/70 border border-amber-200 rounded-2xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {profile.displayName}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500 font-mono" dir="ltr">
                            #{profile.starkId} · Lv.{profile.level}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartTransferTo(profile, 'cash')}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer"
                          >
                            كاش
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartTransferTo(profile, 'pet')}
                            className="px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-black cursor-pointer"
                          >
                            بت
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRemoveFriend(requestId)}
                            aria-label="حذف صديق"
                            className="w-7 h-7 rounded-xl bg-slate-200/80 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUBTAB 2: TRANSFER CASH OR PETS */}
          {subTab === 'transfer' && (
            <div className="bg-white border-2 border-amber-300 rounded-3xl p-4 shadow-sm space-y-3">
              {/* Recipient Selector */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-slate-700">المستلم</div>
                {selectedRecipient ? (
                  <div className="bg-indigo-50 border-2 border-indigo-300 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        {selectedRecipient.displayName}
                      </div>
                      <div className="text-[10px] font-bold text-indigo-700 font-mono" dir="ltr">
                        #{selectedRecipient.starkId} · Lv.{selectedRecipient.level}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRecipient(null)}
                      className="text-[10px] font-black text-rose-700 bg-white border border-rose-200 px-2 py-1 rounded-xl cursor-pointer shrink-0"
                    >
                      تغيير
                    </button>
                  </div>
                ) : acceptedFriends.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {acceptedFriends.map(({ profile }) => (
                      <button
                        key={profile.uid}
                        type="button"
                        onClick={() => {
                          soundManager.playClick(soundEnabled);
                          setSelectedRecipient(profile);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-black text-slate-900 cursor-pointer"
                      >
                        {profile.displayName} <span className="font-mono text-slate-500">#{profile.starkId}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSubTab('friends')}
                    className="w-full py-2.5 rounded-2xl bg-amber-50 border border-dashed border-amber-400 text-[11px] font-black text-amber-900 cursor-pointer"
                  >
                    + ابحث عن صديق وأضفه أولاً للتحويل
                  </button>
                )}
              </div>

              {/* Transfer Type Toggle */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setTransferMode('cash');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    transferMode === 'cash' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700'
                  }`}
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>تحويل كاش</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setTransferMode('pet');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    transferMode === 'pet' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-700'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>تحويل بت</span>
                </button>
              </div>

              {transferMode === 'cash' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                    <span>المبلغ بالدولار ($)</span>
                    <span className="font-mono text-emerald-700">
                      المتاح: ${Math.floor(cash).toLocaleString()}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={Math.floor(cash)}
                    value={cashInput}
                    onChange={(e) => setCashInput(e.target.value)}
                    placeholder="أدخل المبلغ..."
                    dir="ltr"
                    className="w-full bg-emerald-50/60 border-2 border-emerald-300 rounded-2xl px-3 py-2.5 text-base font-mono font-black text-slate-900 outline-none focus:border-emerald-600 text-center"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 50, 100, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashInput(String(Math.min(Math.floor(cash), amt)))}
                        className="py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[10.5px] font-black font-mono text-emerald-800 cursor-pointer"
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-600">
                    اختر بتاً غير مجهّز للإرسال ({unequippedPets.length})
                  </div>
                  {unequippedPets.length === 0 ? (
                    <div className="py-5 text-center text-[11px] font-bold text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                      لا توجد بتات غير مجهزة متاحة للتحويل حالياً.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-[220px] mobile-scroll">
                      {unequippedPets.map((inst) => {
                        const def = getPetMeta(inst.petId);
                        if (!def) return null;
                        const isSelected = selectedPetInstanceId === inst.instanceId;
                        const power = inst.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;
                        return (
                          <button
                            key={inst.instanceId}
                            type="button"
                            onClick={() => {
                              soundManager.playClick(soundEnabled);
                              setSelectedPetInstanceId(inst.instanceId);
                            }}
                            className={`rounded-2xl p-2.5 border-2 text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                              isSelected
                                ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-200'
                                : 'bg-slate-50 border-slate-200 hover:border-purple-300'
                            }`}
                          >
                            <Pet3DIcon
                              fluent3dUrl={def.fluent3dUrl}
                              emoji={def.emoji}
                              className="w-9 h-9"
                            />
                            <div className="text-[10.5px] font-black text-slate-900 truncate w-full">
                              {inst.isGolden ? 'ذهبي · ' : ''}
                              {def.nameAr}
                            </div>
                            <div className="text-[10px] font-mono font-bold text-purple-700">
                              ×{Math.round(power * 10) / 10}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busyAction === 'send_transfer' || !selectedRecipient}
                onClick={() => void handleSendTransfer()}
                className={`w-full min-h-[46px] py-3 rounded-2xl text-white text-xs font-black flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed ${
                  transferMode === 'cash'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600'
                }`}
              >
                {busyAction === 'send_transfer' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {busyAction === 'send_transfer'
                    ? 'جاري التحويل...'
                    : transferMode === 'cash'
                      ? 'إرسال الكاش الآن'
                      : 'إرسال البت الآن'}
                </span>
              </button>
            </div>
          )}

          {/* SUBTAB 3: TRANSFER HISTORY */}
          {subTab === 'history' && (
            <div className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900">
                  سجل التحويلات ({mergedHistory.length})
                </span>
                {mergedHistory.some((t) => t.status === 'claimed') && (
                  <button
                    type="button"
                    onClick={() => void onClearClaimedHistory()}
                    className="text-[10px] font-black text-rose-700 hover:underline cursor-pointer"
                  >
                    مسح المستلمة
                  </button>
                )}
              </div>

              {mergedHistory.length === 0 ? (
                <div className="py-6 text-center text-[11px] font-bold text-slate-500">
                  لا توجد تحويلات مسجلة بعد.
                </div>
              ) : (
                <div className="space-y-2">
                  {mergedHistory.map((item) => {
                    const isIncoming = item.direction === 'in';
                    const petDef = item.pet ? getPetMeta(item.pet.petId) : null;
                    const label =
                      item.type === 'cash'
                        ? `$${Math.floor(item.cashAmount).toLocaleString()} كاش`
                        : item.type === 'pet'
                          ? `${item.pet?.isGolden ? 'ذهبي · ' : ''}${petDef?.nameAr || 'بت'}`
                          : 'اشتراك Infinity Tab One';

                    return (
                      <div
                        key={`${item.direction}_${item.id}`}
                        className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isIncoming
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-sky-100 text-sky-700'
                            }`}
                          >
                            {item.type === 'pet' ? (
                              <Gift className="w-4 h-4" />
                            ) : (
                              <DollarSign className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">
                              {isIncoming ? `من ${item.senderName}` : `إلى ${item.recipientName}`} ·{' '}
                              <span className="text-emerald-700">{label}</span>
                            </div>
                            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                              {item.status === 'pending' ? (
                                <>
                                  <Clock className="w-3 h-3 text-amber-500" />
                                  <span>بانتظار الاستلام</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>تم الاستلام</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {isIncoming && item.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => void onManualClaimTransfer(item.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer shrink-0"
                          >
                            استلام
                          </button>
                        ) : item.status === 'claimed' ? (
                          <button
                            type="button"
                            onClick={() => void onHideTransfer(item.id, item.direction)}
                            aria-label="إخفاء"
                            className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-400 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

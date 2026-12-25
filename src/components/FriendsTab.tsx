import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  DollarSign,
  Gift,
  Loader2,
  Search,
  Send,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
} from 'lucide-react';
import { PET_DEFINITIONS, getRarityLabel, getRequiredLevelForPet } from '../data/pets';
import { PetInstance } from '../types';
import {
  FriendTransferRecord,
  StarkPublicProfile,
  isValidStarkId,
  lookupFriendByStarkId,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';
import { Pet3DIcon } from './Pet3DIcon';

interface FriendsTabProps {
  isSignedIn: boolean;
  myStarkId: string | null;
  myName: string;
  cash: number;
  pets: PetInstance[];
  equippedPetIds: string[];
  incomingTransfers: FriendTransferRecord[];
  sentTransfers: FriendTransferRecord[];
  soundEnabled: boolean;
  onOpenAccount: () => void;
  onSendCash: (friend: StarkPublicProfile, amount: number) => Promise<void>;
  onSendPet: (friend: StarkPublicProfile, petInstanceId: string) => Promise<void>;
  onManualClaimTransfer: (transferId: string) => Promise<void>;
  onBackToHome: () => void;
}

export const FriendsTab: React.FC<FriendsTabProps> = ({
  isSignedIn,
  myStarkId,
  myName,
  cash,
  pets,
  equippedPetIds,
  incomingTransfers,
  sentTransfers,
  soundEnabled,
  onOpenAccount,
  onSendCash,
  onSendPet,
  onManualClaimTransfer,
  onBackToHome,
}) => {
  const [searchId, setSearchId] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundFriend, setFoundFriend] = useState<StarkPublicProfile | null>(null);

  const [sendMode, setSendMode] = useState<'cash' | 'pet'>('cash');
  const [cashInput, setCashInput] = useState('50');
  const [selectedPetInstanceId, setSelectedPetInstanceId] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedMyId, setCopiedMyId] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const sendablePets = pets.filter((p) => !equippedPetIds.includes(p.instanceId));

  useEffect(() => {
    if (selectedPetInstanceId && !sendablePets.some((p) => p.instanceId === selectedPetInstanceId)) {
      setSelectedPetInstanceId('');
      return;
    }
    if (selectedPetInstanceId && foundFriend) {
      const sel = sendablePets.find((p) => p.instanceId === selectedPetInstanceId);
      const selDef = sel ? PET_DEFINITIONS.find((d) => d.id === sel.petId) : null;
      if (selDef && foundFriend.level < getRequiredLevelForPet(selDef)) {
        setSelectedPetInstanceId('');
      }
    }
  }, [sendablePets, selectedPetInstanceId, foundFriend]);

  const handleCopyMyId = async () => {
    if (!myStarkId) return;
    try {
      await navigator.clipboard.writeText(myStarkId);
      soundManager.playClick(soundEnabled);
      setCopiedMyId(true);
      window.setTimeout(() => setCopiedMyId(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.replace(/\D/g, '').slice(0, 6);
    setLookupError(null);
    setActionError(null);
    setActionSuccess(null);

    if (!isSignedIn) {
      setLookupError('سجّل الدخول بـ STARK ID أولاً للبحث عن أصدقائك.');
      setFoundFriend(null);
      return;
    }

    if (!isValidStarkId(clean)) {
      setFoundFriend(null);
      setLookupError('أدخل رقم STARK ID مكون من 6 أرقام.');
      return;
    }

    if (myStarkId && clean === myStarkId) {
      setFoundFriend(null);
      setLookupError('هذا هو رقم STARK ID الخاص بك! أدخل ID صديقك.');
      return;
    }

    setLookupLoading(true);
    try {
      const profile = await lookupFriendByStarkId(clean);
      if (!profile) {
        setFoundFriend(null);
        setLookupError(`لم يتم العثور على STARK ID بالمعرف #${clean}`);
      } else {
        setFoundFriend(profile);
        soundManager.playClick(soundEnabled);
      }
    } catch {
      setFoundFriend(null);
      setLookupError('تعذر البحث الآن. تأكد من اتصالك بالإنترنت.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleIdInputChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setSearchId(digits);
    setActionError(null);
    setActionSuccess(null);
    if (digits.length < 6) {
      setFoundFriend(null);
      setLookupError(null);
    } else if (isSignedIn) {
      void runLookup(digits);
    }
  };

  const handleSendSubmit = async () => {
    if (!foundFriend || sending) return;
    setActionError(null);
    setActionSuccess(null);

    if (sendMode === 'cash') {
      const parsed = Math.floor(Number(cashInput) || 0);
      if (parsed < 1) {
        setActionError('أدخل مبلغاً لا يقل عن $1.');
        return;
      }
      if (cash < parsed) {
        setActionError('رصيد الكاش لديك غير كافٍ.');
        return;
      }
      setSending(true);
      try {
        await onSendCash(foundFriend, parsed);
        soundManager.playExchange(soundEnabled);
        setActionSuccess(
          `تم إرسال $${parsed.toLocaleString()} بنجاح إلى ${foundFriend.displayName} (#${foundFriend.starkId}) ✓`
        );
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'تعذر إرسال الفلوس الآن.');
      } finally {
        setSending(false);
      }
      return;
    }

    if (!selectedPetInstanceId) {
      setActionError('اختر Pet لإرساله من القائمة.');
      return;
    }
    const targetPet = sendablePets.find((p) => p.instanceId === selectedPetInstanceId);
    const targetDef = targetPet ? PET_DEFINITIONS.find((d) => d.id === targetPet.petId) : null;
    if (targetDef) {
      const reqLv = getRequiredLevelForPet(targetDef);
      if (foundFriend.level < reqLv) {
        setActionError(`ميصير! مستوى صديقك (Lv.${foundFriend.level}) لا يكفي — يحتاج Lv.${reqLv}.`);
        return;
      }
    }
    setSending(true);
    try {
      await onSendPet(foundFriend, selectedPetInstanceId);
      soundManager.playExchange(soundEnabled);
      setSelectedPetInstanceId('');
      setActionSuccess(
        `تم إرسال ${targetDef?.nameAr || 'Pet'} بنجاح إلى ${foundFriend.displayName} (#${foundFriend.starkId}) ✓`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إرسال الـ Pet الآن.');
    } finally {
      setSending(false);
    }
  };

  const combinedHistory = [
    ...incomingTransfers.map((t) => ({ ...t, direction: 'in' as const })),
    ...sentTransfers.map((t) => ({ ...t, direction: 'out' as const })),
  ].sort((a, b) => b.createdAtMs - a.createdAtMs);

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

        <div className="flex items-center gap-1.5 bg-white border-2 border-sky-300 px-3 py-1 rounded-2xl shadow-sm">
          <Users className="w-3.5 h-3.5 text-sky-600" />
          <span className="text-[11px] font-black text-slate-900">الأصدقاء والإرسال</span>
        </div>
      </div>

      {/* My STARK ID Identity Card */}
      {!isSignedIn ? (
        <div className="bg-white border-2 border-amber-400 rounded-3xl p-4 shadow-sm text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-sm">
            <UserPlus className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-900">أنشئ STARK ID الخاص بك</h2>
            <p className="text-[11px] font-bold text-slate-600 mt-1 leading-relaxed">
              للحصول على رقم STARK ID مكون من 6 أرقام وإرسال الفلوس والـ Pets لأصدقائك، سجّل الدخول أو أنشئ STARK ID الآن.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAccount}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black text-xs shadow-sm cursor-pointer active:scale-95"
          >
            فتح STARK ID الآن
          </button>
        </div>
      ) : (
        <div className="bg-slate-900 text-white border-2 border-amber-400 rounded-3xl p-3.5 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-black text-amber-300 block">
                STARK ID · {myName}
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs font-bold text-slate-300">الـ ID الخاص بك:</span>
                <span className="text-xl font-mono font-black tracking-[0.18em] text-amber-300 tabular-nums" dir="ltr">
                  {myStarkId ? `#${myStarkId}` : '......'}
                </span>
              </div>
            </div>
            {myStarkId && (
              <button
                type="button"
                onClick={handleCopyMyId}
                className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedMyId ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>نُسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search Friend by 6-Digit STARK ID */}
      <div className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-3">
        <div>
          <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <Search className="w-4 h-4 text-sky-600" />
            <span>البحث عن صديق عبر STARK ID</span>
          </h3>
          <p className="text-[10px] font-bold text-slate-500 mt-0.5">
            اكتب الـ ID المكون من 6 أرقام لعرض اسم الصديق ومعرّفه فقط
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(searchId);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            dir="ltr"
            inputMode="numeric"
            maxLength={6}
            value={searchId}
            onChange={(e) => handleIdInputChange(e.target.value)}
            placeholder="123456"
            className="flex-1 min-w-0 bg-amber-50 border-2 border-amber-300 focus:border-sky-500 rounded-2xl px-3 py-2.5 text-center text-base font-mono font-black tracking-[0.25em] text-slate-900 outline-none tabular-nums"
          />
          <button
            type="submit"
            disabled={lookupLoading || searchId.length !== 6}
            className="min-h-[44px] px-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 shrink-0"
          >
            {lookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>بحث</span>
          </button>
        </form>

        {lookupError && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{lookupError}</span>
          </div>
        )}

        {/* Friend Public Identity Card (Name, Level & STARK ID) */}
        {foundFriend && (
          <div className="bg-sky-50 border-2 border-sky-400 rounded-2xl p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-sky-700">STARK ID</div>
                <div className="text-sm font-black text-slate-900 truncate">
                  {foundFriend.displayName}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="px-2 py-1 rounded-xl bg-amber-100 border border-amber-300 font-mono font-black text-[11px] text-amber-900 tabular-nums">
                Lv.{foundFriend.level}
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-white border border-sky-300 font-mono font-black text-xs text-sky-900 tabular-nums" dir="ltr">
                #{foundFriend.starkId}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Send Gift Panel (shown once friend is verified by ID) */}
      {foundFriend && isSignedIn && (
        <div className="bg-white border-2 border-emerald-400 rounded-3xl p-3.5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-emerald-600" />
              <span>إرسال إلى {foundFriend.displayName}</span>
            </h3>
            <span className="text-[10px] font-mono font-black text-emerald-700 tabular-nums">
              رصيدك: ${cash.toLocaleString()}
            </span>
          </div>

          {/* Switcher: Cash vs Pet */}
          <div className="grid grid-cols-2 gap-1.5 bg-amber-50 border border-amber-200 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setSendMode('cash');
                setActionError(null);
              }}
              className={`min-h-[38px] rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                sendMode === 'cash'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>إرسال فلوس ($)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setSendMode('pet');
                setActionError(null);
              }}
              className={`min-h-[38px] rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                sendMode === 'pet'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>إرسال Pet ({sendablePets.length})</span>
            </button>
          </div>

          {sendMode === 'cash' ? (
            <div className="space-y-2.5">
              <div className="relative">
                <DollarSign className="w-4 h-4 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="number"
                  min={1}
                  max={Math.floor(cash)}
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value)}
                  placeholder="أدخل المبلغ بالدولار"
                  className="w-full bg-emerald-50 border-2 border-emerald-300 focus:border-emerald-500 rounded-2xl pr-9 pl-3 py-2 text-sm font-mono font-black text-slate-900 outline-none tabular-nums"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[10, 50, 100, 500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCashInput(String(preset))}
                    className="py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-mono font-black cursor-pointer active:scale-95"
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5 text-[10.5px] font-bold text-sky-900 flex items-center justify-between gap-2">
                <span>إرسال الـ Pets حسب مستوى صديقك</span>
                <span className="font-mono font-black text-sky-700">Lv.{foundFriend.level}</span>
              </div>

              {sendablePets.length === 0 ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center text-[11px] font-bold text-amber-900">
                  لا توجد Pets غير مجهزة للإرسال. انزع التجهيز من صفحة Pets أولاً أو اشترِ بيضة جديدة.
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                  {sendablePets.map((inst) => {
                    const def = PET_DEFINITIONS.find((d) => d.id === inst.petId);
                    if (!def) return null;
                    const reqLv = getRequiredLevelForPet(def);
                    const isLevelLocked = foundFriend.level < reqLv;
                    const isSelected = !isLevelLocked && selectedPetInstanceId === inst.instanceId;
                    const rarity = getRarityLabel(def.rarity);
                    const mult = inst.isGolden ? def.tapMultiplier * 3 : def.tapMultiplier;
                    return (
                      <button
                        key={inst.instanceId}
                        type="button"
                        disabled={isLevelLocked}
                        onClick={() => {
                          if (isLevelLocked) return;
                          soundManager.playClick(soundEnabled);
                          setSelectedPetInstanceId(inst.instanceId);
                          setActionError(null);
                        }}
                        className={`w-full rounded-2xl p-2 border-2 flex items-center justify-between gap-2 text-right transition ${
                          isLevelLocked
                            ? 'bg-slate-100 border-slate-200 opacity-65 cursor-not-allowed'
                            : isSelected
                              ? 'bg-amber-100 border-amber-500 shadow-sm cursor-pointer'
                              : 'bg-slate-50 border-slate-200 hover:bg-amber-50 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-9 h-9 rounded-xl ${rarity.bg} border flex items-center justify-center shrink-0`}>
                            <Pet3DIcon fluent3dUrl={def.fluent3dUrl} emoji={def.emoji} className="w-6 h-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">
                              {inst.isGolden ? '⭐ ' : ''}
                              {def.nameAr}
                            </div>
                            <div className="text-[10px] font-mono font-bold text-amber-800 flex items-center gap-1.5">
                              <span>×{mult} نقر</span>
                              <span className="text-slate-400">·</span>
                              <span className={isLevelLocked ? 'text-rose-600 font-black' : 'text-sky-700'}>
                                Lv.{reqLv}+
                              </span>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-black px-2 py-1 rounded-xl shrink-0 flex items-center gap-1 ${
                            isLevelLocked
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : isSelected
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isLevelLocked ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Lv.{reqLv}</span>
                            </>
                          ) : isSelected ? (
                            'مختار ✓'
                          ) : (
                            'اختيار'
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {actionError && (
            <div className="bg-rose-50 border border-rose-300 rounded-2xl px-3 py-2 text-[11px] font-bold text-rose-800 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="bg-emerald-50 border border-emerald-400 rounded-2xl px-3 py-2 text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          <button
            type="button"
            disabled={sending || (sendMode === 'pet' && !selectedPetInstanceId)}
            onClick={() => void handleSendSubmit()}
            className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 text-white font-black text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>
              {sending
                ? 'جاري الإرسال...'
                : sendMode === 'cash'
                ? `إرسال $${Math.max(0, Math.floor(Number(cashInput) || 0)).toLocaleString()} إلى ${foundFriend.displayName}`
                : `إرسال الـ Pet إلى ${foundFriend.displayName}`}
            </span>
          </button>
        </div>
      )}

      {/* Transfers History (Incoming & Sent) */}
      {isSignedIn && (
        <div className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-2.5">
          <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>سجل الإرسال والاستلام ({combinedHistory.length})</span>
          </h3>

          {combinedHistory.length === 0 ? (
            <p className="text-[11px] font-bold text-slate-500 text-center py-4">
              لا توجد تحويلات مع الأصدقاء حتى الآن.
            </p>
          ) : (
            <div className="space-y-2">
              {combinedHistory.slice(0, 12).map((item) => {
                const petDef = item.pet
                  ? PET_DEFINITIONS.find((d) => d.id === item.pet!.petId)
                  : null;
                const isIncoming = item.direction === 'in';
                const peerName = isIncoming ? item.senderName : item.recipientName;
                const peerId = isIncoming ? item.senderStarkId : item.recipientStarkId;
                return (
                  <div
                    key={`${item.direction}_${item.id}`}
                    className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                      isIncoming && item.status === 'pending'
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-black text-slate-900 truncate">
                        {isIncoming ? '📥 من ' : '📤 إلى '}
                        {peerName} (#{peerId})
                      </div>
                      <div className="text-[10.5px] font-bold text-slate-600 mt-0.5">
                        {item.type === 'cash'
                          ? `كاش: $${item.cashAmount.toLocaleString()}`
                          : `Pet: ${item.pet?.isGolden ? '⭐ ' : ''}${petDef?.nameAr || item.pet?.petId || 'Pet'}`}
                      </div>
                    </div>

                    {isIncoming && item.status === 'pending' ? (
                      <button
                        type="button"
                        disabled={claimingId === item.id}
                        onClick={async () => {
                          setClaimingId(item.id);
                          try {
                            await onManualClaimTransfer(item.id);
                          } finally {
                            setClaimingId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {claimingId === item.id ? 'جاري...' : 'استلام الآن'}
                      </button>
                    ) : (
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ${
                          item.status === 'claimed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status === 'claimed' ? 'تم الاستلام ✓' : 'بانتظار الاستلام'}
                      </span>
                    )}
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

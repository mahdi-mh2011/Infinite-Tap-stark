import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Globe,
  Loader2,
  Lock,
  LogIn,
  MessageCircle,
  Search,
  Send,
  Shield,
  Smile,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { soundManager } from '../utils/audio';
import {
  FriendRequestRecord,
  StarkPublicProfile,
  isAdminUser,
  isValidStarkId,
  lookupFriendByStarkId,
} from '../utils/cloudSave';
import { SavedFriendQuickEntry } from './GameStoreTab';
import {
  ChatMessageRecord,
  adminExecuteCommand,
  sendChatMessage,
  subscribeDmMessages,
  subscribeGlobalMessages,
} from '../services/starkMessagesService';

interface StarkMessagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: FirebaseUser | null;
  authReady: boolean;
  currentPlayerName?: string;
  soundEnabled?: boolean;
  savedFriends?: SavedFriendQuickEntry[];
  myStarkId?: string | null;
  incomingFriendRequests?: FriendRequestRecord[];
  onSendFriendRequest?: (friend: StarkPublicProfile) => Promise<void>;
  onRespondFriendRequest?: (requestId: string, status: 'accepted' | 'rejected') => Promise<void>;
  onRemoveFriend?: (requestId: string) => Promise<void>;
  onOpenAccount: () => void;
}

type MainTab = 'global' | 'dms' | 'friends' | 'admin';

const QUICK_EMOJIS = ['😊', '🔥', '👍', '❤️', '🚀', '⭐', '😎', '🎉', '🎮', '💡', '👋', '💰'];

export const StarkMessagesModal: React.FC<StarkMessagesModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  authReady,
  currentPlayerName = 'لاعب STARK',
  soundEnabled = true,
  savedFriends = [],
  myStarkId = null,
  incomingFriendRequests = [],
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onOpenAccount,
}) => {
  const [activeTab, setActiveTab] = useState<MainTab>('global');
  const [selectedDmPeer, setSelectedDmPeer] = useState<StarkPublicProfile | null>(null);

  // Messages state
  const [globalMessages, setGlobalMessages] = useState<ChatMessageRecord[]>([]);
  const [dmMessages, setDmMessages] = useState<ChatMessageRecord[]>([]);
  const [inputText, setInputText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Add Friend state
  const [friendSearchId, setFriendSearchId] = useState('');
  const [friendSearchLoading, setFriendSearchLoading] = useState(false);
  const [friendSearchError, setFriendSearchError] = useState<string | null>(null);
  const [foundPlayer, setFoundPlayer] = useState<StarkPublicProfile | null>(null);
  const [friendActionSuccess, setFriendActionSuccess] = useState<string | null>(null);
  const [friendActionBusy, setFriendActionBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [respondingReqId, setRespondingReqId] = useState<string | null>(null);

  // Admin Console state
  const [adminCommandInput, setAdminCommandInput] = useState('');
  const [adminLogs, setAdminLogs] = useState<Array<{ id: string; role: 'user' | 'ai'; text: string; time: number }>>([
    {
      id: 'welcome_admin',
      role: 'ai',
      text: 'أهلاً بك يا مدير STARK (jafarmhmd04@gmail.com). اكتب أي أمر أو استفسار وسيقوم مساعد Magic AI بتنفيذه فوراً.',
      time: Date.now(),
    },
  ]);
  const [adminBusy, setAdminBusy] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const adminEndRef = useRef<HTMLDivElement | null>(null);

  const isAdmin = isAdminUser(currentUser);
  const isSignedIn = Boolean(currentUser);

  // Escape key listener for PC/Desktop
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedDmPeer) {
          setSelectedDmPeer(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedDmPeer, onClose]);

  // Subscribe to Global Messages
  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeGlobalMessages(
      (msgs) => setGlobalMessages(msgs),
      (err) => console.error('Global chat error:', err)
    );
    return () => unsub();
  }, [isOpen]);

  // Subscribe to DM Messages when peer selected
  useEffect(() => {
    if (!isOpen || !currentUser || !selectedDmPeer) return;
    const unsub = subscribeDmMessages(
      currentUser.uid,
      selectedDmPeer.uid,
      (msgs) => setDmMessages(msgs),
      (err) => console.error('DM chat error:', err)
    );
    return () => unsub();
  }, [isOpen, currentUser, selectedDmPeer]);

  // Auto scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, globalMessages.length, dmMessages.length, selectedDmPeer]);

  useEffect(() => {
    if (isOpen && activeTab === 'admin') {
      adminEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeTab, adminLogs.length]);

  const handleCopyMyId = async () => {
    if (!myStarkId) return;
    try {
      await navigator.clipboard.writeText(myStarkId);
      soundManager.playClick(soundEnabled);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSearchFriend = async (rawId: string) => {
    const clean = rawId.replace(/\D/g, '').slice(0, 6);
    setFriendSearchId(clean);
    setFriendSearchError(null);
    setFriendActionSuccess(null);

    if (clean.length < 6) {
      setFoundPlayer(null);
      return;
    }

    if (myStarkId && clean === myStarkId) {
      setFoundPlayer(null);
      setFriendSearchError('هذا هو رقم STARK ID الخاص بك!');
      return;
    }

    setFriendSearchLoading(true);
    try {
      const profile = await lookupFriendByStarkId(clean);
      if (!profile) {
        setFoundPlayer(null);
        setFriendSearchError(`لم يتم العثور على لاعب بالمعرف #${clean}`);
      } else {
        setFoundPlayer(profile);
        soundManager.playClick(soundEnabled);
      }
    } catch {
      setFoundPlayer(null);
      setFriendSearchError('تعذر البحث عن اللاعب حالياً. تحقق من اتصالك.');
    } finally {
      setFriendSearchLoading(false);
    }
  };

  const handleSendFriendReq = async () => {
    if (!foundPlayer || friendActionBusy) return;
    setFriendActionBusy(true);
    setFriendSearchError(null);
    soundManager.playClick(soundEnabled);

    try {
      if (onSendFriendRequest) {
        await onSendFriendRequest(foundPlayer);
        soundManager.playExchange(soundEnabled);
        setFriendActionSuccess(`تم إرسال طلب الصداقة إلى ${foundPlayer.displayName} بنجاح! ✓`);
      } else {
        setFriendActionSuccess(`تمت إضافة ${foundPlayer.displayName} بنجاح!`);
      }
    } catch (err) {
      setFriendSearchError(err instanceof Error ? err.message : 'تعذر إرسال طلب الصداقة.');
    } finally {
      setFriendActionBusy(false);
    }
  };

  const handleStartDmWithPlayer = (player: StarkPublicProfile | SavedFriendQuickEntry) => {
    soundManager.playClick(soundEnabled);
    setSelectedDmPeer({
      uid: player.uid,
      starkId: player.starkId,
      displayName: player.displayName,
      level: player.level,
    });
    setActiveTab('dms');
  };

  const handleSend = async () => {
    const txt = inputText.trim();
    if (!txt || !currentUser || isSendingMsg) return;
    setInputText('');
    setShowEmojiPicker(false);
    soundManager.playClick(soundEnabled);
    setIsSendingMsg(true);

    try {
      const recipientUid = selectedDmPeer ? selectedDmPeer.uid : null;
      const res = await sendChatMessage({
        currentUser,
        recipientUid,
        content: txt,
      });
      if (res.wasFiltered) {
        setStatusNotice('تمت تصفية الكلمات المسيئة تلقائياً.');
        window.setTimeout(() => setStatusNotice(null), 3500);
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
      window.setTimeout(() => setStatusNotice(null), 4000);
    } finally {
      setIsSendingMsg(false);
    }
  };

  const handleAdminCommandSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cmd = adminCommandInput.trim();
    if (!cmd || adminBusy) return;
    setAdminCommandInput('');
    soundManager.playClick(soundEnabled);

    setAdminLogs((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: cmd, time: Date.now() }]);
    setAdminBusy(true);

    try {
      const res = await adminExecuteCommand(cmd);
      setAdminLogs((prev) => [
        ...prev,
        { id: `ai_${Date.now()}`, role: 'ai', text: res.reply, time: Date.now() },
      ]);
    } catch (err) {
      setAdminLogs((prev) => [
        ...prev,
        {
          id: `ai_${Date.now()}`,
          role: 'ai',
          text: `خطأ في تنفيذ الأمر: ${err instanceof Error ? err.message : 'Unknown'}`,
          time: Date.now(),
        },
      ]);
    } finally {
      setAdminBusy(false);
    }
  };

  const pendingRequests = useMemo(
    () => incomingFriendRequests.filter((r) => r.status === 'pending'),
    [incomingFriendRequests]
  );

  if (!isOpen) return null;

  const modalContent = (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200 font-sans"
    >
      <div
        className={`w-full sm:max-w-[620px] h-[100dvh] sm:h-[86dvh] sm:max-h-[820px] sm:rounded-3xl border-0 sm:border-2 shadow-2xl flex flex-col overflow-hidden transition-all ${
          activeTab === 'admin'
            ? 'bg-[#131314] border-[#22d3ee]/50 text-slate-100'
            : 'bg-[#fff8e7] border-[#eab308]/60 text-slate-900'
        }`}
      >
        {/* Top Header */}
        <div
          className={`px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between border-b shrink-0 ${
            activeTab === 'admin'
              ? 'bg-[#1e1e20] border-[#22d3ee]/20 text-white'
              : 'bg-gradient-to-r from-[#9c5b24] via-[#78350f] to-[#451a03] text-[#fff8e7] border-[#eab308]/40 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedDmPeer ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setSelectedDmPeer(null);
                }}
                className="p-1.5 rounded-xl bg-black/20 hover:bg-black/35 text-white cursor-pointer transition flex items-center gap-1 text-xs font-bold shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span className="hidden sm:inline">رجوع</span>
              </button>
            ) : (
              <span className="w-9 h-9 rounded-2xl bg-black/20 border border-white/20 flex items-center justify-center shadow-inner shrink-0">
                {activeTab === 'admin' ? (
                  <Crown className="w-5 h-5 text-[#22d3ee]" />
                ) : activeTab === 'friends' ? (
                  <UserPlus className="w-5 h-5 text-amber-300" />
                ) : (
                  <MessageCircle className="w-5 h-5 text-amber-300" />
                )}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 truncate">
                <h2 className="text-sm sm:text-base font-black tracking-wide truncate">
                  {activeTab === 'admin'
                    ? 'STARK ADMIN • Magic AI'
                    : selectedDmPeer
                    ? selectedDmPeer.displayName
                    : activeTab === 'friends'
                    ? 'الأصدقاء وإضافة صديق'
                    : 'الرسائل • MESSAGES'}
                </h2>
                {activeTab === 'admin' && (
                  <span className="px-2 py-0.5 rounded-full bg-[#22d3ee]/20 border border-[#22d3ee]/40 text-[#22d3ee] text-[10px] font-black uppercase">
                    Admin
                  </span>
                )}
                {selectedDmPeer && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold shrink-0">
                    #{selectedDmPeer.starkId}
                  </span>
                )}
              </div>
              <p className="text-[11px] opacity-80 font-semibold truncate">
                {activeTab === 'admin'
                  ? 'لوحة تحكم Magic AI الفورية'
                  : selectedDmPeer
                  ? 'محادثة خاصة ومباشرة'
                  : activeTab === 'friends'
                  ? 'أضف أصدقاءك بالـ STARK ID وتواصل معهم فوراً'
                  : 'دردشة فورية Telegram-Style مع حماية تامة'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setActiveTab(activeTab === 'admin' ? 'global' : 'admin');
                }}
                className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
                  activeTab === 'admin'
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-[#22d3ee]/20 text-[#22d3ee] border border-[#22d3ee]/40 hover:bg-[#22d3ee]/30'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{activeTab === 'admin' ? 'الدردشة العادية' : 'STARK ADMIN'}</span>
                <span className="sm:hidden">Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-2xl bg-black/20 hover:bg-black/35 text-white cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unauthenticated Wall */}
        {!isSignedIn ? (
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border border-amber-500/40 text-amber-600 flex items-center justify-center">
              <LogIn className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black">يلزم تسجيل الدخول بـ STARK ID</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-[280px]">
                لإرسال الرسائل، إضافة الأصدقاء برقم الـ ID، وفتح محادثات فورية، يرجى تسجيل الدخول.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccount();
              }}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-md cursor-pointer transition"
            >
              تسجيل الدخول / إنشاء حساب
            </button>
          </div>
        ) : activeTab === 'admin' ? (
          /* Admin Console View */
          <div className="flex-1 flex flex-col min-h-0 bg-[#131314]">
            <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-3 mobile-scroll">
              {adminLogs.map((log) => (
                <div
                  key={log.id}
                  className={`flex flex-col ${log.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed shadow-md ${
                      log.role === 'user'
                        ? 'bg-[#22d3ee] text-slate-950 rounded-bl-sm font-bold'
                        : 'bg-[#1e1e20] text-slate-200 border border-[#22d3ee]/25 rounded-br-sm whitespace-pre-line'
                    }`}
                  >
                    {log.text}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 px-1">
                    {new Date(log.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
              <div ref={adminEndRef} />
            </div>

            {/* Quick Admin Chips */}
            <div className="px-3 py-2 bg-[#18181b] border-t border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {['اعرض الدردشات', '/lock', '/unlock', '/bans', '/flagged'].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    setAdminCommandInput(cmd);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[#22d3ee] text-xs font-black cursor-pointer transition shrink-0"
                >
                  {cmd}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleAdminCommandSubmit}
              className="p-3 bg-[#1e1e20] border-t border-slate-800 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={adminCommandInput}
                onChange={(e) => setAdminCommandInput(e.target.value)}
                placeholder="اكتب أي أمر للمدير أو اسأل Magic AI..."
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-[#22d3ee] rounded-2xl px-4 py-2.5 text-xs text-white outline-none"
              />
              <button
                type="submit"
                disabled={adminBusy}
                className="p-2.5 rounded-2xl bg-[#22d3ee] hover:bg-[#06b6d4] text-slate-950 font-black cursor-pointer transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : (
          /* Main User View: Global Chat / DMs / Friends */
          <div className="flex-1 flex flex-col min-h-0">
            {/* 3 Main Navigation Tabs */}
            {!selectedDmPeer && (
              <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#fef08a]/40 border-b border-amber-300 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setActiveTab('global');
                  }}
                  className={`py-2 px-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'global'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-amber-950 hover:bg-amber-200/50'
                  }`}
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <span className="truncate">الشات العام</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setActiveTab('dms');
                  }}
                  className={`py-2 px-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'dms'
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'text-amber-950 hover:bg-amber-200/50'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">المحادثات</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setActiveTab('friends');
                  }}
                  className={`relative py-2 px-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'friends'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-amber-950 hover:bg-amber-200/50'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">الأصدقاء</span>
                  {pendingRequests.length > 0 && (
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 absolute -top-1 -right-1 ring-2 ring-white animate-pulse" />
                  )}
                </button>
              </div>
            )}

            {/* TAB: FRIENDS & ADD FRIEND */}
            {activeTab === 'friends' && !selectedDmPeer ? (
              <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-4 mobile-scroll">
                {/* My STARK ID Card with 1-Tap Copy */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-200/80 to-amber-100 border border-amber-300 shadow-xs flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider">
                      معرّفك الخاص في اللعبة
                    </span>
                    <h3 className="text-base font-black text-slate-900 mt-0.5 font-mono">
                      STARK ID: #{myStarkId || '......'}
                    </h3>
                    <p className="text-[10px] text-amber-900/70 font-semibold">
                      شاركه مع أصدقائك ليتمكنوا من إضافتك ومراسلتك
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMyId}
                    className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition shadow-xs shrink-0"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-900" />
                        <span>تم النسخ!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>نسخ ID</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Add Friend by 6-digit STARK ID Input */}
                <div className="p-3.5 rounded-2xl bg-white border border-amber-300 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-black text-slate-900">إضافة صديق جديد عبر STARK ID</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={friendSearchId}
                        onChange={(e) => handleSearchFriend(e.target.value)}
                        placeholder="أدخل معرّف الصديق (6 أرقام)..."
                        className="w-full bg-[#fff8e7] border border-amber-300 focus:border-amber-500 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-mono outline-none shadow-inner"
                      />
                      {friendSearchLoading && (
                        <Loader2 className="w-4 h-4 text-amber-600 animate-spin absolute left-3 top-3" />
                      )}
                    </div>
                  </div>

                  {friendSearchError && (
                    <div className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{friendSearchError}</span>
                    </div>
                  )}

                  {friendActionSuccess && (
                    <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-300 p-2 rounded-xl flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>{friendActionSuccess}</span>
                    </div>
                  )}

                  {/* Found Player Card Preview */}
                  {foundPlayer && (
                    <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center font-black text-emerald-800 text-sm">
                          {foundPlayer.displayName.slice(0, 1)}
                        </div>
                        <div>
                          <h5 className="text-xs font-black text-slate-900">{foundPlayer.displayName}</h5>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold">
                            <span>المستوى {foundPlayer.level}</span>
                            <span>•</span>
                            <span className="font-mono">#{foundPlayer.starkId}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartDmWithPlayer(foundPlayer)}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs cursor-pointer transition shadow-xs flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>دردشة</span>
                        </button>
                        <button
                          type="button"
                          disabled={friendActionBusy}
                          onClick={handleSendFriendReq}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer transition shadow-xs flex items-center gap-1 disabled:opacity-50"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>إضافة</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Pending Friend Requests */}
                {pendingRequests.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-white border border-amber-300 shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-amber-600" />
                        <h4 className="text-xs font-black text-slate-900">طلبات الصداقة الواردة</h4>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                        {pendingRequests.length}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {pendingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2"
                        >
                          <div>
                            <h5 className="text-xs font-black text-slate-900">{req.senderName}</h5>
                            <span className="text-[10px] text-slate-500 font-mono">#{req.senderStarkId}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={respondingReqId === req.id}
                              onClick={async () => {
                                if (!onRespondFriendRequest) return;
                                setRespondingReqId(req.id);
                                soundManager.playClick(soundEnabled);
                                try {
                                  await onRespondFriendRequest(req.id, 'accepted');
                                  soundManager.playExchange(soundEnabled);
                                } finally {
                                  setRespondingReqId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer transition shadow-xs"
                            >
                              قبول ✓
                            </button>
                            <button
                              type="button"
                              disabled={respondingReqId === req.id}
                              onClick={async () => {
                                if (!onRespondFriendRequest) return;
                                setRespondingReqId(req.id);
                                soundManager.playClick(soundEnabled);
                                try {
                                  await onRespondFriendRequest(req.id, 'rejected');
                                } finally {
                                  setRespondingReqId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-black cursor-pointer transition"
                            >
                              رفض
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* My Friends List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-black text-amber-950">قائمة أصدقائي ({savedFriends.length})</span>
                  </div>

                  {savedFriends.length === 0 ? (
                    <div className="p-8 text-center bg-white/70 border border-amber-300/60 rounded-2xl text-slate-500 text-xs font-semibold">
                      ليس لديك أصدقاء بعد. اكتب معرّف صديقك أعلاه وأضفه الآن! ✨
                    </div>
                  ) : (
                    savedFriends.map((friend) => (
                      <div
                        key={friend.uid}
                        className="p-3 rounded-2xl bg-white border border-amber-300 hover:border-amber-400 flex items-center justify-between gap-3 shadow-xs transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center font-black text-emerald-800 text-sm">
                            {friend.displayName.slice(0, 1)}
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black text-slate-900">{friend.displayName}</h4>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold">
                              <span>المستوى {friend.level}</span>
                              <span>•</span>
                              <span className="font-mono">#{friend.starkId}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStartDmWithPlayer(friend)}
                          className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs flex items-center gap-1 cursor-pointer transition shadow-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>محادثة</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === 'dms' && !selectedDmPeer ? (
              /* TAB: DMs Conversation List */
              <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2 mobile-scroll">
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-xs font-black text-amber-950">اختر محادثة لبدء الدردشة:</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('friends')}
                    className="text-xs font-black text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>إضافة صديق</span>
                  </button>
                </div>

                {savedFriends.length === 0 ? (
                  <div className="p-10 text-center bg-white/70 border border-amber-300/60 rounded-2xl text-slate-500 text-xs font-semibold space-y-3">
                    <p>لا توجد محادثات خاصة بعد. أضف صديقك عبر STARK ID لمراسلته فوراً!</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('friends')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer shadow-xs"
                    >
                      إضافة صديق بالـ ID
                    </button>
                  </div>
                ) : (
                  savedFriends.map((friend) => (
                    <button
                      key={friend.uid}
                      type="button"
                      onClick={() => handleStartDmWithPlayer(friend)}
                      className="w-full p-3 rounded-2xl bg-white border border-amber-300 hover:border-sky-400 hover:bg-sky-50/40 flex items-center justify-between shadow-xs cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative w-11 h-11 rounded-2xl bg-sky-100 border border-sky-300 flex items-center justify-center font-black text-sky-800 text-sm">
                          {friend.displayName.slice(0, 1)}
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-300" />
                        </div>
                        <div className="text-right">
                          <h4 className="text-xs font-black text-slate-900">{friend.displayName}</h4>
                          <span className="text-[10px] text-slate-500 font-mono">STARK ID: #{friend.starkId}</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-amber-700" />
                    </button>
                  ))
                )}
              </div>
            ) : (
              /* TAB: CHAT FEED (Global or Selected 1-on-1 DM) */
              <div className="flex-1 flex flex-col min-h-0 bg-[#fffdf5]">
                {statusNotice && (
                  <div className="bg-amber-500 text-slate-950 px-3 py-1 text-xs font-black text-center shrink-0">
                    {statusNotice}
                  </div>
                )}

                <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-3 mobile-scroll">
                  {(selectedDmPeer ? dmMessages : globalMessages).length === 0 ? (
                    <div className="text-center py-20 text-slate-500 text-xs font-semibold">
                      لا توجد رسائل بعد. كن أول من يكتب هنا! 💬
                    </div>
                  ) : (
                    (selectedDmPeer ? dmMessages : globalMessages).map((msg) => {
                      const isMe = currentUser ? msg.senderUid === currentUser.uid : false;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1 mb-0.5 px-1.5">
                            <span className="text-[10px] font-black text-amber-950">{msg.senderName}</span>
                            <span className="text-[9px] text-slate-400">
                              {new Date(msg.createdAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs font-semibold leading-relaxed shadow-xs ${
                              isMe
                                ? 'bg-gradient-to-r from-sky-600 to-sky-500 text-white rounded-bl-sm shadow-sky-500/10'
                                : 'bg-white text-slate-900 border border-amber-300 rounded-br-sm shadow-amber-900/5'
                            }`}
                          >
                            {msg.isRemoved ? (
                              <span className="italic opacity-70">تم حذف الرسالة</span>
                            ) : msg.kind === 'pet_share' && msg.petCard ? (
                              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-slate-900 space-y-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-8 h-8 rounded-lg bg-amber-200 flex items-center justify-center">
                                    <Sparkles className="w-4 h-4 text-amber-700" />
                                  </span>
                                  <div>
                                    <h5 className="text-xs font-black">{msg.petCard.nameAr}</h5>
                                    <span className="text-[10px] text-amber-800 font-bold">
                                      مضاعف ×{msg.petCard.tapMultiplier}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              msg.content
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Emoji Picker Popup */}
                {showEmojiPicker && (
                  <div className="p-2 bg-amber-100 border-t border-amber-300 grid grid-cols-6 gap-1.5 shrink-0 animate-in fade-in duration-150">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setInputText((prev) => prev + em);
                          setShowEmojiPicker(false);
                        }}
                        className="py-1.5 rounded-xl bg-white hover:bg-amber-200 text-base cursor-pointer transition shadow-2xs"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {/* Bottom Composer */}
                <div className="p-2.5 sm:p-3 bg-[#fef08a]/60 border-t border-amber-300 flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    className="p-2 sm:p-2.5 rounded-2xl bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 cursor-pointer transition shadow-2xs shrink-0"
                  >
                    <Smile className="w-5 h-5" />
                  </button>
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={selectedDmPeer ? `اكتب رسالة إلى ${selectedDmPeer.displayName}...` : 'اكتب في الشات العام...'}
                    className="flex-1 bg-white border border-amber-300 focus:border-amber-500 rounded-2xl px-3.5 py-2 sm:py-2.5 text-xs text-slate-900 outline-none shadow-inner"
                  />
                  <button
                    type="button"
                    disabled={isSendingMsg || !inputText.trim()}
                    onClick={handleSend}
                    className="p-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black shadow-md cursor-pointer transition flex items-center justify-center shrink-0 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Minimal Footer */}
        <div className="py-2 px-4 bg-[#fef08a] border-t border-amber-300 text-center text-[10px] font-black text-amber-900/60 uppercase tracking-widest shrink-0">
          STARK
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

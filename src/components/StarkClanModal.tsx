import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Crown,
  Loader2,
  Lock,
  LogIn,
  MessageCircle,
  Send,
  Smile,
  Sparkles,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Pet3DIcon } from './Pet3DIcon';
import { soundManager } from '../utils/audio';
import { isAdminUser } from '../utils/cloudSave';
import {
  ClanChatMessage,
  ClanMember,
  ClanPetShareData,
  PET_RARITY_THEME,
  STARK_CLAN_MAX_MEMBERS,
  STARK_CLAN_NAME,
  StarkClanConfig,
  ensureStarkClanMembership,
  isMemberCurrentlyOnline,
  kickStarkClanMember,
  sendStarkClanMessage,
  setStarkClanOnlineStatus,
  silentModerationFilter,
  subscribeMyStarkClanKicked,
  subscribeStarkClanConfig,
  subscribeStarkClanMembers,
  subscribeStarkClanMessages,
  toggleMuteStarkClanMember,
  updateStarkClanControls,
} from '../services/starkClanService';

interface StarkClanModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: FirebaseUser | null;
  authReady: boolean;
  currentPlayerName?: string;
  soundEnabled?: boolean;
  onOpenAccount: () => void;
}

type ClanModalTab = 'chat' | 'members';
type MembershipStatus = 'idle' | 'joining' | 'joined' | 'kicked' | 'full' | 'error';

const QUICK_EMOJIS = [
  '🌾',
  '🪙',
  '👑',
  '🔥',
  '🎉',
  '😍',
  '😂',
  '👏',
  '⭐',
  '💎',
  '🐉',
  '❤️',
];

function formatChatTime(ts: number): string {
  try {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '--:--';
  }
}

const ClanCrestEmblem: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="starkCrestGold" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="48%" stopColor="#EAB308" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="starkCrestWood" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#9A5B25" />
        <stop offset="100%" stopColor="#5C2F0E" />
      </linearGradient>
      <linearGradient id="starkCrestGreen" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#6EE162" />
        <stop offset="100%" stopColor="#15803D" />
      </linearGradient>
    </defs>
    <path
      d="M12 14 C12 10 52 10 52 14 L50 38 C49 48 39 55 32 58 C25 55 15 48 14 38 Z"
      fill="url(#starkCrestGold)"
      stroke="#78350F"
      strokeWidth="2.5"
    />
    <path
      d="M16 17 C16 14 48 14 48 17 L46.5 36.5 C45.5 44.5 37.5 50.5 32 53 C26.5 50.5 18.5 44.5 17.5 36.5 Z"
      fill="url(#starkCrestWood)"
    />
    <path
      d="M21 22 L43 22 L41.5 36 C40.5 41.5 36 45.5 32 47.5 C28 45.5 23.5 41.5 22.5 36 Z"
      fill="url(#starkCrestGreen)"
      opacity="0.95"
    />
    <path
      d="M32 24 L34.6 29.8 L41 30.5 L36.2 34.8 L37.6 41 L32 37.8 L26.4 41 L27.8 34.8 L23 30.5 L29.4 29.8 Z"
      fill="#FEF08A"
      stroke="#92400E"
      strokeWidth="1.2"
    />
  </svg>
);

export const StarkClanModal: React.FC<StarkClanModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  authReady,
  currentPlayerName,
  soundEnabled = true,
  onOpenAccount,
}) => {
  const [clanConfig, setClanConfig] = useState<StarkClanConfig>({
    clanName: STARK_CLAN_NAME,
    maxMembers: STARK_CLAN_MAX_MEMBERS,
    memberCount: 0,
    leaderUid: '',
    controls: {
      autoFilterEnabled: true,
      chatLocked: false,
    },
  });
  const [members, setMembers] = useState<ClanMember[]>([]);
  const [messages, setMessages] = useState<ClanChatMessage[]>([]);
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus>('idle');
  const [isKickedLive, setIsKickedLive] = useState(false);

  const [activeTab, setActiveTab] = useState<ClanModalTab>('chat');
  const [draftText, setDraftText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [selectedPetCard, setSelectedPetCard] = useState<{
    pet: ClanPetShareData;
    senderName: string;
  } | null>(null);
  const [kickCandidate, setKickCandidate] = useState<ClanMember | null>(null);

  // Leader-only preview helpers (never shown to normal members)
  const [previewAsMember, setPreviewAsMember] = useState(false);
  const [previewSelfMuted, setPreviewSelfMuted] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isLeaderAccount = isAdminUser(currentUser);
  const currentUid = currentUser?.uid ?? null;

  // Join & maintain presence when opened by a signed-in real player
  useEffect(() => {
    if (!isOpen || !authReady || !currentUser) {
      if (!currentUser) {
        setMembershipStatus('idle');
        setMembers([]);
        setMessages([]);
        setIsKickedLive(false);
      }
      return;
    }

    let cancelled = false;
    setMembershipStatus('joining');
    setEmojiPickerOpen(false);

    void ensureStarkClanMembership(currentUser, currentPlayerName)
      .then((res) => {
        if (cancelled) return;
        if (res === 'kicked') {
          setMembershipStatus('kicked');
        } else if (res === 'full') {
          setMembershipStatus('full');
        } else {
          setMembershipStatus('joined');
        }
      })
      .catch(() => {
        if (!cancelled) setMembershipStatus('error');
      });

    return () => {
      cancelled = true;
      void setStarkClanOnlineStatus(currentUser.uid, false);
    };
  }, [isOpen, authReady, currentUser, currentPlayerName]);

  // Listen to kick status while signed in & open
  useEffect(() => {
    if (!isOpen || !authReady || !currentUid || isLeaderAccount) {
      setIsKickedLive(false);
      return;
    }
    return subscribeMyStarkClanKicked(currentUid, (kicked) => {
      setIsKickedLive(kicked);
      if (kicked) {
        setMembershipStatus('kicked');
      }
    });
  }, [isOpen, authReady, currentUid, isLeaderAccount]);

  // Real-time Firestore subscriptions for Clan config, members, and messages
  useEffect(() => {
    if (!isOpen || !authReady || !currentUid) return;
    if (membershipStatus !== 'joined' && !isLeaderAccount) return;

    const unsubConfig = subscribeStarkClanConfig((cfg) => {
      setClanConfig(cfg);
    });
    const unsubMembers = subscribeStarkClanMembers((list) => {
      setMembers(list);
    });
    const unsubMessages = subscribeStarkClanMessages((list) => {
      setMessages(list);
    });

    return () => {
      unsubConfig();
      unsubMembers();
      unsubMessages();
    };
  }, [isOpen, authReady, currentUid, membershipStatus, isLeaderAccount]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'chat') return;
    const t = window.setTimeout(() => {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [isOpen, activeTab, messages.length]);

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      if (a.role !== b.role) return a.role === 'LEADER' ? -1 : 1;
      const aOnline = isMemberCurrentlyOnline(a, currentUid);
      const bOnline = isMemberCurrentlyOnline(b, currentUid);
      if (aOnline !== bOnline) return aOnline ? -1 : 1;
      return a.joinedAt - b.joinedAt;
    });
  }, [members, currentUid]);

  if (!isOpen) return null;

  const isLeaderView = isLeaderAccount && !previewAsMember;
  const selfMember = currentUid ? members.find((m) => m.uid === currentUid) : undefined;
  const isRealSelfMuted = Boolean(selfMember?.muted);
  const effectiveMuted = isRealSelfMuted || (isLeaderAccount && previewAsMember && previewSelfMuted);
  const isChatLockedForViewer = clanConfig.controls.chatLocked && !isLeaderView;
  const isComposerLocked = isChatLockedForViewer || effectiveMuted || !currentUser || isKickedLive;

  const composerLockMessage = clanConfig.controls.chatLocked
    ? 'الدردشة مقفلة من قبل القائد'
    : effectiveMuted
      ? 'تم كتمك من الدردشة'
      : '';

  const liveMemberCount = members.length > 0 ? members.length : clanConfig.memberCount;

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUser || isSending || isComposerLocked) return;
    const trimmed = draftText.trim();
    if (!trimmed) return;

    setIsSending(true);
    setEmojiPickerOpen(false);
    try {
      const res = await sendStarkClanMessage({
        user: currentUser,
        rawText: trimmed,
        autoFilterEnabled: clanConfig.controls.autoFilterEnabled,
        displayNameOverride: currentPlayerName,
      });
      setDraftText('');
      if (res.wasFiltered) {
        soundManager.playTap(soundEnabled, false);
      } else {
        soundManager.playClick(soundEnabled);
      }
    } finally {
      setIsSending(false);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    setDraftText((prev) => `${prev}${emoji}`.slice(0, 320));
    setEmojiPickerOpen(false);
    soundManager.playClick(soundEnabled);
    inputRef.current?.focus();
  };

  const handleToggleAutoFilter = () => {
    if (!isLeaderView || !currentUser) return;
    soundManager.playClick(soundEnabled);
    void updateStarkClanControls(currentUser, {
      autoFilterEnabled: !clanConfig.controls.autoFilterEnabled,
    });
  };

  const handleToggleChatLocked = () => {
    if (!isLeaderView || !currentUser) return;
    soundManager.playClick(soundEnabled);
    void updateStarkClanControls(currentUser, {
      chatLocked: !clanConfig.controls.chatLocked,
    });
  };

  const handleToggleMuteMember = (member: ClanMember) => {
    if (!isLeaderView || !currentUser) return;
    soundManager.playClick(soundEnabled);
    void toggleMuteStarkClanMember(currentUser, member);
  };

  const handleConfirmKick = () => {
    if (!kickCandidate || !isLeaderView || !currentUser) return;
    soundManager.playClick(soundEnabled);
    const target = kickCandidate;
    setKickCandidate(null);
    void kickStarkClanMember(currentUser, target);
  };

  const content = (
    <div
      dir="rtl"
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="STARK CLAN"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundManager.playClick(soundEnabled);
          onClose();
        }
      }}
    >
      {/* Cozy Hay Day Cream & Gold Metallic Frame */}
      <div
        className="relative w-full sm:max-w-[490px] h-[92dvh] sm:h-[85dvh] sm:max-h-[760px] flex flex-col rounded-t-[28px] sm:rounded-[28px] overflow-hidden border-[3px] border-[#d97706] shadow-[0_24px_60px_rgba(0,0,0,0.45),0_0_0_2px_rgba(234,179,8,0.65)]"
        style={{
          backgroundColor: '#fff8e7',
        }}
      >
        {/* Wooden Header Banner */}
        <header
          className="relative shrink-0 px-3.5 pt-3 pb-2.5 border-b-[3px] border-[#d97706] shadow-md"
          style={{
            background:
              'linear-gradient(180deg, #9c5b24 0%, #7d4416 56%, #5c2f0e 100%)',
            boxShadow: 'inset 0 2px 0 rgba(254, 240, 138, 0.28)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-[#451f06]/45"
          />

          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#fff8e7]/15 border-2 border-[#eab308] flex items-center justify-center shadow-inner shrink-0">
                <ClanCrestEmblem className="w-9 h-9" />
              </div>
              <div className="min-w-0">
                <h2
                  className="text-lg sm:text-xl font-black tracking-wide text-[#fff8e7] leading-tight truncate drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]"
                  dir="ltr"
                >
                  {clanConfig.clanName}
                </h2>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fff8e7] border border-[#eab308] text-[#78350F] text-[11px] font-black font-mono tabular-nums shadow-sm"
                    dir="ltr"
                  >
                    <Users className="w-3 h-3 text-[#d97706]" />
                    <span>
                      {liveMemberCount}/{clanConfig.maxMembers}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                onClose();
              }}
              aria-label="إغلاق"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#b45309]/80 hover:bg-[#d97706] active:scale-95 border-2 border-[#fde047]/80 text-[#fff8e7] flex items-center justify-center shadow-md transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="relative grid grid-cols-2 gap-2 mt-3">
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setActiveTab('chat');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-2xl border-2 text-xs sm:text-sm font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'chat'
                  ? 'bg-[#fff8e7] border-[#eab308] text-[#5c2f0e] shadow-[0_3px_0_#b45309]'
                  : 'bg-[#4a2409]/55 border-[#b45309]/70 text-[#fef3c7] hover:bg-[#5c2f0e]/80'
              }`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>الدردشة / CHAT</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                setActiveTab('members');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-2xl border-2 text-xs sm:text-sm font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'members'
                  ? 'bg-[#fff8e7] border-[#eab308] text-[#5c2f0e] shadow-[0_3px_0_#b45309]'
                  : 'bg-[#4a2409]/55 border-[#b45309]/70 text-[#fef3c7] hover:bg-[#5c2f0e]/80'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>الأعضاء / MEMBERS</span>
            </button>
          </div>
        </header>

        {/* Body Content */}
        {!currentUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#fff8e7] space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#fef4d7] border-2 border-[#eab308] flex items-center justify-center shadow-sm">
              <ClanCrestEmblem className="w-12 h-12" />
            </div>
            <div className="space-y-1.5 max-w-[300px]">
              <h3 className="text-base font-black text-[#451a03]">
                انضم إلى كلان STARK CLAN
              </h3>
              <p className="text-xs font-bold text-[#78350F]/85 leading-relaxed">
                سجّل دخولك بحسابك الحقيقي للانضمام إلى الأعضاء والدردشة ومشاركة بتاتك مباشرة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick(soundEnabled);
                onClose();
                onOpenAccount();
              }}
              className="min-h-[46px] px-6 py-2.5 rounded-2xl border-2 border-[#166534] text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer active:translate-y-[1px] transition"
              style={{
                background: 'linear-gradient(180deg, #6ee162 0%, #22a92f 55%, #15803d 100%)',
                boxShadow: '0 3px 0 #14532d',
              }}
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول / SIGN IN</span>
            </button>
          </div>
        ) : membershipStatus === 'joining' && members.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#fff8e7] space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#d97706]" />
            <p className="text-xs font-black text-[#78350F]">جاري الاتصال بكلان STARK CLAN...</p>
          </div>
        ) : (membershipStatus === 'kicked' || isKickedLive) && !isLeaderAccount ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#fff8e7] space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-700 flex items-center justify-center">
              <UserX className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black text-rose-900">تم طردك من الكلان</h3>
            <p className="text-xs font-bold text-slate-600 max-w-[290px]">
              قام قائد الكلان بإخراجك من STARK CLAN حالياً.
            </p>
          </div>
        ) : membershipStatus === 'full' ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#fff8e7] space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#fef4d7] border-2 border-[#eab308] text-[#b45309] flex items-center justify-center">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black text-[#451a03]">الكلان ممتلئ بالكامل</h3>
            <p className="text-xs font-bold text-[#78350F] max-w-[290px]">
              وصل عدد الأعضاء الحقيقيين إلى الحد الأقصى ({clanConfig.maxMembers}/{clanConfig.maxMembers}).
            </p>
          </div>
        ) : activeTab === 'chat' ? (
          <div className="flex-1 min-h-0 flex flex-col bg-[#fff8e7]">
            {/* Scrollable Message Feed */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 space-y-2.5 mobile-scroll">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#fef4d7] border-2 border-[#eab308] text-[#b45309] flex items-center justify-center">
                    <MessageCircle className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-black text-[#451a03]">
                    لا توجد رسائل بعد
                  </p>
                  <p className="text-xs font-bold text-[#78350F]/80">
                    كن أول من يرحب باللاعبين الحقيقيين في STARK CLAN!
                  </p>
                </div>
              ) : (
                messages.map((msg: ClanChatMessage) => {
                  const shouldHideByFilter =
                    msg.kind === 'text' &&
                    clanConfig.controls.autoFilterEnabled &&
                    silentModerationFilter(msg.text);

                  if (msg.kind === 'removed' || shouldHideByFilter) {
                    return (
                      <div key={msg.id} className="flex justify-center py-1">
                        <span className="px-3 py-1 rounded-full bg-slate-200/90 text-slate-600 text-[11px] font-bold">
                          تم حذف الرسالة
                        </span>
                      </div>
                    );
                  }

                  if (msg.kind === 'system') {
                    return (
                      <div key={msg.id} className="flex justify-center py-1">
                        <span className="px-3 py-1 rounded-full bg-[#fef0c7] border border-[#eab308]/50 text-[#78350F] text-[11px] font-extrabold">
                          {msg.text}
                        </span>
                      </div>
                    );
                  }

                  const isOwn = Boolean(currentUid && msg.uid === currentUid);

                  if (msg.kind === 'pet_share' && msg.petShare) {
                    const rarityMeta = PET_RARITY_THEME[msg.petShare.rarity];
                    return (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <div
                          className="w-9 h-9 rounded-full border-2 border-[#eab308] flex items-center justify-center text-white text-xs font-black shadow-sm shrink-0 mt-0.5"
                          style={{ backgroundColor: msg.senderAvatarBg }}
                        >
                          {msg.senderAvatarText}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            <span className="font-black text-[#451a03] truncate">
                              {msg.senderName}
                            </span>
                            {msg.senderRole === 'LEADER' && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-gradient-to-b from-[#fef08a] to-[#eab308] border border-[#b45309] text-[#451a03] text-[9.5px] font-black leading-none"
                                dir="ltr"
                              >
                                <Crown className="w-2.5 h-2.5 fill-[#b45309] text-[#78350F]" />
                                <span>LEADER</span>
                              </span>
                            )}
                            <span className="text-[#92400e]/70 font-mono text-[10px]">
                              {formatChatTime(msg.createdAt)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playClick(soundEnabled);
                              setSelectedPetCard({
                                pet: msg.petShare!,
                                senderName: msg.senderName,
                              });
                            }}
                            className="w-full text-right rounded-2xl p-2.5 border-2 transition cursor-pointer active:scale-[0.98] flex items-center gap-3 bg-white hover:brightness-[1.01]"
                            style={{
                              borderColor: rarityMeta.hex,
                              boxShadow: `0 6px 18px -4px ${rarityMeta.hex}66, inset 0 0 18px ${rarityMeta.softBg}`,
                            }}
                          >
                            <div
                              className="w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0"
                              style={{
                                backgroundColor: rarityMeta.softBg,
                                borderColor: `${rarityMeta.hex}88`,
                              }}
                            >
                              <Pet3DIcon
                                fluent3dUrl={msg.petShare.fluent3dUrl}
                                emoji={msg.petShare.emoji}
                                className="w-11 h-11"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="px-2 py-0.5 rounded-md text-[10px] font-black leading-none"
                                  style={{
                                    backgroundColor: rarityMeta.badgeBg,
                                    color: '#451a03',
                                    border: `1px solid ${rarityMeta.hex}`,
                                  }}
                                >
                                  {rarityMeta.labelAr} · {rarityMeta.labelEn}
                                </span>
                                <span className="text-[10.5px] font-bold text-[#78350F] truncate">
                                  {msg.text}
                                </span>
                              </div>

                              <p className="text-sm font-black text-slate-900 mt-1 truncate">
                                {msg.petShare.nameAr}{' '}
                                <span className="text-xs font-bold text-slate-500">
                                  ({msg.petShare.nameEn})
                                </span>
                              </p>

                              <div className="flex items-center gap-2 mt-1 text-[11px] font-black font-mono tabular-nums" dir="ltr">
                                <span style={{ color: '#b45309' }}>
                                  ×{msg.petShare.tapMultiplier} TAP
                                </span>
                                <span className="text-slate-400">·</span>
                                <span className="text-emerald-700">+{msg.petShare.cpsBonus}/ث</span>
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <div
                        className="w-9 h-9 rounded-full border-2 border-[#eab308] flex items-center justify-center text-white text-xs font-black shadow-sm shrink-0 mt-0.5"
                        style={{ backgroundColor: msg.senderAvatarBg }}
                      >
                        {msg.senderAvatarText}
                      </div>

                      <div
                        className={`min-w-0 flex-1 rounded-2xl px-3 py-2 border shadow-[0_2px_6px_rgba(120,53,15,0.08)] ${
                          isOwn
                            ? 'bg-[#fef6dc] border-[#eab308]/80'
                            : 'bg-white border-[#e5cfa0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="text-xs font-black text-[#451a03] truncate">
                              {msg.senderName}
                            </span>
                            {msg.senderRole === 'LEADER' && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-gradient-to-b from-[#fef08a] to-[#eab308] border border-[#b45309] text-[#451a03] text-[9.5px] font-black leading-none shrink-0"
                                dir="ltr"
                              >
                                <Crown className="w-2.5 h-2.5 fill-[#b45309] text-[#78350F]" />
                                <span>LEADER</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-[#92400e]/75 shrink-0 tabular-nums">
                            {formatChatTime(msg.createdAt)}
                          </span>
                        </div>
                        <p
                          dir="auto"
                          className="text-[13px] font-semibold text-slate-900 leading-relaxed break-words"
                        >
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Bottom Composer Bar */}
            <div className="relative shrink-0 px-3 py-2.5 bg-[#f7e9c6] border-t-2 border-[#eab308]/70">
              {isLeaderView && clanConfig.controls.chatLocked && (
                <div className="mb-2 px-3 py-1 rounded-xl bg-[#fef4d7] border border-[#d97706]/50 text-[11px] font-black text-[#78350F] flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#b45309]" />
                  <span>الدردشة مقفلة للأعضاء حالياً</span>
                </div>
              )}

              {emojiPickerOpen && !isComposerLocked && (
                <div className="mb-2 p-2 rounded-2xl bg-[#fff8e7] border-2 border-[#eab308] shadow-lg grid grid-cols-6 gap-1.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleInsertEmoji(em)}
                      className="min-h-[40px] rounded-xl bg-white hover:bg-[#fef3c7] border border-[#e5cfa0] text-lg flex items-center justify-center cursor-pointer active:scale-90 transition"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {isComposerLocked ? (
                <div className="min-h-[46px] rounded-2xl bg-[#efe2be] border-2 border-[#d97706]/50 px-3.5 py-2 flex items-center justify-center gap-2 text-[#78350F] text-xs sm:text-sm font-black">
                  {clanConfig.controls.chatLocked ? (
                    <Lock className="w-4 h-4 shrink-0 text-[#b45309]" />
                  ) : (
                    <VolumeX className="w-4 h-4 shrink-0 text-[#b45309]" />
                  )}
                  <span>{composerLockMessage}</span>
                </div>
              ) : (
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick(soundEnabled);
                      setEmojiPickerOpen((v) => !v);
                    }}
                    aria-label="الرموز التعبيرية"
                    className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 flex items-center justify-center transition cursor-pointer shrink-0 ${
                      emojiPickerOpen
                        ? 'bg-[#eab308] border-[#b45309] text-[#451a03]'
                        : 'bg-[#fff8e7] border-[#d97706]/60 text-[#78350F] hover:bg-white'
                    }`}
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  <input
                    ref={inputRef}
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="اكتب رسالتك هنا..."
                    dir="auto"
                    maxLength={320}
                    className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-white border-2 border-[#d97706]/60 focus:border-[#d97706] focus:outline-none px-3.5 py-2 text-sm font-bold text-slate-900 placeholder:text-[#92400e]/50"
                  />

                  <button
                    type="submit"
                    disabled={isSending || !draftText.trim()}
                    className="min-h-[44px] px-4 py-2 rounded-2xl border-2 border-[#166534] text-white text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer active:translate-y-[1px] disabled:opacity-50 disabled:cursor-not-allowed transition shrink-0 whitespace-nowrap"
                    style={{
                      background:
                        'linear-gradient(180deg, #6ee162 0%, #22a92f 55%, #15803d 100%)',
                      boxShadow:
                        '0 3px 0 #14532d, inset 0 1px 0 rgba(255,255,255,0.45)',
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>إرسال / SEND</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* MEMBERS TAB */
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 space-y-3 bg-[#fff8e7] mobile-scroll">
            {/* Leader-Only CHAT CONTROLS Card */}
            {isLeaderView && (
              <section
                aria-label="CHAT CONTROLS"
                className="rounded-2xl bg-[#fef4d7] border-2 border-[#eab308] p-3 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="text-xs font-black tracking-wide text-[#78350F] flex items-center gap-1.5"
                    dir="ltr"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#d97706] fill-[#fde047]" />
                    <span>CHAT CONTROLS</span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#92400e]">صلاحيات القائد</span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={clanConfig.controls.autoFilterEnabled}
                  onClick={handleToggleAutoFilter}
                  className="w-full min-h-[46px] rounded-xl bg-white border border-[#e5cfa0] px-3 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#fffdf6] transition"
                >
                  <span className="text-xs font-black text-slate-900 text-right">
                    Auto-Filter Bad Words / فلتر الكلمات التلقائي
                  </span>
                  <span
                    className={`w-12 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 border ${
                      clanConfig.controls.autoFilterEnabled
                        ? 'bg-[#22a92f] border-[#15803d] justify-start'
                        : 'bg-slate-300 border-slate-400 justify-end'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={clanConfig.controls.chatLocked}
                  onClick={handleToggleChatLocked}
                  className="w-full min-h-[46px] rounded-xl bg-white border border-[#e5cfa0] px-3 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#fffdf6] transition"
                >
                  <span className="text-xs font-black text-slate-900 text-right">
                    Lock Clan Chat / قفل الدردشة
                  </span>
                  <span
                    className={`w-12 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 border ${
                      clanConfig.controls.chatLocked
                        ? 'bg-rose-600 border-rose-800 justify-start'
                        : 'bg-slate-300 border-slate-400 justify-end'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </span>
                </button>
              </section>
            )}

            {/* Real Members Roster */}
            {sortedMembers.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <p className="text-sm font-black text-[#451a03]">لا يوجد أعضاء منضمون بعد</p>
                <p className="text-xs font-bold text-[#78350F]/80">
                  سيظهر هنا كل لاعب حقيقي يدخل إلى STARK CLAN.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedMembers.map((member) => {
                  const isLeaderRow = member.role === 'LEADER';
                  const isOnlineNow = isMemberCurrentlyOnline(member, currentUid);
                  const canModerateRow =
                    isLeaderView && !isLeaderRow && member.uid !== currentUid;

                  return (
                    <div
                      key={member.uid}
                      className="rounded-2xl bg-white border border-[#e5cfa0] px-3 py-2.5 flex items-center justify-between gap-2 shadow-[0_2px_6px_rgba(120,53,15,0.06)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="relative shrink-0">
                          <div
                            className="w-10 h-10 rounded-full border-2 border-[#eab308] flex items-center justify-center text-white text-xs font-black shadow-sm"
                            style={{ backgroundColor: member.avatarBg }}
                          >
                            {member.avatarText}
                          </div>
                          <span
                            title={isOnlineNow ? 'متصل' : 'غير متصل'}
                            className={`absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                              isOnlineNow ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-[13px] font-black text-slate-900 truncate">
                              {member.displayName}
                            </span>
                            {isLeaderRow ? (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-gradient-to-b from-[#fef08a] to-[#eab308] border border-[#b45309] text-[#451a03] text-[9.5px] font-black leading-none shrink-0"
                                dir="ltr"
                              >
                                <Crown className="w-2.5 h-2.5 fill-[#b45309] text-[#78350F]" />
                                <span>LEADER</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#fef6dc] border border-[#e5cfa0] text-[#78350F] text-[9.5px] font-black leading-none shrink-0"
                                dir="ltr"
                              >
                                MEMBER
                              </span>
                            )}
                            {member.muted && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 border border-amber-400 text-amber-900 text-[9.5px] font-black leading-none shrink-0">
                                <VolumeX className="w-2.5 h-2.5" />
                                <span>مكتوم</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {canModerateRow && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleMuteMember(member)}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition whitespace-nowrap ${
                              member.muted
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100'
                                : 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950'
                            }`}
                          >
                            {member.muted ? (
                              <>
                                <Volume2 className="w-3 h-3 shrink-0" />
                                <span>UNMUTE / فك الكتم</span>
                              </>
                            ) : (
                              <>
                                <VolumeX className="w-3 h-3 shrink-0" />
                                <span>MUTE / كتم</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playClick(soundEnabled);
                              setKickCandidate(member);
                            }}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 border border-rose-800 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition whitespace-nowrap"
                          >
                            <UserX className="w-3 h-3 shrink-0" />
                            <span>KICK / طرد</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Minimal Footer (strictly "STARK", plus discreet preview toggle ONLY for Leader) */}
        <footer className="relative shrink-0 px-3.5 py-1.5 bg-[#f7e9c6] border-t border-[#eab308]/50 flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-black tracking-[0.22em] text-[#78350F]/80"
            dir="ltr"
          >
            STARK
          </span>

          {isLeaderAccount && (
            <div className="flex items-center gap-1.5 opacity-60 hover:opacity-100 transition-opacity">
              {previewAsMember && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playClick(soundEnabled);
                    setPreviewSelfMuted((v) => !v);
                  }}
                  className="px-2 py-0.5 rounded-md bg-white/70 border border-[#d97706]/40 text-[10px] font-bold text-[#78350F] cursor-pointer"
                >
                  {previewSelfMuted ? 'فك كتم المعاينة' : 'معاينة كتم'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick(soundEnabled);
                  setPreviewAsMember((v) => !v);
                }}
                className="px-2 py-0.5 rounded-md bg-white/70 border border-[#d97706]/40 text-[10px] font-bold text-[#78350F] cursor-pointer"
                dir="ltr"
              >
                Preview: {previewAsMember ? 'MEMBER' : 'LEADER'}
              </button>
            </div>
          )}
        </footer>

        {/* Clickable Pet Share Card Detail Overlay */}
        {selectedPetCard && (
          <div
            className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedPetCard(null);
            }}
          >
            <div
              className="w-full max-w-[340px] rounded-3xl bg-[#fff8e7] border-[3px] p-5 text-center shadow-2xl space-y-3"
              style={{
                borderColor: PET_RARITY_THEME[selectedPetCard.pet.rarity].hex,
                boxShadow: `0 0 40px ${PET_RARITY_THEME[selectedPetCard.pet.rarity].hex}88`,
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-black"
                  style={{
                    backgroundColor: PET_RARITY_THEME[selectedPetCard.pet.rarity].badgeBg,
                    color: '#451a03',
                    border: `1px solid ${PET_RARITY_THEME[selectedPetCard.pet.rarity].hex}`,
                  }}
                >
                  {PET_RARITY_THEME[selectedPetCard.pet.rarity].labelAr} ·{' '}
                  {PET_RARITY_THEME[selectedPetCard.pet.rarity].labelEn}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPetCard(null)}
                  aria-label="إغلاق"
                  className="w-9 h-9 rounded-full bg-white border border-[#e5cfa0] text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                className="w-28 h-28 mx-auto rounded-3xl flex items-center justify-center border-2"
                style={{
                  backgroundColor: PET_RARITY_THEME[selectedPetCard.pet.rarity].softBg,
                  borderColor: PET_RARITY_THEME[selectedPetCard.pet.rarity].hex,
                }}
              >
                <Pet3DIcon
                  fluent3dUrl={selectedPetCard.pet.fluent3dUrl}
                  emoji={selectedPetCard.pet.emoji}
                  className="w-22 h-22"
                />
              </div>

              <div>
                <h4 className="text-lg font-black text-slate-900">
                  {selectedPetCard.pet.nameAr}
                </h4>
                <p className="text-xs font-bold text-slate-500">
                  {selectedPetCard.pet.nameEn} · بواسطة {selectedPetCard.senderName}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 font-mono text-xs font-black" dir="ltr">
                <span className="px-3 py-1.5 rounded-xl bg-white border border-[#eab308] text-[#92400e]">
                  ×{selectedPetCard.pet.tapMultiplier} TAP
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-white border border-emerald-400 text-emerald-800">
                  +{selectedPetCard.pet.cpsBonus}/ث
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPetCard(null)}
                className="w-full min-h-[44px] rounded-2xl text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: 'linear-gradient(180deg, #6ee162 0%, #22a92f 55%, #15803d 100%)',
                  boxShadow: '0 3px 0 #14532d',
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>رائع!</span>
              </button>
            </div>
          </div>
        )}

        {/* Custom Confirmation Dialog for KICK Member */}
        {kickCandidate && (
          <div
            className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="alertdialog"
            aria-modal="true"
            aria-label="تأكيد طرد العضو"
          >
            <div className="w-full max-w-[330px] rounded-3xl bg-[#fff8e7] border-[3px] border-[#d97706] p-5 text-center shadow-2xl space-y-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <div>
                <h4 className="text-base font-black text-slate-900">تأكيد طرد العضو</h4>
                <p className="text-xs font-bold text-slate-700 mt-1.5 leading-relaxed">
                  هل أنت متأكد من طرد <span className="text-rose-700 font-black">{kickCandidate.displayName}</span> من الكلان؟
                  سينخفض عدد الأعضاء إلى {Math.max(0, liveMemberCount - 1)}/{clanConfig.maxMembers}.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setKickCandidate(null)}
                  className="min-h-[44px] rounded-2xl bg-white hover:bg-slate-50 border-2 border-[#d97706]/50 text-slate-800 text-xs font-black cursor-pointer transition"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleConfirmKick}
                  className="min-h-[44px] rounded-2xl bg-rose-600 hover:bg-rose-500 border-2 border-rose-800 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <Check className="w-4 h-4" />
                  <span>نعم، طرد</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

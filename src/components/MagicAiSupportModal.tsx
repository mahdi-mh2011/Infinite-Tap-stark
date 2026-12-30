import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Send,
  Sparkles,
  User,
  Headphones,
  CheckCircle2,
  AlertCircle,
  LogIn,
  Cloud,
  Zap,
  Loader2,
  Wrench,
  Clock,
  ShieldCheck,
  FileText,
  Activity,
  MessageSquare,
  ArrowUpRight,
  BadgeCheck,
} from 'lucide-react';
import { PlayerStats } from '../types';
import { LevelInfo } from '../utils/level';
import { getAutoTapSubscriptionInfo } from '../utils/subscription';
import {
  SupportTicketRecord,
  createSupportTicket,
  sendSupportTicketFollowUp,
  subscribeMySupportTickets,
} from '../utils/cloudSave';
import { soundManager } from '../utils/audio';

interface MagicAiSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userUid?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  privateStarkId?: string | null;
  gameStarkId?: string | null;
  isSignedIn?: boolean;
  syncStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'unverified';
  lastSavedText?: string | null;
  autoTapRunning?: boolean;
  gameState: PlayerStats;
  levelInfo: LevelInfo;
  soundEnabled: boolean;
  isMaintenanceMode?: boolean;
  onOpenAccount?: () => void;
}

interface AiChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: number;
  isError?: boolean;
  needsAuthPrompt?: boolean;
}

interface SpecialistReplyEntry {
  text: string;
  timestamp: number;
}

type SupportTab = 'chat' | 'tickets' | 'diagnostics';

const INITIAL_AI_WELCOME: AiChatMessage = {
  id: 'welcome',
  sender: 'ai',
  text: 'أهلاً بك في مركز الدعم الرسمي لـ Infinite Tap. أنا Magic AI لمساعدتك في الفحص الفوري والتشخيص التقني، كما يمكنك التحويل في أي لحظة إلى موظف مختص من إدارة STARK.',
  timestamp: Date.now(),
};

const QUICK_PROMPTS = [
  'لماذا النقر اليدوي لا يعمل عندي؟',
  'ما حالة حفظ حسابي الآن؟',
  'كيف أجهّز أو أدمج البتات؟',
];

function wantsSupportAgent(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  const keywords = [
    'طلب موظف دعم',
    'طلب موظف مختص',
    'موظف دعم',
    'موظف مختص',
    'طلب موظف',
    'موظف',
    'مختص',
    'تذكرة',
    'تذكره',
    'تواصل مع الادارة',
    'تواصل مع الإدارة',
    'تحويل للادارة',
    'تحويل للإدارة',
    'الادارة',
    'الإدارة',
    'مشرف',
    'ادمن',
    'أدمن',
  ];
  return keywords.some((kw) => normalized.includes(kw));
}

function parsePlayerTicketTurns(rawMessage: string): { isMaintenance: boolean; turns: string[] } {
  const trimmed = (rawMessage || '').trim();
  if (!trimmed) return { isMaintenance: false, turns: [] };
  const isMaintenance = trimmed.startsWith('[صيانة الموقع]');
  const cleaned = isMaintenance ? trimmed.replace(/^\[صيانة الموقع\]\s*/, '') : trimmed;
  const turns = cleaned
    .split(/\n—\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  return { isMaintenance, turns };
}

function shortTicketRef(id: string): string {
  const clean = (id || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean.slice(0, 6) || 'STARK';
}

export const MagicAiSupportModal: React.FC<MagicAiSupportModalProps> = ({
  isOpen,
  onClose,
  userUid = null,
  userEmail = null,
  userName = 'لاعب STARK',
  privateStarkId = null,
  gameStarkId = null,
  isSignedIn = false,
  syncStatus = 'idle',
  lastSavedText = null,
  autoTapRunning = false,
  gameState,
  levelInfo,
  soundEnabled,
  isMaintenanceMode = false,
  onOpenAccount,
}) => {
  const [activeTab, setActiveTab] = useState<SupportTab>('chat');
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([INITIAL_AI_WELCOME]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isSendingTicket, setIsSendingTicket] = useState(false);
  const [myTickets, setMyTickets] = useState<SupportTicketRecord[]>([]);

  // Isolated Specialist Session state: once activated or open ticket exists,
  // Magic AI NEVER appears in chat, header, tabs, or bottom bar.
  const [specialistRequested, setSpecialistRequested] = useState(false);
  const [specialistError, setSpecialistError] = useState<string | null>(null);
  const [specialistAuthRequired, setSpecialistAuthRequired] = useState(false);
  const [optimisticUserMsgs, setOptimisticUserMsgs] = useState<string[]>([]);
  const [sessionAdminReplies, setSessionAdminReplies] = useState<
    Record<string, SpecialistReplyEntry[]>
  >({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const subInfo = useMemo(
    () => getAutoTapSubscriptionInfo(gameState.autoTapEnabled, gameState.autoTapExpiresAt),
    [gameState.autoTapEnabled, gameState.autoTapExpiresAt]
  );

  const pendingTicket = useMemo(
    () => myTickets.find((t) => t.status === 'pending') || null,
    [myTickets]
  );

  const activeOpenTicket = useMemo(
    () => myTickets.find((t) => t.status === 'pending' || t.status === 'replied') || null,
    [myTickets]
  );

  // Strict Specialist lock:
  // If user requested a specialist OR has an active open ticket (pending/replied),
  // stay 100% inside the Specialist room with ONLY "موظف مختص" visible.
  const isSpecialistMode = Boolean(activeOpenTicket || specialistRequested);

  const accountDiagnostics = useMemo(() => {
    const countsByPetId: Record<string, number> = {};
    for (const pet of gameState.pets) {
      if (!pet.isGolden && !gameState.equippedPetIds.includes(pet.instanceId)) {
        countsByPetId[pet.petId] = (countsByPetId[pet.petId] || 0) + 1;
      }
    }
    const fusionReadyCount = Object.values(countsByPetId).filter((c) => c >= 3).length;
    const completedUnclaimedQuests = gameState.quests.filter(
      (q) => !q.completed && q.currentCount >= q.targetCount
    ).length;

    const activeEggLabel =
      levelInfo.activeEggId === 'minecraft'
        ? 'صندوق ماين كرافت الأسطوري ($2,000)'
        : levelInfo.activeEggId === 'mythic'
          ? 'صندوق النوادر والأبطال ($500)'
          : levelInfo.activeEggId === 'rare'
            ? 'الصندوق النادر ($50)'
            : 'الصندوق العادي ($10)';

    return {
      isSignedIn,
      syncStatus,
      lastSavedText: lastSavedText || '',
      level: levelInfo.level,
      leagueName: levelInfo.league.name,
      progressPercent: levelInfo.progressPercent,
      points: Math.floor(gameState.points),
      cash: Math.round(gameState.cash * 100) / 100,
      petsCount: gameState.pets.length,
      equippedCount: gameState.equippedPetIds.length,
      unlockedSlots: levelInfo.unlockedPetSlots,
      fusionReadyCount,
      activeEggLabel,
      autoTapStatus: subInfo.status,
      autoTapRemaining:
        subInfo.status === 'active_timed'
          ? subInfo.formattedShort
          : subInfo.status === 'active_unlimited'
            ? 'مفتوح'
            : '',
      autoTapRunning: Boolean(subInfo.isActive && autoTapRunning),
      completedUnclaimedQuests,
      banned: Boolean(gameState.banned),
      banReason: gameState.banReason || '',
    };
  }, [gameState, levelInfo, subInfo, isSignedIn, syncStatus, lastSavedText, autoTapRunning]);

  useEffect(() => {
    if (!isOpen || !userUid) {
      if (!userUid) setMyTickets([]);
      return;
    }
    const unsubscribe = subscribeMySupportTickets(userUid, (tickets) => {
      setMyTickets(tickets);
    });
    return unsubscribe;
  }, [isOpen, userUid]);

  // Accumulate distinct live admin replies for the active ticket so follow-up admin replies remain visible in thread
  useEffect(() => {
    if (!activeOpenTicket) return;
    const reply = (activeOpenTicket.adminReply || '').trim();
    if (!reply) return;

    setSessionAdminReplies((prev) => {
      const existing = prev[activeOpenTicket.id] || [];
      if (existing.some((entry) => entry.text === reply)) {
        return prev;
      }
      return {
        ...prev,
        [activeOpenTicket.id]: [
          ...existing,
          {
            text: reply,
            timestamp: activeOpenTicket.updatedAtMs || Date.now(),
          },
        ],
      };
    });
  }, [activeOpenTicket?.id, activeOpenTicket?.adminReply, activeOpenTicket?.updatedAtMs]);

  // Clear optimistic pending echo once synced ticket message includes it
  useEffect(() => {
    if (!activeOpenTicket || optimisticUserMsgs.length === 0) return;
    const syncedText = activeOpenTicket.message || '';
    setOptimisticUserMsgs((prev) => prev.filter((m) => !syncedText.includes(m)));
  }, [activeOpenTicket?.message, optimisticUserMsgs.length]);

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [
    isOpen,
    activeTab,
    aiMessages,
    isThinking,
    isSpecialistMode,
    activeOpenTicket?.message,
    activeOpenTicket?.adminReply,
    optimisticUserMsgs,
  ]);

  if (!isOpen) return null;

  const appendAiMessage = (msg: Omit<AiChatMessage, 'id' | 'timestamp'>) => {
    setAiMessages((prev) => [
      ...prev,
      {
        ...msg,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
      },
    ]);
  };

  const handleRequestSpecialist = async (userRequestText?: string) => {
    if (isSendingTicket || isThinking) return;
    soundManager.playClick(soundEnabled);
    setActiveTab('chat');
    setSpecialistError(null);

    if (!userUid) {
      setSpecialistRequested(true);
      setSpecialistAuthRequired(true);
      return;
    }

    setSpecialistAuthRequired(false);
    setSpecialistRequested(true);

    const trimmed = (userRequestText || '').trim() || 'طلب التواصل مع موظف مختص';
    const prevProblemMsg = [...aiMessages]
      .reverse()
      .find((m) => m.sender === 'user' && !wantsSupportAgent(m.text));

    const combinedRequest =
      trimmed.length <= 36 && prevProblemMsg
        ? `${trimmed} — التفاصيل: ${prevProblemMsg.text}`
        : trimmed;

    setIsSendingTicket(true);
    try {
      if (activeOpenTicket) {
        await sendSupportTicketFollowUp(
          activeOpenTicket.id,
          activeOpenTicket.message,
          combinedRequest,
          activeOpenTicket.status === 'replied' ? 'replied' : 'pending'
        );
      } else {
        await createSupportTicket(
          userUid,
          userEmail,
          userName || 'لاعب STARK',
          (isMaintenanceMode ? `[صيانة الموقع] ${combinedRequest}` : combinedRequest).slice(0, 500),
          { privateStarkId, starkId: gameStarkId }
        );
      }
      soundManager.playExchange(soundEnabled);
    } catch {
      setSpecialistError('تعذر إرسال الطلب حالياً. تأكد من اتصالك بالإنترنت وحاول مجدداً.');
    } finally {
      setIsSendingTicket(false);
    }
  };

  const submitQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || isThinking || isSendingTicket) return;

    soundManager.playClick(soundEnabled);
    setActiveTab('chat');
    setInputText('');

    // STRICT SPECIALIST MODE: Never route to Magic AI, always write to Firestore ticket
    if (isSpecialistMode) {
      setSpecialistError(null);
      if (!userUid) {
        setSpecialistAuthRequired(true);
        return;
      }

      setOptimisticUserMsgs((prev) => [...prev, clean]);
      setIsSendingTicket(true);
      try {
        if (activeOpenTicket) {
          await sendSupportTicketFollowUp(
            activeOpenTicket.id,
            activeOpenTicket.message,
            clean,
            activeOpenTicket.status === 'replied' ? 'replied' : 'pending'
          );
        } else {
          await createSupportTicket(
            userUid,
            userEmail,
            userName || 'لاعب STARK',
            (isMaintenanceMode ? `[صيانة الموقع] ${clean}` : clean).slice(0, 500),
            { privateStarkId, starkId: gameStarkId }
          );
        }
      } catch {
        setOptimisticUserMsgs((prev) => prev.filter((item) => item !== clean));
        setSpecialistError('تعذر إرسال رسالتك إلى موظف مختص. حاول مرة أخرى.');
      } finally {
        setIsSendingTicket(false);
      }
      return;
    }

    // AI Pre-Screen Mode: Check if user wants a Specialist first
    if (wantsSupportAgent(clean)) {
      await handleRequestSpecialist(clean);
      return;
    }

    appendAiMessage({ sender: 'user', text: clean });
    setIsThinking(true);
    const streamMsgId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let streamMessageCreated = false;

    try {
      const historyPayload = aiMessages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ sender: m.sender, text: m.text }));

      const res = await fetch('/api/support-ai?stream=1', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          message: isMaintenanceMode ? `[الموقع مغلق للصيانة] ${clean}` : clean,
          history: historyPayload,
          playerName: userName || 'لاعب STARK',
          playerLevel: levelInfo.level,
          accountDiagnostics,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
        if (res.ok && data.reply) {
          appendAiMessage({ sender: 'ai', text: data.reply });
          return;
        }
        appendAiMessage({
          sender: 'ai',
          isError: true,
          text:
            data.error ||
            'تعذر الرد حالياً. يمكنك الضغط على زر «طلب موظف مختص» للتواصل مع الإدارة مباشرة.',
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const evt = JSON.parse(jsonStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };

            if (evt.error) {
              if (!streamMessageCreated) {
                appendAiMessage({ sender: 'ai', isError: true, text: evt.error });
                streamMessageCreated = true;
              }
              return;
            }

            if (evt.delta) {
              if (!streamMessageCreated) {
                streamMessageCreated = true;
                setIsThinking(false);
                setAiMessages((prev) => [
                  ...prev,
                  {
                    id: streamMsgId,
                    sender: 'ai',
                    text: evt.delta!,
                    timestamp: Date.now(),
                  },
                ]);
              } else {
                setAiMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamMsgId ? { ...m, text: m.text + evt.delta } : m
                  )
                );
              }
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }

      if (!streamMessageCreated) {
        appendAiMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر استلام الرد الآن. يمكنك الضغط على زر «طلب موظف مختص».',
        });
      }
    } catch {
      if (!streamMessageCreated) {
        appendAiMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر الاتصال بخدمة Magic AI حالياً. اضغط «طلب موظف مختص» للتواصل مع الإدارة.',
        });
      }
    } finally {
      setIsThinking(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(inputText);
  };

  const formatTime = (ts?: number) => {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const parsedTicket = activeOpenTicket
    ? parsePlayerTicketTurns(activeOpenTicket.message)
    : { isMaintenance: false, turns: [] };

  const activeTicketReplies = activeOpenTicket
    ? sessionAdminReplies[activeOpenTicket.id] ||
      (activeOpenTicket.adminReply
        ? [
            {
              text: activeOpenTicket.adminReply,
              timestamp: activeOpenTicket.updatedAtMs || Date.now(),
            },
          ]
        : [])
    : [];

  const isPendingApproval = Boolean(
    isSpecialistMode && (!activeOpenTicket || activeOpenTicket.status === 'pending')
  );
  const isApprovedLive = Boolean(isSpecialistMode && activeOpenTicket?.status === 'replied');

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-70 bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-[#F8FAFC] w-full sm:max-w-[460px] h-[94dvh] sm:h-[86dvh] sm:rounded-3xl rounded-t-3xl shadow-[0_24px_80px_rgba(15,23,42,0.45)] border border-slate-200/90 flex flex-col overflow-hidden">
        {/* Enterprise Support Header */}
        <div className="bg-[#0F172A] text-white px-4 py-3.5 shrink-0 border-b border-slate-800">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-inner shrink-0 border ${
                  isSpecialistMode
                    ? isApprovedLive
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                    : 'bg-slate-800 border-slate-700 text-amber-300'
                }`}
              >
                {isSpecialistMode ? (
                  <Headphones className="w-5 h-5" />
                ) : (
                  <Sparkles className="w-5 h-5" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-[15.5px] font-black tracking-tight text-white truncate flex items-center gap-1">
                    <span>{isSpecialistMode ? 'موظف مختص' : 'Magic AI'}</span>
                    {isSpecialistMode && (
                      <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </h3>

                  {isSpecialistMode ? (
                    <span
                      className={`text-[9.5px] font-black px-2 py-0.5 rounded-md border ${
                        isApprovedLive
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-200 border-amber-500/30'
                      }`}
                    >
                      {isApprovedLive ? 'متصل الآن' : 'انتظار الموافقة'}
                    </span>
                  ) : (
                    <span className="text-[9.5px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 border border-slate-700">
                      تشخيص فوري 24/7
                    </span>
                  )}

                  {isSpecialistMode && activeOpenTicket && (
                    <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      #{shortTicketRef(activeOpenTicket.id)}
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-slate-300/90 truncate mt-0.5">
                  {isSpecialistMode
                    ? isSendingTicket && !activeOpenTicket
                      ? 'جاري تسجيل الطلب وتحويلك إلى موظف مختص...'
                      : isApprovedLive
                        ? 'محادثة مباشرة وموثقة مع موظف مختص'
                        : 'جاري الانتظار لحين موافقة الإدارة...'
                    : isThinking
                      ? 'جاري التفكير...'
                      : 'مركز دعم Infinite Tap الرسمي'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق مركز الدعم"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 border border-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Maintenance Notice Banner when site is closed */}
        {isMaintenanceMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2 text-[11px] font-bold text-amber-950 shrink-0">
            <Wrench className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              {isSpecialistMode
                ? 'وضع الصيانة مفعّل — تذكرتك قيد المتابعة المباشرة من موظف مختص.'
                : 'الموقع في وضع الصيانة حالياً — مركز الدعم متاح للتشخيص أو التحويل لموظف مختص.'}
            </span>
          </div>
        )}

        {/* Enterprise 3-Tab Navigation Bar */}
        <div className="bg-white border-b border-slate-200 px-3 py-2 shrink-0">
          <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'chat'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isSpecialistMode ? (
                <Headphones className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <MessageSquare className="w-3.5 h-3.5" />
              )}
              <span className="truncate">{isSpecialistMode ? 'موظف مختص' : 'المحادثة'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tickets')}
              className={`py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'tickets'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>التذاكر</span>
              {myTickets.length > 0 && (
                <span
                  className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                    pendingTicket
                      ? 'bg-amber-500 text-white'
                      : activeOpenTicket
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-500 text-white'
                  }`}
                >
                  {myTickets.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('diagnostics')}
              className={`py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'diagnostics'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>فحص الحساب</span>
            </button>
          </div>
        </div>

        {/* TAB 1: CHAT (Strictly Split between Specialist Room and Magic AI Pre-screen) */}
        {activeTab === 'chat' && (
          <>
            {isSpecialistMode ? (
              /* ==================== ISOLATED SPECIALIST ROOM (ONLY موظف مختص) ==================== */
              <div className="flex-1 min-h-0 flex flex-col">
                {/* 3-Step Ticket SLA Progress Bar */}
                <div className="bg-white border-b border-slate-200 px-3.5 py-2.5 shrink-0 space-y-2">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                    <div className="flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>استلام التذكرة</span>
                    </div>
                    <div
                      className={`h-[2px] flex-1 mx-1.5 rounded-full ${
                        isApprovedLive ? 'bg-emerald-500' : 'bg-amber-300'
                      }`}
                    />
                    <div
                      className={`flex items-center gap-1 ${
                        isApprovedLive ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isApprovedLive ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>{isApprovedLive ? 'موافقة الإدارة' : 'جاري الانتظار'}</span>
                    </div>
                    <div
                      className={`h-[2px] flex-1 mx-1.5 rounded-full ${
                        isApprovedLive ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                    <div
                      className={`flex items-center gap-1 ${
                        isApprovedLive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>موظف مختص</span>
                    </div>
                  </div>

                  {isPendingApproval && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-amber-950">
                      <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
                      <span>
                        جاري الانتظار لحين موافقة الإدارة على طلبك — سيظهر رد موظف مختص هنا مباشرة فور الموافقة.
                      </span>
                    </div>
                  )}
                </div>

                {/* Specialist Conversation Timeline */}
                <div className="flex-1 min-h-0 mobile-scroll px-3.5 py-3 space-y-3">
                  {/* Auth Gate Notice if unauthenticated */}
                  {specialistAuthRequired && !userUid ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[12.5px] font-black text-slate-900">
                            تسجيل الدخول مطلوب للتحدث مع موظف مختص
                          </p>
                          <p className="text-[11.5px] font-medium text-slate-600 leading-relaxed">
                            لربط التذكرة بحسابك ومتابعة رد موظف مختص، يرجى تسجيل الدخول بحسابك أولاً.
                          </p>
                        </div>
                      </div>
                      {onOpenAccount && (
                        <button
                          type="button"
                          onClick={onOpenAccount}
                          className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <LogIn className="w-4 h-4" />
                          <span>تسجيل الدخول الآن</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Verified Specialist Desk Welcome */}
                      <div className="flex items-end gap-2">
                        <div className="w-7 h-7 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
                          <Headphones className="w-3.5 h-3.5" />
                        </div>
                        <div className="max-w-[85%] space-y-1">
                          <span className="text-[10px] font-bold text-slate-500 block px-1">
                            موظف مختص
                          </span>
                          <div className="bg-white border border-slate-200 rounded-2xl rounded-br-sm px-3.5 py-2.5 text-[12.5px] font-medium text-slate-800 leading-relaxed shadow-xs">
                            <p>
                              أهلاً بك في الدعم المباشر لـ STARK. تم تسجيل طلبك بنجاح وتمرير تفاصيل حسابك بأمان للإدارة.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Maintenance Tag inside ticket if initiated while closed */}
                      {parsedTicket.isMaintenance && (
                        <div className="flex justify-center">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/80 text-slate-700 text-[10.5px] font-bold">
                            <Wrench className="w-3 h-3" />
                            <span>تم فتح التذكرة أثناء وضع الصيانة</span>
                          </span>
                        </div>
                      )}

                      {/* Synced Player Messages from Firestore Ticket */}
                      {parsedTicket.turns.map((turn, idx) => (
                        <div key={`turn_${idx}`} className="flex items-end gap-2 flex-row-reverse">
                          <div className="w-7 h-7 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                            <User className="w-3.5 h-3.5" />
                          </div>
                          <div className="max-w-[82%] space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 block px-1 text-left">
                              أنت
                            </span>
                            <div className="bg-slate-900 text-white rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed shadow-xs">
                              <p className="text-right whitespace-pre-wrap">{turn}</p>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Optimistic Unsynced Player Follow-ups */}
                      {optimisticUserMsgs.map((msgText, idx) => (
                        <div key={`opt_${idx}`} className="flex items-end gap-2 flex-row-reverse opacity-75">
                          <div className="w-7 h-7 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                            <User className="w-3.5 h-3.5" />
                          </div>
                          <div className="max-w-[82%] space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 block px-1 text-left">
                              أنت • جاري الإرسال...
                            </span>
                            <div className="bg-slate-800 text-white rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed">
                              <p className="text-right whitespace-pre-wrap">{msgText}</p>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Live Admin Approval + Replies labeled ONLY "موظف مختص" */}
                      {activeTicketReplies.map((replyItem, idx) => (
                        <div key={`rep_${idx}`} className="flex items-end gap-2">
                          <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                            <Headphones className="w-3.5 h-3.5" />
                          </div>
                          <div className="max-w-[85%] space-y-1">
                            <div className="flex items-center gap-1.5 px-1">
                              <span className="text-[10.5px] font-black text-emerald-700">
                                موظف مختص
                              </span>
                              <span className="text-[9.5px] font-semibold text-slate-400">
                                {formatTime(replyItem.timestamp)}
                              </span>
                            </div>
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-2xl rounded-br-sm px-3.5 py-2.5 text-[12.5px] font-bold leading-relaxed shadow-xs">
                              <p className="text-right whitespace-pre-wrap">{replyItem.text}</p>
                            </div>
                          </div>
                        </div>
                      ))}

                      {specialistError && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-center gap-2 text-[11.5px] font-bold text-rose-800">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>{specialistError}</span>
                        </div>
                      )}
                    </>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            ) : (
              /* ==================== MAGIC AI PRE-SCREEN ROOM ==================== */
              <div className="flex-1 min-h-0 mobile-scroll px-3.5 py-3 space-y-3">
                {aiMessages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                          isUser
                            ? 'bg-slate-900 text-white'
                            : msg.isError
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-800 text-amber-300'
                        }`}
                      >
                        {isUser ? (
                          <User className="w-3.5 h-3.5" />
                        ) : msg.isError ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                      </div>

                      <div className={`max-w-[82%] space-y-1 ${isUser ? 'items-end' : 'items-start'}`}>
                        <span
                          className={`text-[10px] font-bold block px-1 ${
                            isUser ? 'text-left text-slate-400' : 'text-right text-slate-500'
                          }`}
                        >
                          {isUser ? 'أنت' : 'Magic AI'}
                        </span>

                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed shadow-xs space-y-2 ${
                            isUser
                              ? 'bg-slate-900 text-white rounded-bl-sm'
                              : msg.isError
                                ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-br-sm'
                                : 'bg-white border border-slate-200 text-slate-900 rounded-br-sm'
                          }`}
                        >
                          <p className="text-right whitespace-pre-wrap">{msg.text}</p>
                          {msg.needsAuthPrompt && onOpenAccount && (
                            <button
                              type="button"
                              onClick={onOpenAccount}
                              className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              <span>تسجيل الدخول الآن</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Quick Prompts */}
                {aiMessages.length === 1 && !isThinking && (
                  <div className="pt-1 space-y-1.5">
                    <span className="text-[10.5px] font-bold text-slate-400 block px-1">
                      أسئلة سريعة للفحص الفوري:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(gameState.banned
                        ? [
                            'تم حظر حسابي، لماذا وكيف أطلب فك الحظر؟',
                            'طلب موظف مختص لمراجعة الحظر',
                          ]
                        : QUICK_PROMPTS
                      ).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void submitQuestion(q)}
                          className="text-right text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 transition cursor-pointer shadow-xs"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Thinking Indicator */}
                {isThinking && (
                  <div className="flex items-end gap-2">
                    <div className="w-7 h-7 rounded-xl bg-slate-800 text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
                      <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-slate-500 block px-1">
                        Magic AI
                      </span>
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-br-sm px-3.5 py-2.5 shadow-xs flex items-center gap-2 text-[12px] font-bold text-slate-600">
                        <span>جاري التفكير</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.3s]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.15s]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </>
        )}

        {/* TAB 2: ENTERPRISE SUPPORT TICKETS LOG */}
        {activeTab === 'tickets' && (
          <div className="flex-1 min-h-0 mobile-scroll px-3.5 py-3 space-y-2.5">
            {myTickets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 mt-4 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Headphones className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-900">لا توجد تذاكر دعم حالياً</p>
                  <p className="text-xs font-medium text-slate-500 leading-relaxed">
                    يمكنك فتح تذكرة مباشرة مع موظف مختص في أي وقت من خلال الزر بالأسفل.
                  </p>
                </div>
              </div>
            ) : (
              myTickets.map((t) => {
                const isPending = t.status === 'pending';
                const isReplied = t.status === 'replied';
                const isOpenTicket = isPending || isReplied;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3.5 border shadow-xs space-y-2.5 bg-white ${
                      isReplied
                        ? 'border-emerald-300'
                        : isPending
                          ? 'border-amber-300'
                          : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black ${
                            isReplied
                              ? 'bg-emerald-600 text-white'
                              : isPending
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-600 text-white'
                          }`}
                        >
                          {isReplied ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>تمت الموافقة والرد</span>
                            </>
                          ) : isPending ? (
                            <>
                              <Clock className="w-3 h-3 animate-pulse" />
                              <span>جاري الانتظار...</span>
                            </>
                          ) : (
                            <span>مغلق</span>
                          )}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-400">
                          #{shortTicketRef(t.id)}
                        </span>
                      </div>

                      <span className="text-[10px] font-semibold text-slate-400">
                        {formatTime(t.updatedAtMs || t.createdAtMs)}
                      </span>
                    </div>

                    <div className="text-[12px] font-semibold text-slate-800 leading-relaxed bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block mb-0.5">
                        سجل الطلب:
                      </span>
                      <p className="whitespace-pre-wrap">{t.message}</p>
                    </div>

                    {isPending && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-amber-900">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
                        <span>جاري الانتظار لحين موافقة الإدارة على طلبك...</span>
                      </div>
                    )}

                    {t.adminReply && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10.5px] font-black text-emerald-800">
                          <Headphones className="w-3.5 h-3.5" />
                          <span>رد موظف مختص</span>
                        </div>
                        <p className="text-[12px] font-bold text-slate-900 whitespace-pre-wrap leading-relaxed">
                          {t.adminReply}
                        </p>
                      </div>
                    )}

                    {isOpenTicket && (
                      <button
                        type="button"
                        onClick={() => {
                          setSpecialistRequested(true);
                          setActiveTab('chat');
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <span>متابعة المحادثة مع موظف مختص</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: ACCOUNT DIAGNOSTICS */}
        {activeTab === 'diagnostics' && (
          <div className="flex-1 min-h-0 mobile-scroll px-3.5 py-3 space-y-3">
            {/* Live Account Telemetry Snapshot */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5 shadow-xs">
              <span className="text-[12px] font-black text-slate-900 block">
                حالة الحساب والأنظمة المباشرة
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold flex items-center gap-1">
                    <Cloud className="w-3.5 h-3.5" />
                    المزامنة
                  </span>
                  <span
                    className={`font-black ${
                      !isSignedIn
                        ? 'text-amber-600'
                        : syncStatus === 'error'
                          ? 'text-rose-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {!isSignedIn ? 'حفظ محلي' : syncStatus === 'error' ? 'خطأ' : 'متصل محفوظ'}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    النقر التلقائي
                  </span>
                  <span className={`font-black ${subInfo.isActive ? 'text-emerald-600' : 'text-slate-600'}`}>
                    {subInfo.isActive ? (autoTapRunning ? 'نشط' : 'مفعل') : 'غير مفعل'}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">المستوى</span>
                  <span className="font-mono font-black text-slate-900">Lv.{levelInfo.level}</span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">حالة الحظر</span>
                  <span className={`font-black ${gameState.banned ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {gameState.banned ? 'محظور' : 'سليم'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Dock: Strictly Isolated Per Mode */}
        <div className="bg-white border-t border-slate-200 p-3 space-y-2 shrink-0">
          {isSpecialistMode ? (
            <>
              {/* Pure Specialist Status Bar — ZERO Magic AI mention */}
              <div
                className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-between gap-2 border ${
                  isApprovedLive
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : 'bg-amber-50 text-amber-950 border-amber-200'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {isApprovedLive ? (
                    <Headphones className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse shrink-0" />
                  )}
                  <span className="truncate">
                    {isApprovedLive
                      ? 'أنت تتحدث الآن مع موظف مختص'
                      : 'بانتظار موافقة الإدارة • محادثة موظف مختص'}
                  </span>
                </div>
                {activeOpenTicket && (
                  <span className="text-[10px] font-mono font-bold opacity-80 shrink-0">
                    #{shortTicketRef(activeOpenTicket.id)}
                  </span>
                )}
              </div>

              {activeTab !== 'chat' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="w-full py-2.5 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-black flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Headphones className="w-4 h-4 text-emerald-400" />
                  <span>العودة إلى محادثة موظف مختص</span>
                </button>
              ) : (
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    disabled={isSendingTicket || (!userUid && specialistAuthRequired)}
                    placeholder="اكتب رسالتك إلى موظف مختص..."
                    className="flex-1 bg-slate-100 focus:bg-white border border-slate-200 focus:border-slate-900 rounded-2xl px-3.5 py-2.5 text-[12.5px] font-medium text-slate-900 outline-none text-right transition disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isSendingTicket || !inputText.trim() || (!userUid && specialistAuthRequired)}
                    aria-label="إرسال إلى موظف مختص"
                    className="w-10 h-10 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shadow-xs active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-40"
                  >
                    {isSendingTicket ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSendingTicket || isThinking}
                onClick={() => void handleRequestSpecialist()}
                className="w-full py-2.5 px-3 rounded-xl text-[12px] font-black flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              >
                {isSendingTicket ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحويل إلى موظف مختص...</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>طلب موظف مختص (التحدث مع الإدارة)</span>
                  </>
                )}
              </button>

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isThinking || isSendingTicket}
                  placeholder="اكتب سؤالك إلى Magic AI..."
                  className="flex-1 bg-slate-100 focus:bg-white border border-slate-200 focus:border-slate-900 rounded-2xl px-3.5 py-2.5 text-[12.5px] font-medium text-slate-900 outline-none text-right transition disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isThinking || isSendingTicket || !inputText.trim()}
                  aria-label="إرسال رسالة"
                  className="w-10 h-10 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shadow-xs active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

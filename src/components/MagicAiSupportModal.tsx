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
  ChevronRight,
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

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai' | 'admin';
  text: string;
  timestamp: number;
  isError?: boolean;
  needsAuthPrompt?: boolean;
}

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  sender: 'ai',
  text: 'أهلاً بك، أنا Magic AI — مساعد الدعم الفني في Infinite Tap. اشرح لي أي مشكلة في حسابك وسأساعدك فوراً، أو اضغط زر «طلب موظف دعم» للتواصل مع الإدارة مباشرة.',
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

export const MagicAiSupportModal: React.FC<MagicAiSupportModalProps> = ({
  isOpen,
  onClose,
  userUid = null,
  userEmail = null,
  userName = 'لاعب STARK',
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
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isSendingTicket, setIsSendingTicket] = useState(false);
  const [myTickets, setMyTickets] = useState<SupportTicketRecord[]>([]);
  const [showTicketsPanel, setShowTicketsPanel] = useState(false);
  const [forceMagicAiMode, setForceMagicAiMode] = useState(false);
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

  // Whenever an open ticket exists (pending or replied) and user hasn't explicitly returned to Magic AI,
  // route every message straight to the human support agent and NEVER let Magic AI interrupt.
  const isHumanChatActive = Boolean(activeOpenTicket && !forceMagicAiMode);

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

  useEffect(() => {
    if (isOpen && !showTicketsPanel) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isThinking, pendingTicket, showTicketsPanel]);

  if (!isOpen) return null;

  const appendMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev,
      {
        ...msg,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
      },
    ]);
  };

  const handleRequestAgent = async (userRequestText?: string) => {
    if (isSendingTicket || isThinking) return;
    soundManager.playClick(soundEnabled);

    if (!userUid) {
      appendMessage({
        sender: 'ai',
        needsAuthPrompt: true,
        text: 'للتواصل مع موظف الدعم وإرسال طلبك للإدارة، يرجى تسجيل الدخول بحسابك أولاً.',
      });
      return;
    }

    if (pendingTicket && !userRequestText) {
      setShowTicketsPanel(true);
      return;
    }

    const trimmed = (userRequestText || '').trim() || 'طلب موظف دعم';
    const prevProblemMsg = [...messages]
      .reverse()
      .find((m) => m.sender === 'user' && !wantsSupportAgent(m.text));

    const combinedRequest =
      trimmed.length <= 32 && prevProblemMsg
        ? `${trimmed} — المشكلة: ${prevProblemMsg.text}`
        : trimmed;

    setIsSendingTicket(true);
    setForceMagicAiMode(false);
    try {
      if (activeOpenTicket) {
        await sendSupportTicketFollowUp(
          activeOpenTicket.id,
          activeOpenTicket.message,
          combinedRequest
        );
      } else {
        await createSupportTicket(
          userUid,
          userEmail,
          userName || 'لاعب STARK',
          (isMaintenanceMode ? `[صيانة الموقع] ${combinedRequest}` : combinedRequest).slice(0, 500)
        );
      }
      appendMessage({
        sender: 'admin',
        text: 'تم تحويلك إلى موظف الدعم وإيقاف Magic AI مؤقتاً. جاري الانتظار لحين موافقة الإدارة والرد عليك مباشرة هنا.',
      });
      soundManager.playExchange(soundEnabled);
    } catch {
      appendMessage({
        sender: 'ai',
        isError: true,
        text: 'تعذر إرسال الطلب حالياً. تأكد من تسجيل الدخول واتصالك بالإنترنت ثم حاول مرة أخرى.',
      });
    } finally {
      setIsSendingTicket(false);
    }
  };

  const submitQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || isThinking || isSendingTicket) return;

    soundManager.playClick(soundEnabled);
    setShowTicketsPanel(false);
    appendMessage({ sender: 'user', text: clean });
    setInputText('');

    // If user is already talking to / waiting for a human support agent, send directly to Firestore
    // and NEVER call Magic AI!
    if (isHumanChatActive && activeOpenTicket) {
      setIsSendingTicket(true);
      try {
        await sendSupportTicketFollowUp(activeOpenTicket.id, activeOpenTicket.message, clean);
      } catch {
        appendMessage({
          sender: 'admin',
          isError: true,
          text: 'تعذر إرسال رسالتك لموظف الدعم حالياً. تأكد من الاتصال بالإنترنت وحاول مجدداً.',
        });
      } finally {
        setIsSendingTicket(false);
      }
      return;
    }

    if (wantsSupportAgent(clean)) {
      await handleRequestAgent(clean);
      return;
    }

    setIsThinking(true);
    const streamMsgId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let streamMessageCreated = false;

    try {
      const historyPayload = messages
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
          appendMessage({ sender: 'ai', text: data.reply });
          return;
        }
        appendMessage({
          sender: 'ai',
          isError: true,
          text:
            data.error ||
            'تعذر الرد حالياً. يمكنك الضغط على زر «طلب موظف دعم» للتواصل مع الإدارة مباشرة.',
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
                appendMessage({ sender: 'ai', isError: true, text: evt.error });
                streamMessageCreated = true;
              }
              return;
            }

            if (evt.delta) {
              if (!streamMessageCreated) {
                streamMessageCreated = true;
                setIsThinking(false);
                setMessages((prev) => [
                  ...prev,
                  {
                    id: streamMsgId,
                    sender: 'ai',
                    text: evt.delta!,
                    timestamp: Date.now(),
                  },
                ]);
              } else {
                setMessages((prev) =>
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
        appendMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر استلام الرد الآن. يمكنك الضغط على زر «طلب موظف دعم».',
        });
      }
    } catch {
      if (!streamMessageCreated) {
        appendMessage({
          sender: 'ai',
          isError: true,
          text: 'تعذر الاتصال بخدمة Magic AI حالياً. اضغط «طلب موظف دعم» للتواصل مع الإدارة.',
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

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-70 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-[#F4F5F7] w-full sm:max-w-[420px] h-[92dvh] sm:h-[84dvh] sm:rounded-3xl rounded-t-3xl shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden">
        {/* Clean Modern Header */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-sm shrink-0">
              {isHumanChatActive ? (
                <Headphones className="w-5 h-5 text-emerald-400" />
              ) : (
                <Sparkles className="w-5 h-5 text-amber-300" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-[15px] font-black text-slate-900 tracking-tight truncate">
                  {isHumanChatActive ? 'موظف الدعم' : 'Magic AI'}
                </h3>
                <span
                  className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full border ${
                    isHumanChatActive
                      ? pendingTicket
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {isHumanChatActive ? (pendingTicket ? 'انتظار الموافقة' : 'مباشر') : 'الدعم الذكي'}
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {isHumanChatActive
                  ? pendingTicket
                    ? 'جاري الانتظار لحين موافقة الإدارة...'
                    : 'متصل بموظف الدعم • Magic AI متوقف'
                  : isThinking
                    ? 'جاري التفكير...'
                    : 'مساعد STARK الذكي • متاح 24/7'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الدعم"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Maintenance Notice Banner when site is closed */}
        {isMaintenanceMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2 text-[11px] font-bold text-amber-900 shrink-0">
            <Wrench className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>الموقع في وضع الصيانة حالياً — يمكنك التواصل مع Magic AI أو موظف الدعم بشكل طبيعي.</span>
          </div>
        )}

        {/* Top Switcher Bar: Chat vs My Tickets + Request Agent CTA */}
        <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-2 shrink-0">
          <div className="flex-1 bg-slate-200/70 p-1 rounded-xl flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowTicketsPanel(false)}
              className={`flex-1 py-1.5 rounded-lg text-[11.5px] font-bold transition cursor-pointer ${
                !showTicketsPanel
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isHumanChatActive ? 'المحادثة مع الموظف' : 'محادثة Magic AI'}
            </button>
            <button
              type="button"
              onClick={() => setShowTicketsPanel(true)}
              className={`flex-1 py-1.5 rounded-lg text-[11.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                showTicketsPanel
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>طلبات الدعم</span>
              {myTickets.length > 0 && (
                <span
                  className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                    pendingTicket
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {myTickets.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Account Compact Strip (hidden during maintenance if user hasn't loaded progress) */}
        {!isMaintenanceMode && (
          <div className="px-3 pb-2 grid grid-cols-3 gap-1.5 shrink-0">
            <div className="bg-white rounded-xl border border-slate-200 px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                <Cloud className="w-3 h-3" />
                الحفظ
              </span>
              <span
                className={`text-[10px] font-black ${
                  !isSignedIn
                    ? 'text-amber-600'
                    : syncStatus === 'error'
                      ? 'text-rose-600'
                      : 'text-emerald-600'
                }`}
              >
                {!isSignedIn ? 'محلي' : syncStatus === 'error' ? 'خطأ' : 'محفوظ'}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                تلقائي
              </span>
              <span
                className={`text-[10px] font-black ${
                  subInfo.isActive ? 'text-emerald-600' : 'text-slate-600'
                }`}
              >
                {subInfo.isActive ? (autoTapRunning ? 'يعمل' : 'موقوف') : 'لا'}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-500">المستوى</span>
              <span className="text-[10px] font-black text-slate-900 font-mono">
                Lv.{levelInfo.level}
              </span>
            </div>
          </div>
        )}

        {/* Prominent Live Waiting Banner whenever a Human Agent request is pending approval */}
        {pendingTicket && (
          <button
            type="button"
            onClick={() => setShowTicketsPanel(true)}
            className="mx-3 mb-2 rounded-2xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-right shadow-sm cursor-pointer hover:bg-amber-100/70 transition shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="min-w-0">
                <div className="text-[12px] font-black text-amber-950 truncate">
                  جاري الانتظار لحين موافقة الإدارة...
                </div>
                <div className="text-[10.5px] font-semibold text-amber-800 truncate">
                  تم إرسال طلب موظف الدعم • سيظهر الرد هنا تلقائياً
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-700 shrink-0 rotate-180" />
          </button>
        )}

        {/* Main Content: Either Live Chat or Tickets Panel */}
        {showTicketsPanel ? (
          <div className="flex-1 min-h-0 mobile-scroll px-3 pb-3 space-y-2.5">
            {myTickets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 mt-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Headphones className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-900">لا توجد طلبات دعم بعد</p>
                  <p className="text-xs font-medium text-slate-500 leading-relaxed">
                    اضغط على زر «طلب موظف دعم» بالأسفل لإرسال طلب مباشر إلى إدارة STARK.
                  </p>
                </div>
              </div>
            ) : (
              myTickets.map((t) => {
                const isPending = t.status === 'pending';
                const isReplied = t.status === 'replied';
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3.5 border shadow-sm space-y-2.5 ${
                      isReplied
                        ? 'bg-white border-emerald-300'
                        : isPending
                          ? 'bg-amber-50 border-amber-300'
                          : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                          isReplied
                            ? 'bg-emerald-600 text-white'
                            : isPending
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-500 text-white'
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
                      <span className="text-[10px] font-semibold text-slate-400">
                        {formatTime(t.updatedAtMs || t.createdAtMs)}
                      </span>
                    </div>

                    <div className="text-[12px] font-semibold text-slate-800 leading-relaxed">
                      <span className="text-[10px] font-bold text-slate-400 block mb-0.5">
                        طلبك:
                      </span>
                      <p className="whitespace-pre-wrap">{t.message}</p>
                    </div>

                    {isPending && (
                      <div className="rounded-xl bg-white/80 border border-amber-200 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-amber-900">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
                        <span>جاري الانتظار لحين موافقة الإدارة على طلبك...</span>
                      </div>
                    )}

                    {t.adminReply && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10.5px] font-black text-emerald-800">
                          <Headphones className="w-3.5 h-3.5" />
                          <span>رد موظف الدعم (STARK)</span>
                        </div>
                        <p className="text-[12px] font-bold text-slate-900 whitespace-pre-wrap leading-relaxed">
                          {t.adminReply}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 mobile-scroll px-3 pb-2 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const isAdmin = msg.sender === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : msg.isError
                          ? 'bg-rose-600 text-white'
                          : isAdmin
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {isUser ? (
                      <User className="w-3.5 h-3.5" />
                    ) : msg.isError ? (
                      <AlertCircle className="w-3.5 h-3.5" />
                    ) : isAdmin ? (
                      <Headphones className="w-3.5 h-3.5" />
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
                      {isUser ? 'أنت' : isAdmin ? 'موظف الدعم' : 'Magic AI'}
                    </span>

                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed shadow-sm space-y-2 ${
                        isUser
                          ? 'bg-slate-900 text-white rounded-bl-sm'
                          : msg.isError
                            ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-br-sm'
                            : isAdmin
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-br-sm'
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

            {/* Live Admin Replied Card right inside chat */}
            {myTickets.some((t) => t.status === 'replied' && t.adminReply) && (
              <div className="pt-1">
                {myTickets
                  .filter((t) => t.status === 'replied' && t.adminReply)
                  .slice(0, 1)
                  .map((latest) => (
                    <div
                      key={latest.id}
                      className="rounded-2xl bg-emerald-50 border border-emerald-300 p-3 space-y-1.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تمت الموافقة — رد موظف الدعم</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowTicketsPanel(true)}
                          className="text-[10px] font-bold text-emerald-700 underline cursor-pointer"
                        >
                          كل الطلبات
                        </button>
                      </div>
                      <p className="text-[12px] font-bold text-slate-900 whitespace-pre-wrap leading-relaxed">
                        {latest.adminReply}
                      </p>
                    </div>
                  ))}
              </div>
            )}

            {/* Quick Starters (Magic AI mode only) */}
            {messages.length === 1 && !isThinking && !isHumanChatActive && (
              <div className="pt-1 space-y-1.5">
                <span className="text-[10.5px] font-bold text-slate-400 block px-1">
                  اقتراحات سريعة:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(gameState.banned
                    ? [
                        'تم حظر حسابي، لماذا وكيف أطلب فك الحظر؟',
                        'طلب موظف دعم لمراجعة الحظر',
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
                <div className="w-7 h-7 rounded-xl bg-slate-800 text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 block px-1">
                    Magic AI
                  </span>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-br-sm px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-[12px] font-bold text-slate-600">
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

        {/* Bottom Dock: Toggle between Human Agent / Magic AI + Message Composer */}
        <div className="bg-white border-t border-slate-200 p-3 space-y-2 shrink-0">
          {isHumanChatActive ? (
            <div className="flex items-center gap-2">
              <div
                className={`flex-1 py-2 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border truncate ${
                  pendingTicket
                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {pendingTicket ? (
                  <Clock className="w-3.5 h-3.5 animate-pulse text-amber-600 shrink-0" />
                ) : (
                  <Headphones className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="truncate">
                  {pendingTicket ? 'Magic AI متوقف • بانتظار الإدارة' : 'تتحدث مع موظف الدعم الآن'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setForceMagicAiMode(true)}
                className="py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold cursor-pointer transition shrink-0"
              >
                العودة إلى Magic AI
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSendingTicket || isThinking}
              onClick={() => {
                if (activeOpenTicket) {
                  setForceMagicAiMode(false);
                } else {
                  void handleRequestAgent();
                }
              }}
              className="w-full py-2 px-3 rounded-xl text-[11.5px] font-black flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200"
            >
              {isSendingTicket ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري إرسال طلبك للإدارة...</span>
                </>
              ) : activeOpenTicket ? (
                <>
                  <Headphones className="w-3.5 h-3.5" />
                  <span>متابعة المحادثة مع موظف الدعم</span>
                </>
              ) : (
                <>
                  <Headphones className="w-3.5 h-3.5" />
                  <span>طلب موظف دعم (تحدث مع الإدارة)</span>
                </>
              )}
            </button>
          )}

          <form onSubmit={handleSendMessage} className="flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isThinking || isSendingTicket}
              placeholder={
                isHumanChatActive
                  ? 'اكتب رسالتك إلى موظف الدعم...'
                  : 'اكتب سؤالك إلى Magic AI...'
              }
              className="flex-1 bg-slate-100 focus:bg-white border border-slate-200 focus:border-slate-900 rounded-2xl px-3.5 py-2.5 text-[12.5px] font-medium text-slate-900 outline-none text-right transition disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isThinking || isSendingTicket || !inputText.trim()}
              aria-label="إرسال رسالة"
              className="w-10 h-10 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shadow-sm active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

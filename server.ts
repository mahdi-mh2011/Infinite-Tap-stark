import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const STARK_SUPPORT_SYSTEM_INSTRUCTION = `
أنت مساعد الدعم الفني المتخصص في تشخيص حسابات لعبة Infinite Tap (من شركة STARK) وحل مشاكل اللاعبين.

القواعد الصارمة:
1. التحدث باللغة العربية فقط وبإيجاز شديد ووضوح (2 إلى 4 جمل مركزة ومباشرة فقط، بدون مقدمات طويلة أو إنجليزية، ما عدا STARK و Infinite Tap عند الضرورة).
2. مهمتك هي الدعم الفني فقط: شخّص حالة حساب اللاعب الحالية من البيانات المرفقة واشرح سبب مشكلته والحل العملي فوراً.
3. إذا احتاجت المشكلة تدخلاً إدارياً خاصاً (فك حظر، مشكلة دفع، فقدان رصيد، شكوى خاصة)، اعرض التشخيص أولاً ثم وجّهه لكتابة **"طلب موظف مختص"** لإرسال الطلب لإدارة STARK.
4. لا تدخل في دردشة عامة؛ إذا سأل عن الشركة أجب باختصار (شركة STARK هي المطوّر والمالك الرسمي) ثم اسأله عن مشكلته في الحساب.

دليل التشخيص السريع:
- توقف النقر اليدوي: إذا أظهرت البيانات أن "التكبيس التلقائي شغّال الآن (يقفل النقر اليدوي مؤقتاً)"، فالحل هو إيقاف مفتاح التلقائي أسفل شريط المستوى بالشاشة الرئيسية.
- الحفظ والحساب: إذا كان الحساب في "وضع ضيف محلي فقط"، فالتقدم محلي وينصح بتسجيل الدخول. لنسيان كلمة المرور: "هل نسيت كلمة المرور؟" بنافذة الحساب. وللتأمين: "حفظ يدوي" أو "تحديث" أو كود النسخة الاحتياطية بالإعدادات.
- البتات (Pets): الحد الأقصى 4 خانات وتُفتح عند Lv.1 و Lv.2 و Lv.4 و Lv.7.
- البيض: العادية Lv.1 ($10)، النادرة Lv.3 ($50)، الأبطال Lv.6 ($500)، وبيضة ماين كرافت الأسطورية Lv.10 ($2,000 وتضم سلايم 48.0، الفلجر 58.9، وستيف 80.0 بنسبة نادرة جداً 0.15% أقل من 1%).
- مختبر الدمج: دمج أي 3 Pets غير مجهزة يمنحك Pet جديداً (ما عدا ستيف ماين كرافت — يُفتح من بيضة $2,000 فقط).
- تحويل النقاط: كل 100 نقطة = $1 كاش.
- اشتراكات المتجر (د.ع): أسبوع 500، شهر 1,500، 3 أشهر 3,000، وPets المتجر (قوة 50 بـ 2,000 د.ع، قوة 65 بـ 3,500 د.ع، وستيف قوة 80 بـ 10,000 د.ع) وبوابة الدفع قيد الإعداد حالياً.
- الحظر: إذا كان محظوراً اذكر السبب ووجّهه لكتابة "طلب موظف مختص" لإرسال طلب مراجعة للإدارة.
`.trim();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Module-scope client on v1beta required for gemini-3.8-flash-lite-tts (SDK 3.0+ defaults to v1)
const audioApiKey = process.env.GEMINI_API_KEY?.trim();
const audioAi =
  audioApiKey && audioApiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: audioApiKey,
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

const TTS_WINDOW_MS = 60_000;
const TTS_MAX_PER_WINDOW = 25;
const ttsHitsByIp = new Map<string, number[]>();

function isTtsRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (ttsHitsByIp.get(ip) || []).filter((t) => now - t < TTS_WINDOW_MS);
  if (prev.length >= TTS_MAX_PER_WINDOW) {
    ttsHitsByIp.set(ip, prev);
    return true;
  }
  prev.push(now);
  ttsHitsByIp.set(ip, prev);
  if (ttsHitsByIp.size > 500) {
    for (const [k, times] of ttsHitsByIp.entries()) {
      if (times.every((t) => now - t >= TTS_WINDOW_MS)) {
        ttsHitsByIp.delete(k);
      }
    }
  }
  return false;
}

interface HistoryTurn {
  sender: 'user' | 'ai' | 'admin';
  text: string;
}

interface AccountDiagnosticsPayload {
  isSignedIn?: unknown;
  syncStatus?: unknown;
  lastSavedText?: unknown;
  level?: unknown;
  leagueName?: unknown;
  progressPercent?: unknown;
  points?: unknown;
  cash?: unknown;
  petsCount?: unknown;
  equippedCount?: unknown;
  unlockedSlots?: unknown;
  fusionReadyCount?: unknown;
  activeEggLabel?: unknown;
  autoTapStatus?: unknown;
  autoTapRemaining?: unknown;
  autoTapRunning?: unknown;
  completedUnclaimedQuests?: unknown;
  banned?: unknown;
  banReason?: unknown;
}

function formatAccountDiagnostics(diagRaw: unknown): string {
  if (!diagRaw || typeof diagRaw !== 'object') return '';
  const d = diagRaw as AccountDiagnosticsPayload;
  const num = (v: unknown, fallback = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const str = (v: unknown, fallback = '') =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : fallback;

  const lines = [
    `الحساب: ${d.isSignedIn ? 'مسجل سحابياً' : 'وضع ضيف محلي فقط'} | المزامنة: ${str(d.syncStatus, 'غير معروفة')}${str(d.lastSavedText) ? ` (${str(d.lastSavedText)})` : ''}`,
    `المستوى: Lv.${num(d.level, 1)} (${str(d.leagueName, 'برونز')}) ${num(d.progressPercent, 0)}% | النقاط: ${Math.floor(num(d.points, 0)).toLocaleString()} | الكاش: $${num(d.cash, 0).toLocaleString()}`,
    `البتات: ${num(d.petsCount, 0)} | مجهّز ${num(d.equippedCount, 0)}/${num(d.unlockedSlots, 1)} | جاهز للدمج: ${num(d.fusionReadyCount, 0)} | البيضة المتاحة: ${str(d.activeEggLabel, 'العادية')}`,
    `التلقائي: ${d.autoTapStatus === 'active_timed' ? 'اشتراك مؤقت' : d.autoTapStatus === 'active_unlimited' ? 'مفتوح' : d.autoTapStatus === 'expired' ? 'منتهي' : 'غير مشترك'}${str(d.autoTapRemaining) ? ` (متبقي ${str(d.autoTapRemaining)})` : ''} | ${d.autoTapRunning ? 'التكبيس التلقائي شغّال الآن (يقفل النقر اليدوي مؤقتاً)' : 'متوقف حالياً (النقر اليدوي متاح)'}`,
    `مهام غير مستلمة: ${num(d.completedUnclaimedQuests, 0)} | الحظر: ${d.banned ? `محظور (${str(d.banReason, 'بدون سبب')})` : 'غير محظور'}`,
  ];

  return `تشخيص الحساب الآن:\n${lines.join('\n')}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/support-ai', async (req: Request, res: Response) => {
    const wantsStream = req.query.stream === '1' || req.headers.accept?.includes('text/event-stream');
    let headersSentAsSse = false;

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        message?: unknown;
        history?: unknown;
        playerName?: unknown;
        playerLevel?: unknown;
        accountDiagnostics?: unknown;
      };

      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 800) : '';
      if (!message) {
        res.status(400).json({ error: 'يرجى كتابة مشكلتك أو سؤالك أولاً.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error:
            'خدمة الذكاء الاصطناعي غير مفعّلة حالياً (GEMINI_API_KEY غير مضبوط في Secrets). يمكنك كتابة "طلب موظف مختص" للتواصل مع الإدارة مباشرة.',
        });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const historyLines = rawHistory
        .filter(
          (item): item is HistoryTurn =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as HistoryTurn).text === 'string' &&
            ((item as HistoryTurn).sender === 'user' ||
              (item as HistoryTurn).sender === 'ai' ||
              (item as HistoryTurn).sender === 'admin')
        )
        .map((item) => {
          const roleLabel =
            item.sender === 'user' ? 'اللاعب' : item.sender === 'admin' ? 'الموظف المختص' : 'الدعم';
          return `${roleLabel}: ${item.text.trim().slice(0, 300)}`;
        });

      const playerName =
        typeof body.playerName === 'string' && body.playerName.trim()
          ? body.playerName.trim().slice(0, 50)
          : '';
      const playerLevel =
        typeof body.playerLevel === 'number' && Number.isFinite(body.playerLevel)
          ? Math.max(1, Math.floor(body.playerLevel))
          : null;

      const diagnosticsBlock = formatAccountDiagnostics(body.accountDiagnostics);

      const contextParts: string[] = [];
      if (playerName || playerLevel) {
        contextParts.push(
          `اللاعب: ${playerName || 'لاعب'}${playerLevel ? ` (Lv.${playerLevel})` : ''}`
        );
      }
      if (diagnosticsBlock) {
        contextParts.push(diagnosticsBlock);
      }
      if (historyLines.length > 0) {
        contextParts.push(`السابق:\n${historyLines.join('\n')}`);
      }
      contextParts.push(`السؤال/المشكلة:\n${message}`);

      const promptInput = contextParts.join('\n\n');

      if (wantsStream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();
        headersSentAsSse = true;

        const stream = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: promptInput,
          system_instruction: STARK_SUPPORT_SYSTEM_INSTRUCTION,
          generation_config: { thinking_level: 'minimal' },
          stream: true,
          store: false,
        });

        let streamedChars = 0;
        for await (const event of stream) {
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            streamedChars += event.delta.text.length;
            res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
          }
        }

        if (streamedChars === 0) {
          res.write(
            `data: ${JSON.stringify({
              error: 'لم يتم استلام رد. حاول مرة أخرى أو اكتب "طلب موظف مختص".',
            })}\n\n`
          );
        } else {
          res.write('data: {"done":true}\n\n');
        }
        res.end();
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: promptInput,
        system_instruction: STARK_SUPPORT_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'لم يتم استلام رد. حاول مرة أخرى أو اكتب "طلب موظف مختص".',
        });
        return;
      }

      res.json({ reply });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' && errObj.status >= 400 ? errObj.status : 500;
      console.error('Support AI error:', errObj?.message || error);

      const errMsg =
        status === 400 || status === 403
          ? 'تعذر التحقق من مفتاح Gemini API في Settings > Secrets. يمكنك كتابة "طلب موظف مختص" للتواصل مع الإدارة.'
          : status === 429
            ? 'تم تجاوز حد الطلبات مؤقتاً. انتظر لحظة ثم أعد المحاولة أو اكتب "طلب موظف مختص".'
            : 'حدث خطأ أثناء الاتصال بالدعم الذكي. حاول مرة أخرى أو اكتب "طلب موظف مختص".';

      if (headersSentAsSse) {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
        return;
      }

      res.status(status).json({ error: errMsg });
    }
  });

  const MAGIC_AI_MODERATION_INSTRUCTION = `
أنت نظام الرقابة الآلي الذكي "Magic AI" لشات لعبة Infinite Tap (شركة STARK).
مهمتك الوحيدة: فحص رسالة اللاعب وتحديد هل تحتوي على كلمات مسيئة أو شتائم أو سب أو قذف أو إهانة أو تهديد أو محتوى جنسي أو عنصري أو تحرش أو تحايل بالرموز والحروف المقطعة لإخفاء الشتائم.
افهم جميع اللهجات العربية (العراقية، الخليجية، المصرية، الشامية، الفصحى)، والعربيزي (مثل 3, 7, 5, 9)، والإنجليزية.

قواعد التقييم الدقيقة:
- اسمح (abusive: false) بالتحيات، المزح الودي، التحديات الرياضية/التنافسية العادية داخل اللعبة، الكلمات العادية مثل "مرحبا، هلا، شلونك، مبروك، حلو، قوي، بوت، خسرت، فزت، تعال العب، اريد بت، شكرا".
- احظر (abusive: true) فوراً إذا احتوت على أي شتيمة أو سب صريح أو مبطن أو إهانة للأهل/الشخص/الدين أو إيحاء جنسي أو تهديد بالأذى أو تنمر شديد أو رموز مقطعة تخفي شتيمة (مثل "ك ل ب" أو "f*ck").
- إذا كانت الرسالة مسيئة، اكتب سبباً مختصراً ومهذباً بالعربية بدون تكرار الكلمة البذيئة.
`.trim();

  function normalizeForModeration(raw: string): string {
    return raw
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[@4]/g, 'a')
      .replace(/[$5]/g, 's')
      .replace(/[0]/g, 'o')
      .replace(/[1!|]/g, 'i')
      .replace(/[3]/g, 'e')
      .replace(/([a-z\u0621-\u064A])\1{2,}/g, '$1$1'); // collapse excessive repeated letters
  }

  function quickProfanityCheck(raw: string): { abusive: boolean; reason: string } | null {
    const normalized = normalizeForModeration(raw);
    const compact = normalized.replace(/[^a-z\u0621-\u064A]/g, '');

    const blockedArabicWords = [
      'كس',
      'كسمك',
      'كسختك',
      'عير',
      'زب',
      'زبي',
      'طيز',
      'منيوك',
      'شرموط',
      'شرموطه',
      'قحب',
      'قحبه',
      'كحبه',
      'كحب',
      'فرخ',
      'لوطي',
      'انيك',
      'نيك',
      'تنيك',
      'يناك',
      'خنيث',
      'ديوث',
      'زامل',
      'مخنث',
      'عاهر',
      'عاهره',
      'متناك',
      'عرص',
      'خول',
      'سافل',
      'حقير',
      'نغل',
      'قواد',
      'كواد',
      'زباله',
      'حمار',
      'كلب',
      'جلب',
      'خنزير',
      'ابنالكلب',
      'ابنالزنا',
      'لعنالله',
      'خرا',
      'خراء',
      'بعره',
    ];

    const blockedEnglishPatterns = [
      /\bf+u+c+k+/i,
      /\bsh+i+t+/i,
      /\bb+i+t+c+h+/i,
      /\ba+s+s+h+o+l+e+/i,
      /\bd+i+c+k+/i,
      /\bp+u+s+s+y+/i,
      /\bc+u+n+t+/i,
      /\bs+l+u+t+/i,
      /\bwh+o+r+e+/i,
      /\bn+i+g+g+(?:a|er)+/i,
      /\bf+a+g+(?:g+o+t+)?\b/i,
      /\br+e+t+a+r+d+/i,
      /\bmotherf+u+c+k+/i,
    ];

    const tokens = normalized
      .split(/[\s.,!?؛،\-_/\\*()[\]{}"'`~]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    for (const token of tokens) {
      if (blockedArabicWords.includes(token)) {
        return {
          abusive: true,
          reason: 'رصد نظام Magic AI استخدام كلمات مسيئة أو شتائم مخالفة لقوانين الشات.',
        };
      }
    }

    const joinedStrictArabic = ['كسامك', 'كسمك', 'كسختك', 'ابنالكلب', 'ابنالزنا', 'شرموط', 'قحبه', 'كحبه', 'منيوك', 'خنيث', 'ديوث', 'انيكك', 'كواد'];
    for (const phrase of joinedStrictArabic) {
      if (compact.includes(phrase)) {
        return {
          abusive: true,
          reason: 'رصد نظام Magic AI محاولة إرسال ألفاظ مسيئة مخالفة لقوانين الشات.',
        };
      }
    }

    for (const pattern of blockedEnglishPatterns) {
      if (pattern.test(normalized) || pattern.test(raw)) {
        return {
          abusive: true,
          reason: 'رصد نظام Magic AI استخدام ألفاظ مسيئة مخالفة لقوانين الشات.',
        };
      }
    }

    return null;
  }

  app.post('/api/moderate-chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        message?: unknown;
      };
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 300) : '';
      if (!message) {
        res.status(400).json({ allowed: false, error: 'الرسالة فارغة.' });
        return;
      }

      const fastHit = quickProfanityCheck(message);
      if (fastHit) {
        res.json({
          allowed: false,
          abusive: true,
          reason: fastHit.reason,
          source: 'magic_ai',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          allowed: false,
          code: 'MISSING_API_KEY',
          error: 'نظام الرقابة Magic AI غير متاح مؤقتاً. يرجى المحاولة بعد قليل.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: `افحص رسالة الشات التالية:\n"""\n${message}\n"""`,
        system_instruction: MAGIC_AI_MODERATION_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              abusive: {
                type: 'boolean',
                description: 'True only if the message contains insults, profanity, harassment, threats, sexual/hate content, or disguised slurs.',
              },
              reason: {
                type: 'string',
                description: 'Short polite Arabic reason if abusive is true, otherwise empty string.',
              },
            },
            required: ['abusive', 'reason'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '';
      let parsed: { abusive?: unknown; reason?: unknown } = {};
      try {
        parsed = JSON.parse(rawJson) as { abusive?: unknown; reason?: unknown };
      } catch {
        res.status(502).json({
          allowed: false,
          error: 'تعذر إتمام فحص Magic AI للرسالة الآن. حاول مجدداً.',
        });
        return;
      }

      const abusive = Boolean(parsed.abusive);
      const reason =
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim().slice(0, 180)
          : 'رصد نظام Magic AI مخالفة لقوانين الأدب والاحترام في الشات.';

      if (abusive) {
        res.json({
          allowed: false,
          abusive: true,
          reason,
          source: 'magic_ai',
        });
        return;
      }

      res.json({
        allowed: true,
        abusive: false,
        reason: '',
        source: 'magic_ai',
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('Magic AI moderation error:', errObj?.message || error);
      res.status(503).json({
        allowed: false,
        error: 'تعذر الاتصال بنظام الرقابة Magic AI حالياً. أعد المحاولة بعد لحظة.',
      });
    }
  });

  const MAGIC_AI_ADMIN_CMD_INSTRUCTION = `
أنت مساعد الإدارة الذكي "Magic AI" الخاص بمالك لعبة Infinite Tap (شركة STARK) فقط (jafarmhmd04@gmail.com).
مهمتك: فهم أوامر الإداري باللغة العربية (بما فيها اللهجة العراقية) أو الإنجليزية وتحويلها إلى أمر منظم JSON بدقة.
ملاحظة مهمة: الحظر في هذه اللعبة هو **حظر من الكتابة في الشات فقط (مشاهدة فقط)** وليس حظراً من الحساب أو اللعبة.

الأنواع المتاحة لحقل action:
- "ban": إذا طلب الإداري حظر أو كتم لاعب من الشات (مثل: "احظر فلان"، "اكتم فلان"، "ban 123456"، "احظر اخر مرسل"). استخرج الاسم أو الإيميل أو رقم STARK ID (6 أرقام) في target، وإذا قال "آخر مرسل" أو "اخر واحد" اجعل target يساوي "__LAST_SENDER__". اكتب السبب في reason (أو "مخالفة قوانين الشات" إذا لم يذكر سبباً).
- "warn": إذا طلب الإداري إعطاء تحذير للاعب في الشات فقط (مثل: "حذر فلان"، "اعطي تحذير لفلان"، "warn ahmed").
- "unban": إذا طلب الإداري فتح الحظر أو فك الكتم عن لاعب (مثل: "افتح الحظر عن فلان"، "فك حظر a@gmail.com"، "unban 123456"، "افتح الحظر عن الكل" -> اجعل target يساوي "__ALL__").
- "list_bans": إذا سأل عن المحظورين أو طلب عرض قائمة المحظورين.
- "list_players": إذا طلب عرض قائمة اللاعبين المسجلين.
- "delete_last_message": إذا طلب حذف آخر رسالة في الشات.
- "reply": لأي سؤال عام أو استفسار أو إذا لم يكن الأمر واضحاً.

ملاحظة: أجب دائماً في reply بجملة عربية قصيرة ومباشرة وواضحة.
`.trim();

  app.post('/api/magic-ai-command', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        command?: unknown;
        playersHint?: unknown;
        bansHint?: unknown;
      };
      const command = typeof body.command === 'string' ? body.command.trim().slice(0, 400) : '';
      if (!command) {
        res.status(400).json({ error: 'يرجى كتابة الأمر أولاً.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error: 'خدمة Magic AI غير مفعّلة حالياً (GEMINI_API_KEY غير مضبوط في Secrets).',
        });
        return;
      }

      const playersHint = Array.isArray(body.playersHint)
        ? body.playersHint
            .slice(0, 40)
            .map((p) => (typeof p === 'string' ? p.trim().slice(0, 120) : ''))
            .filter(Boolean)
        : [];
      const bansHint = Array.isArray(body.bansHint)
        ? body.bansHint
            .slice(0, 40)
            .map((b) => (typeof b === 'string' ? b.trim().slice(0, 120) : ''))
            .filter(Boolean)
        : [];

      const contextLines: string[] = [];
      if (playersHint.length > 0) {
        contextLines.push(`لاعبون معروفون حالياً:\n${playersHint.join('\n')}`);
      }
      if (bansHint.length > 0) {
        contextLines.push(`محظورون حالياً:\n${bansHint.join('\n')}`);
      }
      contextLines.push(`أمر الإداري (jafarmhmd04@gmail.com):\n${command}`);

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: contextLines.join('\n\n'),
        system_instruction: MAGIC_AI_ADMIN_CMD_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['ban', 'warn', 'unban', 'list_bans', 'list_players', 'delete_last_message', 'reply'],
              },
              target: {
                type: 'string',
                description: 'Player displayName, email, 6-digit STARK ID, UID, __LAST_SENDER__, __ALL__, or empty string.',
              },
              reason: {
                type: 'string',
                description: 'Short Arabic ban/warning reason if action is ban or warn, otherwise empty string.',
              },
              reply: {
                type: 'string',
                description: 'Short direct Arabic reply to the admin.',
              },
            },
            required: ['action', 'target', 'reason', 'reply'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '';
      const parsed = JSON.parse(rawJson) as {
        action?: unknown;
        target?: unknown;
        reason?: unknown;
        reply?: unknown;
      };

      const validActions = new Set([
        'ban',
        'warn',
        'unban',
        'list_bans',
        'list_players',
        'delete_last_message',
        'reply',
      ]);
      const action =
        typeof parsed.action === 'string' && validActions.has(parsed.action)
          ? parsed.action
          : 'reply';

      res.json({
        action,
        target: typeof parsed.target === 'string' ? parsed.target.trim().slice(0, 120) : '',
        reason: typeof parsed.reason === 'string' ? parsed.reason.trim().slice(0, 200) : '',
        reply:
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim().slice(0, 350)
            : 'تم استلام الأمر.',
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('Magic AI admin command error:', errObj?.message || error);
      res.status(503).json({
        error: 'تعذر تحليل الأمر بواسطة Magic AI الآن. حاول مرة أخرى.',
      });
    }
  });

  // High-clarity on-demand TTS for chat messages (triggered ONLY when user clicks the speaker button)
  app.post('/api/chat-tts', async (req: Request, res: Response) => {
    try {
      const clientIp =
        (typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0].trim()
          : '') ||
        req.socket.remoteAddress ||
        'local';
      if (isTtsRateLimited(clientIp)) {
        res.status(429).json({
          error: 'الرجاء الانتظار لحظات قبل تشغيل رسائل صوتية جديدة.',
        });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        text?: unknown;
        senderName?: unknown;
      };
      const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 300) : '';
      if (!rawText) {
        res.status(400).json({ error: 'لا يوجد نص لقراءته.' });
        return;
      }

      if (!audioAi) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error: 'خدمة الصوت الواضح غير مفعّلة حالياً.',
        });
        return;
      }

      const cleanSender =
        typeof body.senderName === 'string'
          ? body.senderName.trim().replace(/[^\p{L}\p{N}\s._-]/gu, '').slice(0, 32)
          : '';
      const speakLine = cleanSender ? `${cleanSender}: ${rawText}` : rawText;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: speakLine,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Crystal clear, natural, warm, articulate voice, easy to understand',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          error: 'تعذر توليد الصوت الآن. حاول مرة أخرى.',
        });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('Chat TTS error:', errObj?.message || error);
      res.status(503).json({
        error: 'تعذر تشغيل الصوت الواضح حالياً.',
      });
    }
  });

  app.get('/infinite-tap-crazygames.zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'public/infinite-tap-crazygames.zip');
    res.download(zipPath, 'infinite-tap-crazygames.zip');
  });

  app.get('/download-game-zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'public/infinite-tap-crazygames.zip');
    res.download(zipPath, 'infinite-tap-crazygames.zip');
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Infinite Tap server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

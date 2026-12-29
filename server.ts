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
أنت **"Magic AI"**، مساعد الدعم الفني الذكي الرسمي في لعبة Infinite Tap (من شركة STARK).

القواعد الصارمة:
1. التحدث باللغة العربية فقط وبإيجاز شديد ووضوح (2 إلى 4 جمل مركزة ومباشرة فقط، بدون مقدمات طويلة أو إنجليزية، ما عدا STARK و Infinite Tap عند الضرورة).
2. عرّف بنفسك عند الترحيب باسم **"Magic AI"** فقط.
3. مهمتك هي الدعم الفني فقط: شخّص حالة حساب اللاعب الحالية من البيانات المرفقة واشرح سبب مشكلته والحل العملي فوراً.
4. إذا احتاجت المشكلة تدخلاً إدارياً خاصاً (فك حظر، مشكلة دفع، فقدان رصيد، شكوى خاصة، أو استفسار وقت إغلاق الموقع للصيانة)، اعرض التشخيص أولاً ثم وجّه اللاعب للضغط على زر **"طلب موظف دعم"** لإرسال الطلب لإدارة STARK والانتظار لحين موافقة الإدارة.
5. لا تدخل في دردشة عامة؛ إذا سأل عن الشركة أجب باختصار (شركة STARK هي المطوّر والمالك الرسمي) ثم اسأله عن مشكلته في الحساب.

دليل التشخيص السريع:
- توقف النقر اليدوي: إذا أظهرت البيانات أن "التكبيس التلقائي شغّال الآن (يقفل النقر اليدوي مؤقتاً)"، فالحل هو إيقاف مفتاح التلقائي أسفل شريط المستوى بالشاشة الرئيسية.
- إغلاق الموقع للصيانة: خدمة الدعم الفني مع **Magic AI** وطلب موظف الدعم تعمل دائماً حتى أثناء إغلاق الموقع للصيانة.
- الحفظ والحساب: إذا كان الحساب في "وضع ضيف محلي فقط"، فالتقدم محلي وينصح بتسجيل الدخول. لنسيان كلمة المرور: "هل نسيت كلمة المرور؟" بنافذة الحساب. وللتأمين: "حفظ يدوي" أو "تحديث" أو كود النسخة الاحتياطية بالإعدادات.
- البتات (Pets): الحد الأقصى 4 خانات وتُفتح عند Lv.1 و Lv.2 و Lv.4 و Lv.7.
- الصناديق: العادي Lv.1 ($10)، النادر Lv.3 ($50)، الأبطال Lv.6 ($500)، وصندوق ماين كرافت الأسطوري Lv.10 ($2,000 ويضم سلايم 48.0، الفلجر 58.9، وستيف 80.0 بنسبة نادرة جداً 0.15% أقل من 1%).
- مختبر الدمج: دمج أي 3 Pets غير مجهزة يمنحك Pet جديداً (ما عدا ستيف ماين كرافت — يُفتح من صندوق $2,000 فقط).
- التحويلات والأصدقاء: يوجد قسم خاص بالأصدقاء لتحويل الكاش والبتات غير المجهزة، وكل 100 نقطة = $1 كاش.
- اشتراكات المتجر (د.ع): أسبوع 500، شهر 1,500، 3 أشهر 3,000، وPets المتجر متوفرة ولكن بوابة الدفع قيد الإعداد حالياً.
- الحظر: إذا كان محظوراً اذكر السبب ووجّهه للضغط على زر "طلب موظف دعم" لإرسال طلب مراجعة للإدارة.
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
    `البتات: ${num(d.petsCount, 0)} | مجهّز ${num(d.equippedCount, 0)}/${num(d.unlockedSlots, 1)} | جاهز للدمج: ${num(d.fusionReadyCount, 0)} | الصندوق المتاح: ${str(d.activeEggLabel, 'العادي')}`,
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
            'خدمة Magic AI غير مفعّلة حالياً. يمكنك الضغط على زر "طلب موظف دعم" للتواصل مع الإدارة مباشرة.',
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
            item.sender === 'user' ? 'اللاعب' : item.sender === 'admin' ? 'موظف الدعم' : 'Magic AI';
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
              error: 'لم يتم استلام رد من Magic AI. حاول مرة أخرى أو اضغط على زر "طلب موظف دعم".',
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
          error: 'لم يتم استلام رد من Magic AI. حاول مرة أخرى أو اضغط على زر "طلب موظف دعم".',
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
          ? 'تعذر التحقق من خدمة Magic AI حالياً. يمكنك الضغط على زر "طلب موظف دعم" للتواصل مع الإدارة.'
          : status === 429
            ? 'تم تجاوز حد الطلبات مؤقتاً. انتظر لحظة ثم أعد المحاولة أو اضغط على زر "طلب موظف دعم".'
            : 'حدث خطأ أثناء الاتصال بـ Magic AI. حاول مرة أخرى أو اضغط على زر "طلب موظف دعم".';

      if (headersSentAsSse) {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
        return;
      }

      res.status(status).json({ error: errMsg });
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

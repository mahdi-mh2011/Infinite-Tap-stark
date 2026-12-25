import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Coins,
  DollarSign,
  Minus,
  Plus,
  Sparkles,
  Zap,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';
import { soundManager } from '../utils/audio';

interface ExchangeTabProps {
  points: number;
  cash: number;
  totalExchanged?: number;
  soundEnabled: boolean;
  onExchange: (pointsToExchange: number) => void;
  onBackToHome: () => void;
  onGoToShop: () => void;
}

const RATE = 100; // 100 points = $1

const QUICK_PACKAGES: { cash: number; points: number; label: string }[] = [
  { cash: 1, points: 100, label: '$1 كاش' },
  { cash: 5, points: 500, label: '$5 كاش' },
  { cash: 10, points: 1000, label: '$10 كاش' },
  { cash: 25, points: 2500, label: '$25 كاش' },
  { cash: 50, points: 5000, label: '$50 كاش' },
  { cash: 100, points: 10000, label: '$100 كاش' },
  { cash: 500, points: 50000, label: '$500 كاش' },
];

export const ExchangeTab: React.FC<ExchangeTabProps> = ({
  points,
  cash,
  totalExchanged = 0,
  soundEnabled,
  onExchange,
  onBackToHome,
  onGoToShop,
}) => {
  const wholePoints = Math.floor(points);
  const maxConvertible = Math.floor(wholePoints / RATE) * RATE;

  const [amount, setAmount] = useState<number>(() => (maxConvertible >= RATE ? maxConvertible : 0));
  const [inputText, setInputText] = useState<string>(() => (maxConvertible >= RATE ? String(maxConvertible) : '0'));
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const prevMaxRef = useRef<number>(maxConvertible);

  // Keep selected amount safely in range without interrupting manual typing
  useEffect(() => {
    const prevMax = prevMaxRef.current;
    prevMaxRef.current = maxConvertible;

    if (maxConvertible < RATE) {
      if (amount !== 0) {
        setAmount(0);
        setInputText('0');
      }
      return;
    }

    if (amount > maxConvertible) {
      setAmount(maxConvertible);
      setInputText(String(maxConvertible));
    } else if (prevMax < RATE && maxConvertible >= RATE) {
      setAmount(maxConvertible);
      setInputText(String(maxConvertible));
    }
  }, [maxConvertible, amount]);

  const setClampedAmount = (nextVal: number) => {
    if (maxConvertible < RATE) {
      setAmount(0);
      setInputText('0');
      return;
    }
    const clamped = Math.max(0, Math.min(maxConvertible, Math.floor(nextVal / RATE) * RATE));
    setAmount(clamped);
    setInputText(String(clamped));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputText(raw);
    if (raw === '') {
      setAmount(0);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped = Math.min(maxConvertible, Math.floor(parsed / RATE) * RATE);
    setAmount(clamped);
  };

  const handleInputBlur = () => {
    setInputText(String(amount));
  };

  const handleQuickPercent = (pct: number) => {
    soundManager.playClick(soundEnabled);
    if (maxConvertible < RATE) {
      setFeedback({ type: 'error', text: `تحتاج ${Math.max(1, RATE - wholePoints)} نقطة إضافية للتحويل.` });
      window.setTimeout(() => setFeedback(null), 2500);
      return;
    }
    const target = pct >= 1 ? maxConvertible : Math.max(RATE, Math.floor((wholePoints * pct) / RATE) * RATE);
    setClampedAmount(target);
  };

  const handleStep = (delta: number) => {
    soundManager.playClick(soundEnabled);
    if (maxConvertible < RATE) return;
    const next = Math.max(RATE, Math.min(maxConvertible, amount + delta));
    setAmount(next);
    setInputText(String(next));
  };

  const cashYield = Math.floor(amount / RATE);
  const maxCashYield = Math.floor(maxConvertible / RATE);
  const canExchange = amount >= RATE && amount <= wholePoints && amount % RATE === 0;

  const executeExchange = (ptsToConvert: number) => {
    if (ptsToConvert < RATE || ptsToConvert > wholePoints) {
      setFeedback({ type: 'error', text: 'الحد الأدنى للتحويل هو 100 نقطة.' });
      window.setTimeout(() => setFeedback(null), 2500);
      return;
    }

    const earned = Math.floor(ptsToConvert / RATE);
    onExchange(ptsToConvert);
    soundManager.playExchange(soundEnabled);
    setFeedback({
      type: 'success',
      text: `تم تحويل ${ptsToConvert.toLocaleString()} نقطة إلى $${earned.toLocaleString()} بنجاح!`,
    });
    window.setTimeout(() => setFeedback(null), 3200);

    const remainingMax = Math.floor((wholePoints - ptsToConvert) / RATE) * RATE;
    setAmount(remainingMax);
    setInputText(String(remainingMax));
  };

  return (
    <div className="pb-6 w-full space-y-2.5">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white rounded-3xl p-3 border-2 border-emerald-400 shadow-md">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-1 bg-white/20 hover:bg-white/30 active:scale-95 border border-white/40 px-2.5 py-1 rounded-xl text-[11px] font-black text-white transition cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>رجوع</span>
          </button>

          <div className="flex items-center gap-1 bg-black/25 border border-amber-300/60 px-3 py-1 rounded-full shadow-inner">
            <Coins className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-xs font-black font-mono text-amber-200">100 نقطة = $1 كاش</span>
          </div>

          <button
            type="button"
            onClick={onGoToShop}
            className="flex items-center gap-1 bg-amber-400 hover:bg-amber-300 active:scale-95 border border-amber-500 text-slate-950 px-2.5 py-1 rounded-xl text-[11px] font-black transition cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-900" />
            <span>شراء البيض</span>
          </button>
        </div>

        <div className="text-center pt-0.5">
          <h2 className="text-base font-black tracking-tight flex items-center justify-center gap-1.5 drop-shadow-sm">
            <DollarSign className="w-5 h-5 text-amber-300" />
            <span>قائمة تحويل النقاط إلى فلوس</span>
          </h2>
          <p className="text-[11px] font-bold text-emerald-100 mt-0.5">
            حوّل نقاط التكبيس فوراً إلى رصيد دولارات لشراء البيض وتطوير حيواناتك
          </p>
        </div>
      </div>

      {/* Account Balances Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white border-2 border-amber-300 rounded-2xl px-3 py-2 shadow-sm">
          <div className="flex items-center justify-between text-amber-700 mb-0.5">
            <span className="flex items-center gap-1 text-[10.5px] font-bold">
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>رصيد النقاط</span>
            </span>
            <span className="text-[9.5px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">متاح</span>
          </div>
          <span className="text-base font-black text-slate-900 font-mono block leading-tight">
            {wholePoints.toLocaleString()}
          </span>
          <span className="text-[9px] font-bold text-slate-500 mt-0.5 block">
            يمكنك تحويل: ${maxCashYield.toLocaleString()}
          </span>
        </div>

        <div className="bg-white border-2 border-emerald-400 rounded-2xl px-3 py-2 shadow-sm">
          <div className="flex items-center justify-between text-emerald-700 mb-0.5">
            <span className="flex items-center gap-1 text-[10.5px] font-bold">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>رصيد الكاش</span>
            </span>
            <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">جاهز</span>
          </div>
          <span className="text-base font-black text-emerald-700 font-mono block leading-tight">
            ${cash.toLocaleString()}
          </span>
          <span className="text-[9px] font-bold text-slate-500 mt-0.5 block">
            {totalExchanged > 0 ? `${totalExchanged} عمليات سابقة` : 'جاهز للشراء'}
          </span>
        </div>
      </div>

      {/* Inline Feedback Toast */}
      {feedback && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 border-2 flex items-center gap-2 text-xs font-black shadow-sm transition-all animate-bounce ${
            feedback.type === 'success'
              ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
              : 'bg-rose-100 border-rose-400 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Quick One-Tap Conversion Packages */}
      <div className="bg-white border-2 border-amber-300 rounded-3xl p-3 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
            <Zap className="w-4 h-4 text-amber-500" />
            <span>باقات تحويل سريعة بنقرة واحدة</span>
          </div>
          <span className="text-[10px] font-bold text-slate-500">سعر الصرف 1:100</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2">
          {QUICK_PACKAGES.map((pkg) => {
            const reqPts = pkg.points;
            const hasEnough = wholePoints >= reqPts;
            return (
              <button
                type="button"
                key={pkg.label}
                disabled={!hasEnough}
                onClick={() => executeExchange(reqPts)}
                className={`p-2 rounded-2xl border-2 transition flex items-center justify-between text-right cursor-pointer active:scale-95 ${
                  hasEnough
                    ? 'bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border-emerald-300 text-emerald-950 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-black leading-tight flex items-center gap-0.5 text-slate-900">
                    <span className="text-emerald-700 font-mono">${pkg.cash}</span>
                    <span className="text-[10px]">كاش</span>
                  </div>
                  <div className="text-[9.5px] font-mono text-slate-500">
                    {reqPts.toLocaleString()} نقطة
                  </div>
                </div>

                <div
                  className={`px-2 py-1 rounded-xl text-[10px] font-black shrink-0 ${
                    hasEnough
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {hasEnough ? 'حوّل الآن' : 'غير كافٍ'}
                </div>
              </button>
            );
          })}

          {/* Quick Convert All Button */}
          {maxConvertible >= RATE && (
            <button
              type="button"
              onClick={() => executeExchange(maxConvertible)}
              className="col-span-2 sm:col-span-3 lg:col-span-4 p-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 border-2 border-amber-500 text-slate-950 font-black text-xs transition cursor-pointer active:scale-98 shadow-sm flex items-center justify-between px-3"
            >
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-amber-900" />
                <span>تحويل كل النقاط المتاحة فوراً</span>
              </div>
              <span className="bg-slate-950 text-amber-300 px-2 py-0.5 rounded-lg font-mono text-[11px]">
                +${maxCashYield.toLocaleString()}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Custom Amount Converter Card */}
      <div className="bg-white border-2 border-emerald-400 rounded-3xl p-3 shadow-md space-y-2.5">
        <div className="flex items-center justify-between text-xs font-black text-slate-900 border-b border-slate-100 pb-1.5">
          <div className="flex items-center gap-1.5">
            <ArrowLeftRight className="w-4 h-4 text-emerald-600" />
            <span>حاسبة التحويل المخصصة</span>
          </div>
          <span className="text-[10px] font-bold text-amber-700">المتاح: {maxConvertible.toLocaleString()}</span>
        </div>

        {/* Manual Input */}
        <div>
          <label htmlFor="custom-exchange-amount" className="block text-[10.5px] font-bold text-slate-700 mb-1">
            أدخل عدد النقاط التي تريد تحويلها:
          </label>
          <div className="relative">
            <input
              id="custom-exchange-amount"
              type="number"
              inputMode="numeric"
              min={0}
              max={maxConvertible}
              step={RATE}
              value={inputText}
              onChange={handleInputChange}
              onBlur={handleInputBlur}
              disabled={maxConvertible < RATE}
              placeholder="0"
              className="w-full bg-emerald-50/60 border-2 border-emerald-300 focus:border-emerald-500 rounded-2xl px-3 py-2 text-center text-lg font-black font-mono text-slate-900 outline-none disabled:opacity-50"
            />
            <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500 font-mono">نقطة</span>
          </div>
        </div>

        {/* Stepper Buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-1000)}
            disabled={maxConvertible < RATE || amount <= RATE}
            className="py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 text-[11px] font-black text-amber-950 font-mono flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <Minus className="w-3 h-3" />
            <span>1000</span>
          </button>
          <button
            type="button"
            onClick={() => handleStep(-100)}
            disabled={maxConvertible < RATE || amount <= RATE}
            className="py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 text-[11px] font-black text-amber-950 font-mono flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <Minus className="w-3 h-3" />
            <span>100</span>
          </button>
          <button
            type="button"
            onClick={() => handleStep(100)}
            disabled={maxConvertible < RATE || amount >= maxConvertible}
            className="py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 active:scale-95 disabled:opacity-40 border border-emerald-300 text-[11px] font-black text-emerald-950 font-mono flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>100</span>
          </button>
          <button
            type="button"
            onClick={() => handleStep(1000)}
            disabled={maxConvertible < RATE || amount >= maxConvertible}
            className="py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 active:scale-95 disabled:opacity-40 border border-emerald-300 text-[11px] font-black text-emerald-950 font-mono flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>1000</span>
          </button>
        </div>

        {/* Range Slider */}
        <input
          type="range"
          min={0}
          max={Math.max(maxConvertible, RATE)}
          step={RATE}
          value={amount}
          onChange={(e) => setClampedAmount(Number(e.target.value))}
          disabled={maxConvertible < RATE}
          className="w-full accent-emerald-500 h-2.5 cursor-pointer touch-pan-x disabled:opacity-40"
        />

        {/* Quick Percentages */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: '25%', value: 0.25 },
            { label: '50%', value: 0.5 },
            { label: '75%', value: 0.75 },
            { label: 'الكل', value: 1 },
          ].map((btn) => (
            <button
              type="button"
              key={btn.label}
              onClick={() => handleQuickPercent(btn.value)}
              className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer active:scale-95 border ${
                btn.value === 1
                  ? 'bg-amber-400 hover:bg-amber-300 border-amber-500 text-slate-950'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {/* Yield Preview Box */}
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl px-3 py-2 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-[11px] font-bold text-emerald-800 block leading-tight">المبلغ الذي ستحصل عليه:</span>
            <span className="text-[10px] font-bold text-emerald-700 font-mono">
              مقابل {amount.toLocaleString()} نقطة
            </span>
          </div>
          <span className="text-xl font-black text-emerald-700 font-mono">
            ${cashYield.toLocaleString()}
          </span>
        </div>

        {/* Warning if insufficient */}
        {wholePoints < RATE && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-xl p-2 text-[10.5px] font-bold text-amber-900">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>تحتاج {RATE - wholePoints} نقطة إضافية للحد الأدنى (100 نقطة = $1).</span>
          </div>
        )}

        {/* Primary Action Button */}
        <button
          type="button"
          onClick={() => executeExchange(amount)}
          disabled={!canExchange}
          className={`w-full py-3 rounded-2xl font-black text-sm transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
            canExchange
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white shadow-[0_4px_0_#0f766e] active:translate-y-0.5 active:shadow-[0_1px_0_#0f766e]'
              : 'bg-slate-200 text-slate-500 border-2 border-slate-300 cursor-not-allowed'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>{canExchange ? `تحويل الآن إلى $${cashYield.toLocaleString()}` : 'اختر 100 نقطة على الأقل'}</span>
        </button>
      </div>

      {/* Information & Trust Card */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-[11px] space-y-1.5 text-slate-700">
        <div className="flex items-center gap-1.5 font-black text-amber-900 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>معلومات تهمك حول تحويل النقاط:</span>
        </div>
        <ul className="space-y-1 list-disc list-inside text-[10.5px] font-bold text-slate-600 pr-1">
          <li>رتبتك ومستواك في الترتيب لا ينقصان أبداً عند تحويل النقاط إلى كاش.</li>
          <li>سعر التحويل دقيق وثابت: كل 100 نقطة تساوي دولاراً واحداً ($1).</li>
          <li>استخدم الكاش لشراء بيضات البتات النادرة أو إرسال الهدايا للأصدقاء.</li>
        </ul>
      </div>
    </div>
  );
};

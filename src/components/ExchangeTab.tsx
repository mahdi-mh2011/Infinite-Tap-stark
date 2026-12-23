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
} from 'lucide-react';
import { soundManager } from '../utils/audio';

interface ExchangeTabProps {
  points: number;
  cash: number;
  soundEnabled: boolean;
  onExchange: (pointsToExchange: number) => void;
  onBackToHome: () => void;
  onGoToShop: () => void;
}

const RATE = 100; // 100 points = $1

export const ExchangeTab: React.FC<ExchangeTabProps> = ({
  points,
  cash,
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
    <div className="pb-4 w-full space-y-2">
      {/* Top Navigation Row + Compact Title */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1 bg-white hover:bg-amber-100 active:scale-95 border-2 border-amber-400 px-2.5 py-1 rounded-xl text-[11px] font-black text-amber-950 transition cursor-pointer shadow-sm shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
          <span>رجوع</span>
        </button>

        <div className="flex items-center gap-1 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">
          <ArrowLeftRight className="w-3 h-3 text-emerald-600" />
          <span className="text-[11px] font-black text-amber-950 font-mono">100 نقطة = $1</span>
        </div>

        <button
          type="button"
          onClick={onGoToShop}
          className="flex items-center gap-1 bg-white hover:bg-amber-50 active:scale-95 border-2 border-amber-300 px-2.5 py-1 rounded-xl text-[11px] font-black text-amber-900 transition cursor-pointer shadow-sm shrink-0"
        >
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>البيض</span>
        </button>
      </div>

      {/* Compact Balance Cards */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white border-2 border-amber-300 rounded-2xl px-3 py-2 shadow-sm">
          <div className="flex items-center gap-1 text-amber-700">
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[10px] font-bold">رصيد النقاط</span>
          </div>
          <span className="text-base font-black text-slate-900 font-mono block leading-tight">
            {wholePoints.toLocaleString()}
          </span>
        </div>

        <div className="bg-white border-2 border-emerald-400 rounded-2xl px-3 py-2 shadow-sm">
          <div className="flex items-center gap-1 text-emerald-700">
            <DollarSign className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[10px] font-bold">رصيد الكاش</span>
          </div>
          <span className="text-base font-black text-emerald-700 font-mono block leading-tight">
            ${cash.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl px-3 py-2 border-2 flex items-center gap-2 text-[11px] font-black shadow-sm ${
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

      {/* Main Converter Card */}
      <div className="bg-white border-2 border-amber-400 rounded-3xl p-3 shadow-md space-y-2.5">
        {/* Manual Input + Label */}
        <div>
          <label htmlFor="exchange-amount" className="flex items-center justify-between text-[11px] font-black text-slate-800 mb-1">
            <span>تحويل النقاط إلى دولارات:</span>
            <span className="text-[10px] font-bold text-amber-700">المتاح: {maxConvertible.toLocaleString()}</span>
          </label>
          <input
            id="exchange-amount"
            type="number"
            inputMode="numeric"
            min={0}
            max={maxConvertible}
            step={RATE}
            value={inputText}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            disabled={maxConvertible < RATE}
            className="w-full bg-amber-50 border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-3 py-2 text-center text-lg font-black font-mono text-slate-900 outline-none disabled:opacity-50"
          />
        </div>

        {/* Thumb-friendly Stepper Buttons */}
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
          onChange={e => setClampedAmount(Number(e.target.value))}
          disabled={maxConvertible < RATE}
          className="w-full accent-emerald-500 h-2.5 cursor-pointer touch-pan-x disabled:opacity-40"
        />

        {/* Quick Percentage Buttons */}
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

        {/* Yield Preview */}
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl px-3 py-2 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-emerald-800 block leading-tight">ستحصل على</span>
            <span className="text-[10px] font-bold text-emerald-700 font-mono">
              مقابل {amount.toLocaleString()} نقطة
            </span>
          </div>
          <span className="text-xl font-black text-emerald-700 font-mono">
            ${cashYield.toLocaleString()}
          </span>
        </div>

        {/* Helpful Info if not enough points */}
        {wholePoints < RATE && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-xl p-2 text-[10px] font-bold text-amber-900">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>تحتاج {RATE - wholePoints} نقطة إضافية للحد الأدنى (100 نقطة = $1).</span>
          </div>
        )}

        {/* Primary Confirm Button */}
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

        {/* One-tap Convert All shortcut when user picked less than max */}
        {maxConvertible >= RATE && amount !== maxConvertible && (
          <button
            type="button"
            onClick={() => executeExchange(maxConvertible)}
            className="w-full py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] border-2 border-amber-500 text-slate-950 font-black text-xs transition cursor-pointer"
          >
            تحويل الكل فوراً (${maxCashYield.toLocaleString()})
          </button>
        )}
      </div>
    </div>
  );
};

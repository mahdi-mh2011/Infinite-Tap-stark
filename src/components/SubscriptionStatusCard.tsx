import React, { useEffect, useState } from 'react';
import { Clock, Zap, CheckCircle2, AlertCircle, ShoppingBag, Infinity as InfinityIcon } from 'lucide-react';
import { getAutoTapSubscriptionInfo, AUTO_TAP_CLICKS_PER_SECOND } from '../utils/subscription';

interface SubscriptionStatusCardProps {
  autoTapEnabled?: boolean;
  autoTapExpiresAt?: number | null;
  onGoToStore?: () => void;
}

export const SubscriptionStatusCard: React.FC<SubscriptionStatusCardProps> = ({
  autoTapEnabled = false,
  autoTapExpiresAt = null,
  onGoToStore,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!autoTapEnabled || !autoTapExpiresAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [autoTapEnabled, autoTapExpiresAt]);

  const info = getAutoTapSubscriptionInfo(autoTapEnabled, autoTapExpiresAt, nowMs);

  if (info.status === 'active_timed') {
    return (
      <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-50 border-2 border-emerald-500 rounded-3xl p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Zap className="w-4 h-4 fill-amber-300 text-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-emerald-950 truncate">
                اشتراك التكبيس التلقائي ({AUTO_TAP_CLICKS_PER_SECOND} ضغطات/ث)
              </div>
              <div className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>نشط • الوقت المتبقي لانتهائه</span>
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-black shrink-0">
            فعّال
          </span>
        </div>

        {/* Live Countdown Boxes */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { value: info.days, label: 'يوم' },
            { value: info.hours, label: 'ساعة' },
            { value: info.minutes, label: 'دقيقة' },
            { value: info.seconds, label: 'ثانية' },
          ].map((unit) => (
            <div
              key={unit.label}
              className="bg-white border-2 border-emerald-300 rounded-2xl py-2 px-1 text-center shadow-inner"
            >
              <div className="text-base font-black font-mono text-emerald-900 leading-none">
                {String(unit.value).padStart(2, '0')}
              </div>
              <div className="text-[9.5px] font-bold text-slate-500 mt-1 leading-none">
                {unit.label}
              </div>
            </div>
          ))}
        </div>

        {info.expiryDateLabel && (
          <div className="flex items-center justify-between text-[10px] font-bold text-emerald-900 bg-emerald-100/70 rounded-xl px-2.5 py-1.5 border border-emerald-200">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-700 shrink-0" />
              <span>ينتهي في:</span>
            </span>
            <span className="font-mono text-[9.5px]">{info.expiryDateLabel}</span>
          </div>
        )}
      </div>
    );
  }

  if (info.status === 'active_unlimited') {
    return (
      <div className="bg-gradient-to-br from-emerald-50 via-white to-amber-50 border-2 border-emerald-500 rounded-3xl p-3.5 shadow-sm flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <InfinityIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-emerald-950 truncate">
              اشتراك التكبيس التلقائي ({AUTO_TAP_CLICKS_PER_SECOND} ضغطات/ث)
            </div>
            <div className="text-[10.5px] font-bold text-emerald-700">
              مفعّل في حسابك بدون تاريخ انتهاء (مفتوح)
            </div>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-black shrink-0">
          دائم
        </span>
      </div>
    );
  }

  if (info.status === 'expired') {
    return (
      <div className="bg-rose-50 border-2 border-rose-400 rounded-3xl p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-rose-950">
              انتهى اشتراك التكبيس التلقائي
            </div>
            <div className="text-[10px] font-bold text-rose-700">
              {info.expiryDateLabel
                ? `انتهى في: ${info.expiryDateLabel}`
                : 'جدّد اشتراكك للاستمرار بالتكبيس التلقائي'}
            </div>
          </div>
        </div>

        {onGoToStore && (
          <button
            type="button"
            onClick={onGoToStore}
            className="w-full py-2 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>تجديد الاشتراك من المتجر</span>
          </button>
        )}
      </div>
    );
  }

  // status === 'none'
  return (
    <div className="bg-white border-2 border-amber-300 rounded-3xl p-3.5 shadow-sm space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
            <Clock className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900">
              لا يوجد اشتراك مفعّل حالياً
            </div>
            <div className="text-[10px] font-bold text-slate-500">
              أسبوع 500 د.ع • شهر 1,500 د.ع • 3 أشهر 3,000 د.ع
            </div>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[9.5px] font-black shrink-0">
          متوقف
        </span>
      </div>

      {onGoToStore && (
        <button
          type="button"
          onClick={onGoToStore}
          className="w-full py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>عرض باقات الاشتراك</span>
        </button>
      )}
    </div>
  );
};

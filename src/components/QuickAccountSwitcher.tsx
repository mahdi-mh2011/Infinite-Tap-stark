import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Loader2,
  Plus,
  ShieldAlert,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '../firebase';
import {
  MAX_SAVED_ACCOUNTS,
  SavedAccountEntry,
} from '../utils/savedAccounts';
import { soundManager } from '../utils/audio';

interface QuickAccountSwitcherProps {
  savedAccounts: SavedAccountEntry[];
  activeUid: string | null;
  soundEnabled: boolean;
  onRemoveAccount: (uid: string) => void;
  onAddAccountEmailModal: () => void;
  onSwitched?: (displayName: string) => void;
}

export const QuickAccountSwitcher: React.FC<QuickAccountSwitcherProps> = ({
  savedAccounts,
  activeUid,
  soundEnabled,
  onRemoveAccount,
  onAddAccountEmailModal,
  onSwitched,
}) => {
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<SavedAccountEntry | null>(null);
  const [passwordValue, setPasswordValue] = useState('');

  const handleSwitchGoogle = async (targetEmail?: string, targetUid?: string) => {
    setErrorMsg(null);
    setBusyUid(targetUid || '__add_google__');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters(
        targetEmail
          ? { prompt: 'select_account', login_hint: targetEmail }
          : { prompt: 'select_account' }
      );
      const result = await signInWithPopup(auth, provider);
      soundManager.playExchange(soundEnabled);
      setPasswordTarget(null);
      setPasswordValue('');
      onSwitched?.(result.user.displayName || result.user.email?.split('@')[0] || 'الحساب');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('تم إلغاء تبديل الحساب.');
      } else {
        setErrorMsg('تعذر تبديل الحساب الآن. حاول مرة أخرى.');
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleSwitchAccountClick = (acc: SavedAccountEntry) => {
    if (acc.uid === activeUid) return;
    setErrorMsg(null);
    if (acc.providerId === 'google.com') {
      void handleSwitchGoogle(acc.email, acc.uid);
      return;
    }
    setPasswordTarget(acc);
    setPasswordValue('');
  };

  const handlePasswordSwitchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget || !passwordValue) return;
    setErrorMsg(null);
    setBusyUid(passwordTarget.uid);
    try {
      const cred = await signInWithEmailAndPassword(auth, passwordTarget.email, passwordValue);
      soundManager.playExchange(soundEnabled);
      setPasswordTarget(null);
      setPasswordValue('');
      onSwitched?.(cred.user.displayName || cred.user.email?.split('@')[0] || 'الحساب');
    } catch {
      setErrorMsg('كلمة المرور غير صحيحة لهذا الحساب.');
    } finally {
      setBusyUid(null);
    }
  };

  const canAddSecond = savedAccounts.length < MAX_SAVED_ACCOUNTS;

  return (
    <div className="bg-white border-2 border-indigo-200 rounded-2xl p-2.5 shadow-sm space-y-2 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-900">
          <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>تبديل سريع بين حسابين ({savedAccounts.length}/{MAX_SAVED_ACCOUNTS})</span>
        </div>
        {canAddSecond && (
          <button
            type="button"
            onClick={onAddAccountEmailModal}
            className="text-[9.5px] font-black text-indigo-700 hover:underline cursor-pointer shrink-0"
          >
            دخول بإيميل
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {savedAccounts.map((acc) => {
          const isCurrent = acc.uid === activeUid;
          const isBusy = busyUid === acc.uid;
          return (
            <div
              key={acc.uid}
              className={`relative rounded-xl border-2 p-2 flex items-center gap-1.5 transition ${
                isCurrent
                  ? 'bg-emerald-50 border-emerald-400'
                  : 'bg-slate-50 border-slate-200 hover:border-indigo-400'
              }`}
            >
              <button
                type="button"
                disabled={isCurrent || isBusy}
                onClick={() => handleSwitchAccountClick(acc)}
                className="flex-1 min-w-0 flex items-center gap-1.5 text-right cursor-pointer disabled:cursor-default"
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 overflow-hidden ${
                    isCurrent ? 'bg-emerald-500 text-white' : 'bg-indigo-600 text-white'
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>{(acc.displayName || 'S').slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-black text-slate-900 truncate leading-tight">
                    {acc.displayName}
                  </div>
                  <div className="text-[9px] font-bold text-slate-500 truncate leading-tight flex items-center gap-0.5">
                    {isCurrent ? (
                      <span className="text-emerald-700 font-black flex items-center gap-0.5">
                        <Check className="w-2.5 h-2.5" />
                        نشط الآن
                      </span>
                    ) : (
                      <span className="text-indigo-700 font-black">اضغط للتبديل</span>
                    )}
                  </div>
                </div>
              </button>

              {!isCurrent && (
                <button
                  type="button"
                  onClick={() => onRemoveAccount(acc.uid)}
                  aria-label="إزالة من القائمة"
                  title="إزالة من القائمة"
                  className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {canAddSecond && (
          <button
            type="button"
            disabled={busyUid === '__add_google__'}
            onClick={() => void handleSwitchGoogle()}
            className="rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/60 hover:bg-indigo-50 p-2 flex items-center justify-center gap-1.5 text-[10.5px] font-black text-indigo-800 cursor-pointer transition min-h-[48px] disabled:opacity-60"
          >
            {busyUid === '__add_google__' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : savedAccounts.length === 0 ? (
              <UserCircle2 className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{savedAccounts.length === 0 ? 'إضافة حساب Google' : 'حساب ثاني'}</span>
          </button>
        )}
      </div>

      {passwordTarget && (
        <form
          onSubmit={(e) => void handlePasswordSwitchSubmit(e)}
          className="bg-indigo-50 border border-indigo-200 rounded-xl p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between text-[10px] font-black text-indigo-950">
            <span className="truncate">كلمة مرور: {passwordTarget.email}</span>
            <button
              type="button"
              onClick={() => setPasswordTarget(null)}
              className="text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="password"
              value={passwordValue}
              onChange={(e) => setPasswordValue(e.target.value)}
              placeholder="كلمة المرور..."
              className="flex-1 bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none"
              autoFocus
            />
            <button
              type="submit"
              disabled={!passwordValue || busyUid === passwordTarget.uid}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10.5px] font-black cursor-pointer disabled:opacity-50"
            >
              {busyUid === passwordTarget.uid ? '...' : 'دخول'}
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { ShieldAlert, Coins, DollarSign, X, Check, Users, Database, Send } from 'lucide-react';
import { UserAccount } from '../types';
import { soundManager } from '../utils/audio';

const USERS_KEY = 'infinite_tap_stark_users_v10';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGrantToUser: (targetIdentifier: string, points: number, cash: number) => { success: boolean; error?: string };
  soundEnabled: boolean;
  usersList: UserAccount[];
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  onGrantToUser,
  soundEnabled,
  usersList: initialUsersList,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'grant' | 'users'>('grant');
  const [liveUsersList, setLiveUsersList] = useState<UserAccount[]>(initialUsersList);
  const [targetIdentifier, setTargetIdentifier] = useState<string>('');
  const [grantPoints, setGrantPoints] = useState<string>('1000000');
  const [grantCash, setGrantCash] = useState<string>('50000');
  const [toastMessage, setToastMessage] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (isOpen) {
      try {
        const stored = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
        setLiveUsersList(stored);
      } catch {
        setLiveUsersList(initialUsersList);
      }
    }
  }, [isOpen, initialUsersList]);

  if (!isOpen) return null;

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIdentifier.trim()) {
      setToastMessage({ text: 'يرجى إدخال بريد أو يوزر اللاعب المستهدف.', isError: true });
      return;
    }

    const pts = Number(grantPoints) || 0;
    const csh = Number(grantCash) || 0;

    const res = onGrantToUser(targetIdentifier.trim(), pts, csh);
    if (res.success) {
      soundManager.playExchange(soundEnabled);
      setToastMessage({ text: `تم إرسال الموارد بنجاح إلى المستخدم "${targetIdentifier}"!`, isError: false });
      setTargetIdentifier('');
    } else {
      setToastMessage({ text: res.error || 'لم يتم العثور على اللاعب بهذا البريد أو اليوزر.', isError: true });
    }

    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#FEF3C7] border-4 border-amber-400 rounded-3xl max-w-md w-full p-6 relative shadow-2xl animate-fade-in max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-amber-300">
          <div className="p-2.5 rounded-2xl bg-amber-400 text-slate-950 shadow">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">لوحة تحكم المشرف (STARK Admin)</h3>
            <span className="text-xs text-amber-800 font-bold font-mono">jafarmhmd04@gmail.com</span>
          </div>
        </div>

        {/* Sub Tabs */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            onClick={() => setActiveSubTab('grant')}
            className={`py-2 rounded-2xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeSubTab === 'grant'
                ? 'bg-amber-500 text-slate-950 shadow-md border-2 border-amber-600'
                : 'bg-white text-amber-900 hover:bg-amber-100 border-2 border-amber-300'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>منح موارد للاعب</span>
          </button>
          <button
            onClick={() => setActiveSubTab('users')}
            className={`py-2 rounded-2xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeSubTab === 'users'
                ? 'bg-amber-500 text-slate-950 shadow-md border-2 border-amber-600'
                : 'bg-white text-amber-900 hover:bg-amber-100 border-2 border-amber-300'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>المستخدمون ({liveUsersList.length})</span>
          </button>
        </div>

        {toastMessage && (
          <div className={`mb-4 p-2.5 rounded-2xl text-xs text-center font-black flex items-center justify-center gap-1.5 shadow ${
            toastMessage.isError ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
          }`}>
            {!toastMessage.isError && <Check className="w-4 h-4" />}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {activeSubTab === 'grant' ? (
          <form onSubmit={handleGrantSubmit} className="space-y-4 overflow-y-auto flex-1">
            <p className="text-xs font-bold text-amber-900 mb-1">أدخل بريد أو يوزر اللاعب المستهدف مع الكمية (من 1 إلى لا نهائي):</p>

            <div>
              <label className="block text-xs font-black text-amber-950 mb-1">بريد أو يوزر اللاعب</label>
              <input
                type="text"
                required
                value={targetIdentifier}
                onChange={e => setTargetIdentifier(e.target.value)}
                placeholder="أدخل البريد أو اليوزر (مثال: stark_hero)"
                className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-3 py-2 text-xs text-slate-900 font-bold outline-none shadow-inner"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-amber-950 mb-1 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-600" /> نقاط
                </label>
                <input
                  type="number"
                  value={grantPoints}
                  onChange={e => setGrantPoints(e.target.value)}
                  className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-3 py-2 text-xs text-slate-900 font-mono font-bold outline-none shadow-inner"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-amber-950 mb-1 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> كاش ($)
                </label>
                <input
                  type="number"
                  value={grantCash}
                  onChange={e => setGrantCash(e.target.value)}
                  className="w-full bg-white border-2 border-amber-300 focus:border-amber-500 rounded-2xl px-3 py-2 text-xs text-slate-900 font-mono font-bold outline-none shadow-inner"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg cursor-pointer flex items-center justify-center gap-2 mt-4 border-2 border-amber-600"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الموارد للاعب المستهدف</span>
            </button>
          </form>
        ) : (
          <div className="space-y-3 overflow-y-auto flex-1">
            <div className="flex items-center justify-between text-xs text-amber-900 font-bold mb-1">
              <span className="flex items-center gap-1">
                <Database className="w-3.5 h-3.5 text-amber-600" />
                سجل حسابات اللاعبين (مباشر من الذاكرة)
              </span>
            </div>

            {liveUsersList.length === 0 ? (
              <div className="p-6 text-center text-amber-800 font-bold text-xs bg-white/60 rounded-2xl border-2 border-amber-300">
                لا توجد حسابات مسجلة حالياً.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {liveUsersList.map((user, idx) => (
                  <div key={idx} className="bg-white border-2 border-amber-300 rounded-2xl p-3 flex flex-col gap-1 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">{user.name}</span>
                      <button
                        onClick={() => setTargetIdentifier(user.username)}
                        className="text-[10px] font-mono font-black px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer shadow-sm"
                      >
                        @{user.username} (تحديد)
                      </button>
                    </div>
                    <div className="text-[11px] text-amber-800 font-mono font-bold">{user.email}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

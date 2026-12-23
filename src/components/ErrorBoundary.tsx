import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-[100dvh] bg-[#FEF3C7] flex items-center justify-center p-4"
        >
          <div className="bg-white border-4 border-amber-400 rounded-3xl max-w-sm w-full p-6 text-center shadow-xl">
            <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
            <h2 className="text-base font-black text-slate-900 mb-1">
              حدث خطأ غير متوقع
            </h2>
            <p className="text-xs font-bold text-slate-600 mb-4">
              لا تقلق، بياناتك محفوظة. اضغط لإعادة تحميل اللعبة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة تحميل</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

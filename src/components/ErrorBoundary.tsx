import React, { Component, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Անսպասելի սխալ է տեղի ունեցել',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('HayChat ErrorBoundary:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      let friendly = 'Կարող է լինել ժամանակավոր կապի կամ հասանելիության խնդիր։ Խնդրում ենք թարմացնել էջը։';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string' && parsed.error.toLowerCase().includes('quota')) {
          friendly = 'Firestore-ի օրական սահմանաչափը սպառվել է։ Այն կվերականգնվի վաղը։';
        }
      } catch {
        // Non-JSON error message; keep friendly fallback
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] px-4">
          <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-[#111827] mb-2">Չհաջողվեց բեռնել էջը</h1>
            <p className="text-sm text-[#5B6472] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Թարմացնել էջը</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

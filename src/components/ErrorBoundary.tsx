import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error.message, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-gradient-to-br from-[#F3E8FF] via-[#FAF5FF] to-[#E0F2FE]">
          <div className="lm-liquid-glass max-w-md w-full rounded-[28px] p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/70">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-[22px] font-bold text-[#1A142D]">
              Something went wrong
            </h1>
            <p className="text-[14px] leading-relaxed text-[#534B6D]">
              We encountered an unexpected security or session issue. Please return to the sign-in screen and try again.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="lm-gradient-cta inline-flex items-center justify-center gap-2 min-h-[46px] rounded-2xl px-6 py-2.5 text-[14px] font-semibold cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Return to Login</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React from 'react';
import { isDynamicImportError } from '../lib/lazyWithRetry';

interface State {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '', isChunkError: false };

  static getDerivedStateFromError(error: Error): State {
    const isChunkError = isDynamicImportError(error);
    return {
      hasError: true,
      isChunkError,
      message: isChunkError
        ? 'This section could not load right now due to a brief connection drop or recent update. Please refresh to continue.'
        : error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 uc-bg-canvas">
          <div className="max-w-md w-full uc-surface rounded-2xl p-8 text-center shadow-sm">
            <h2 className="text-xl font-bold mb-2">
              {this.state.isChunkError ? 'Page Refresh Needed' : 'Something went wrong'}
            </h2>
            <p className="text-sm uc-text-muted mb-6 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl uc-btn-primary text-sm font-semibold transition-colors cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

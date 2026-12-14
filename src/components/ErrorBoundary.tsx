import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('HourBank ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing your studio.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Cloud sync permission check failed. Please sign out and sign back in, or check your connection.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Daily cloud database quota reached. It resets at midnight Pacific time.';
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F5F1] dark:bg-[#121110] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1B1A17] border border-[#E2DFD4] dark:border-[#2C2A24] rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
              Workspace Interrupted
            </h1>
            <p className="text-sm text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1C5A45] hover:bg-[#164A39] dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] text-white transition-colors"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

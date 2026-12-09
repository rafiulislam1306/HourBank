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
        <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] dark:bg-[#141311] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Workspace Interrupted
            </h1>
            <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors"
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

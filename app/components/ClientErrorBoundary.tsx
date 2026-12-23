'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export default class ClientErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // console.error('ClientErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
        // Return a visible error message for debugging
        return (
            <div className="fixed bottom-4 left-4 z-50 p-4 bg-red-900/90 text-white rounded-lg border border-red-500 shadow-xl backdrop-blur-md max-w-md text-xs font-mono">
                <p className="font-bold mb-1">Client Error Caught:</p>
                <p>{this.state.error?.message || 'Unknown error'}</p>
                <button 
                  onClick={() => this.setState({ hasError: false })}
                  className="mt-2 px-2 py-1 bg-white/10 hover:bg-white/20 rounded text-xs"
                >
                  Dismiss
                </button>
            </div>
        );
    }

    return this.props.children;
  }
}

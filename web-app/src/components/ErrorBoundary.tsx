import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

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
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred while rendering this view.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AyurSutra UI ErrorBoundary caught error:", error, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: "" });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex items-center justify-center p-6 font-sans">
        <div className="ayur-card max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-[#1b4332]">Something went wrong</h1>
          <p className="text-xs text-gray-600 leading-relaxed">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-bold shadow cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload AyurSutra</span>
          </button>
        </div>
      </div>
    );
  }
}

"use client";
import { copy } from "@/config/copy";


import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { Card } from "./Card";
import { PageMotion } from "./PageMotion";

interface Props {
  children?: ReactNode;
  moduleName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class FeatureErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[FeatureErrorBoundary:${this.props.moduleName || "Unknown"}] Uncaught error:`, error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <PageMotion className="flex h-full min-h-[400px] items-center justify-center p-6">
          <Card className="flex max-w-md flex-col items-center p-8 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-status-danger/10">
              <AlertTriangle className="h-6 w-6 text-status-danger-text" />
            </div>

            <h2 className="mb-2 text-lg font-semibold text-text-1">
              {copy.featureErrorBoundaryFailedToLoad}{this.props.moduleName ? `${this.props.moduleName} module` : "module"}
            </h2>

            <p className="mb-6 text-sm text-text-3">
              {copy.featureErrorBoundaryAnUnexpectedErrorOccurredWhileRenderingThisView}</p>

            {process.env.NODE_ENV === "development" && this.state.error && (
              <div className="mb-6 max-h-32 w-full overflow-y-auto rounded-md bg-surface-inset p-3 text-left text-xs text-status-danger-text">
                <code>{this.state.error.message}</code>
              </div>
            )}

            <Button onClick={this.handleReset} variant="outline" className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              {copy.featureErrorBoundaryTryAgain}</Button>
          </Card>
        </PageMotion>
      );
    }

    return this.props.children;
  }
}

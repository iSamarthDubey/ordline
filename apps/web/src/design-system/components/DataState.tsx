"use client";
import { copy } from "@/config/copy";


import type { ReactNode } from "react";
import { AlertBanner } from "./AlertBanner";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { VStack } from "../layout";
import { getDataStatus } from "./data-status";

export type DataStateProps = {
  label: string;
  loading: boolean;
  failed: boolean;
  errorDescription?: string;
  hasData: boolean;
  empty?: boolean;
  retrying?: boolean;
  onRetry?: () => void;
  loadingContent: ReactNode;
  emptyTitle: string;
  emptyIcon?: ReactNode;
  emptyDescription?: string;
  children: ReactNode;
};

/** Keeps unavailable data distinct from a successful empty result. Cached data
 * remains visible when a background refresh fails. Features own the request. */
export function DataState({ label, loading, failed, errorDescription, hasData, empty = false,
  retrying = false, onRetry, loadingContent, emptyIcon, emptyTitle, emptyDescription, children }: DataStateProps) {
  const status = getDataStatus({ loading, failed, hasData, empty });
  if (status === "loading") {
    return <div role="status" aria-label={copy.dataStateLoading(label)} aria-busy="true">{loadingContent}</div>;
  }
  if (status === "error") {
    return <div role="alert"><EmptyState title={copy.dataStateUnableToLoad(label)} description={errorDescription || copy.dataStateTryAgainToFetchTheLatestData}
      action={onRetry && <Button variant="secondary" loading={retrying} onClick={onRetry}>{copy.dataStateRetry}{label}</Button>} />
    </div>;
  }
  if (status === "unavailable") {
    return <EmptyState title={copy.dataStateNoAvailable(label)} description={copy.dataStateTheServerDidNotReturnDataForThis}
      action={onRetry && <Button variant="secondary" loading={retrying} onClick={onRetry}>{copy.dataStateRetry}{label}</Button>} />;
  }
  return <VStack gap={4}>
    {failed && <AlertBanner variant="warning">
      <VStack gap={2}>
        <span>{copy.dataStateCouldNotRefresh}{label}{copy.dataStateShowingTheLastAvailableData}</span>
        {onRetry && <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>{copy.dataStateRetry}{label}</Button>}
      </VStack>
    </AlertBanner>}
    {status === "empty" ? <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} /> : children}
  </VStack>;
}

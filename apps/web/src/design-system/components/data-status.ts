export type DataStatus = "loading" | "error" | "unavailable" | "empty" | "ready";

/** A failed fetch must never masquerade as a successful empty result. */
export function getDataStatus({ loading, failed, hasData, empty = false }: {
  loading: boolean; failed: boolean; hasData: boolean; empty?: boolean;
}): DataStatus {
  if (!hasData) return loading ? "loading" : failed ? "error" : "unavailable";
  return empty ? "empty" : "ready";
}

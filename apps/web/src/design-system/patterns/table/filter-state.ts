/** Saved preferences cannot reintroduce retired filter keys. Explicit entry
 * filters take precedence so an inbox link never silently restores old context. */
export function restoreTableFilters<T extends Record<string, string>>(defaults: T, saved: unknown, entry?: Partial<T>): T {
  const result = { ...defaults };
  for (const source of [saved, entry]) {
    if (!source || typeof source !== "object") continue;
    for (const key of Object.keys(defaults)) {
      const value = (source as Record<string, unknown>)[key];
      if (typeof value === "string") result[key as keyof T] = value as T[keyof T];
    }
  }
  return result;
}

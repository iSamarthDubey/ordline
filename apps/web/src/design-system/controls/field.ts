export function fieldDescription(external: string | undefined, id: string, description?: string, error?: string) {
  return [external, description ? `${id}-desc` : undefined, error ? `${id}-err` : undefined].filter(Boolean).join(" ") || undefined;
}

export const assistantPanelLimits = { min: 320, max: 800 } as const;
export function assistantPanelWidth(value: number | null, viewportWidth: number) {
  const preferred = value ?? Math.min(480, viewportWidth / 3);
  const maximum = Math.min(assistantPanelLimits.max, Math.max(assistantPanelLimits.min, viewportWidth * 0.5));
  return Math.max(assistantPanelLimits.min, Math.min(Number.isFinite(preferred) ? preferred : assistantPanelLimits.min, maximum));
}

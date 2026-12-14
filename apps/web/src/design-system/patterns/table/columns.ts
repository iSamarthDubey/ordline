export function visibleTableColumns(keys: readonly string[], stored: Record<string, boolean>): Record<string, boolean> {
  const result = Object.fromEntries(keys.map((key) => [key, stored[key] !== false]));
  if (keys.length > 0 && !Object.values(result).some(Boolean)) result[keys[0]] = true;
  return result;
}

export function canToggleTableColumn(keys: readonly string[], visible: Record<string, boolean>, key: string) {
  return keys.includes(key) && (visible[key] === false || keys.filter((item) => visible[item] !== false).length > 1);
}

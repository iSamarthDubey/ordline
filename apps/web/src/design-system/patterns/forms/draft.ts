/** Compare immutable form values, independent of object property insertion order. */
export function sameDraft(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length) return false;
  if (!Array.isArray(left) && (Object.prototype.toString.call(left) !== "[object Object]" ||
    Object.prototype.toString.call(right) !== "[object Object]")) return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every((key) => Object.hasOwn(right, key) &&
    sameDraft((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

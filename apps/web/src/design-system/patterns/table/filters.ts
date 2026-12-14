/** A filter form can contain edits while the table still shows applied results. */
export function filtersChanged(draft: Record<string, string>, applied: Record<string, string>): boolean {
  return [...new Set([...Object.keys(draft), ...Object.keys(applied)])]
    .some((key) => (draft[key] ?? "") !== (applied[key] ?? ""));
}

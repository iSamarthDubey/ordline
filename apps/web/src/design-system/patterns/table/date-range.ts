export type CalendarDateRange = { startDate: string; endDate: string };
export type DateRangeIssue = { field: keyof CalendarDateRange; reason: "invalidDate" | "reversed" };

/** Calendar dates retain their day regardless of the browser's timezone. */
export function parseCalendarDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

export function dateRangeIssue({ startDate, endDate }: CalendarDateRange): DateRangeIssue | null {
  if (startDate && !parseCalendarDate(startDate)) return { field: "startDate", reason: "invalidDate" };
  if (endDate && !parseCalendarDate(endDate)) return { field: "endDate", reason: "invalidDate" };
  if (startDate && endDate && startDate > endDate) return { field: "endDate", reason: "reversed" };
  return null;
}

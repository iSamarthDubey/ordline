import { parseCalendarDate } from "./date-range";

export const tableFilterCopy = {
  fields: {
    status: "Status",
    department: "Department",
    role: "Role",
    action: "Action",
    resource: "Resource",
    notificationStatus: "Read Status",
    organization: "Organization",
  },
  all: {
    status: "All Statuses",
    department: "All Departments",
    role: "All Roles",
    action: "All Actions",
    resource: "All Resources",
    notificationStatus: "All Notifications",
    organization: "All Organizations",
  },
  dateRange: "Date Range",
  allDates: "All Dates",
  fromDate: "From Date",
  toDate: "To Date",
  clearDates: "Clear Dates",
  done: "Done",
  invalidDate: "Enter a valid date.",
  invalidDateRange: "From Date must be on or before To Date.",
  selectOrganization: "Select an Organization",
} as const;

export type TableFilterField = keyof typeof tableFilterCopy.fields;

function calendarDate(value: string, includeYear: boolean) {
  const date = parseCalendarDate(value);
  if (!date) return value;
  return date.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export function dateRangeLabel(startDate: string, endDate: string) {
  if (!startDate && !endDate) return tableFilterCopy.allDates;
  if (!endDate) return `From ${calendarDate(startDate, true)}`;
  if (!startDate) return `Until ${calendarDate(endDate, true)}`;
  if (startDate === endDate) return calendarDate(startDate, true);
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  return `${calendarDate(startDate, !sameYear)} – ${calendarDate(endDate, true)}`;
}

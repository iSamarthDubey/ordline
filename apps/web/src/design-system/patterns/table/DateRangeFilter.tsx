"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/Button";
import { DateInput } from "../../components/DateInput";
import { Popover } from "../../components/Popover";
import { Grid, HStack, VStack } from "../../layout";
import { Heading } from "../../typography";
import { dateRangeLabel, tableFilterCopy } from "./filter-copy";
import { dateRangeIssue, parseCalendarDate, type CalendarDateRange } from "./date-range";

export type DateRangeFilterValue = CalendarDateRange & {
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};

export function DateRangeFilter({ startDate, endDate, onStartDateChange, onEndDateChange, form, disabled = false, errorId }: DateRangeFilterValue & {
  form: string; disabled?: boolean; errorId?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = dateRangeLabel(startDate, endDate);
  const issue = dateRangeIssue({ startDate, endDate });
  const description = issue ? errorId : undefined;
  return <div data-toolbar-date-range><Popover open={open} onOpenChange={setOpen} label={tableFilterCopy.dateRange} className="w-96" trigger={
    <Button variant="secondary" size="sm" className="w-full min-w-0" title={label} disabled={disabled}
      aria-label={`${tableFilterCopy.dateRange}: ${label}`} aria-invalid={!!issue} aria-describedby={description}
      icon={<CalendarDays aria-hidden="true" />} iconRight={<ChevronDown aria-hidden="true" />}>
      <span className="min-w-0 truncate">{label}</span>
    </Button>
  }>
    <VStack gap={3}>
      <Heading level={3} variant="h3">{tableFilterCopy.dateRange}</Heading>
      <Grid columns={2} gap={3}>
        <DateInput label={tableFilterCopy.fromDate} size="sm" form={form} disabled={disabled}
          max={parseCalendarDate(endDate) ? endDate : undefined}
          aria-invalid={issue?.field === "startDate"} aria-describedby={issue?.field === "startDate" ? description : undefined}
          value={startDate} onChange={(event) => onStartDateChange(event.target.value)} />
        <DateInput label={tableFilterCopy.toDate} size="sm" form={form} disabled={disabled}
          min={parseCalendarDate(startDate) ? startDate : undefined}
          aria-invalid={issue?.field === "endDate"} aria-describedby={issue?.field === "endDate" ? description : undefined}
          value={endDate} onChange={(event) => onEndDateChange(event.target.value)} />
      </Grid>
      <HStack justify="end" gap={2}>
        <Button variant="ghost" size="sm" disabled={disabled || (!startDate && !endDate)}
          onClick={() => { onStartDateChange(""); onEndDateChange(""); }}>{tableFilterCopy.clearDates}</Button>
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>{tableFilterCopy.done}</Button>
      </HStack>
    </VStack>
  </Popover></div>;
}

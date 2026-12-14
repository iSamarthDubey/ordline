"use client";

import { Select, type SelectProps } from "../../components/Select";
import { tableFilterCopy, type TableFilterField } from "./filter-copy";

export type TableFilterSelectProps = Omit<SelectProps, "label" | "size" | "className" | "aria-label"> & {
  field: TableFilterField;
  allValue?: string;
};

/** Compact record filters share label placement and control geometry. */
export function TableFilterSelect({ field, allValue, options, ...props }: TableFilterSelectProps) {
  const choices = allValue === undefined ? (options ?? []) : [
    { value: allValue, label: tableFilterCopy.all[field] },
    ...(options ?? []),
  ];
  return <Select {...props} aria-label={tableFilterCopy.fields[field]} options={choices} size="sm" />;
}

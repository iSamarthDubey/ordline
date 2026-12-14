"use client";
import { forwardRef } from "react";
import { Input, type InputProps } from "./Input";
export type DateInputProps = Omit<InputProps, "type"> & { type?: "date" | "datetime-local" | "time" | "month" | "week" };
export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(({ type = "date", ...props }, ref) =>
  <Input {...props} ref={ref} type={type} />);
DateInput.displayName = "DateInput";

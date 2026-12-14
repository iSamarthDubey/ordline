"use client";
import { forwardRef } from "react";
import { Button, AlertBanner } from "../../components";
import { VStack } from "../../layout";
export type FormErrorItem = { key: string; label: string; message: string };
export const FormErrorSummary = forwardRef<HTMLDivElement, { errors?: readonly FormErrorItem[]; message?: string | null; onSelect?: (key: string) => void }>(
  ({ errors = [], message, onSelect }, ref) => errors.length || message ? <div ref={ref} tabIndex={-1} role="alert" aria-label="Form could not be saved">
    <AlertBanner variant="danger"><VStack gap={2}>
      <p>{message ?? "Review the following fields before saving."}</p>
      {errors.map((error) => onSelect ? <Button key={error.key} variant="ghost" size="sm" onClick={() => onSelect(error.key)}>
        {error.label}: {error.message}
      </Button> : <p key={error.key}>{error.label}: {error.message}</p>)}
    </VStack></AlertBanner>
  </div> : null,
);
FormErrorSummary.displayName = "FormErrorSummary";

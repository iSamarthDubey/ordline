"use client";

import { type ReactNode, type FormEvent, useId } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";

/* ─────────────────────────────────────────────────────────────
   FormModal — Vritti Design System

   Combines Modal + form + submit/cancel into one consistent
   pattern. Replaces the per-feature variations of modal forms.

   Usage:
     <FormModal
       open={isOpen}
       onClose={close}
       title="Create Shift Template"
       description="Define working hours for a shift."
       loading={submitting}
       onSubmit={handleSubmit}
       submitLabel="Create"
     >
       <FormField label="Name" required>
         <Input value={form.name} onChange={...} />
       </FormField>
     </FormModal>
   ───────────────────────────────────────────────────────────── */

type FormModalProps = {
  /** Whether the modal is open */
  open: boolean;
  /** Close handler */
  onClose: () => void;
  /** Modal title */
  title: string;
  /** Modal description */
  description?: string;
  /** Form submit handler */
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  /** Submit button label (default: "Save") */
  submitLabel?: string;
  /** Cancel button label (default: "Cancel") */
  cancelLabel?: string;
  /** Show loading spinner on submit button */
  loading?: boolean;
  /** Disable submit button */
  submitDisabled?: boolean;
  /** Submit button variant */
  submitVariant?: "primary" | "brand" | "danger";
  /** Max width class (default: "max-w-lg") */
  maxWidth?: string;
  /** Form fields */
  children: ReactNode;
};

/**
 * Modal with built-in form, submit, and cancel — Vritti Design System.
 *
 * Enforces consistent modal-form layout: header → scrollable body → sticky footer.
 */
export function FormModal({
  open,
  onClose,
  title,
  description,
  onSubmit,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  loading = false,
  submitDisabled = false,
  submitVariant = "primary",
  maxWidth = "max-w-lg",
  children,
}: FormModalProps) {
  const formId = useId();
  return (
    <Modal
      busy={loading}
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      maxWidth={maxWidth}
      bodyClassName="overflow-y-auto px-6 py-4"
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={submitVariant}
            size="sm"
            loading={loading}
            disabled={submitDisabled}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (loading || submitDisabled) return;
          onSubmit(e);
        }}
        className="space-y-4"
      >
        <fieldset disabled={loading} className="min-w-0 space-y-4">
          {children}
        </fieldset>
      </form>
    </Modal>
  );
}

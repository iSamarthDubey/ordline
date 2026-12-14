"use client";

import { useState } from "react";
import { FormModal, Textarea } from "@/design-system";

/** A reason-bearing mutation keeps its draft visible when the server rejects it. */
export function ChangeReasonDialog({ title, description, submitLabel, danger = false, pending, error, onClose, onSubmit }: {
  title: string; description: string; submitLabel: string; danger?: boolean;
  pending: boolean; error?: string | null;
  onClose: () => void; onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return <FormModal open title={title} description={description} onClose={onClose}
    loading={pending} submitDisabled={!reason.trim()} submitLabel={submitLabel}
    submitVariant={danger ? "danger" : "primary"} onSubmit={(e) => {
      e.preventDefault();
      onSubmit(reason.trim());
    }}>
    <Textarea label="Change reason" required maxLength={1000} value={reason}
      error={error ?? undefined}
      onChange={(event) => setReason(event.target.value)}
      description="Recorded with this action. Include only information needed to explain the change." />
  </FormModal>;
}

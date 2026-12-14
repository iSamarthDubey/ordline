"use client";
import { useId, type ReactElement, cloneElement, type ReactNode } from "react";
import { FieldFrame } from "@/design-system/controls/FieldFrame";
import { fieldDescription } from "@/design-system/controls/field";
import { Grid, VStack } from "@/design-system/layout";
import { Heading, Text } from "@/design-system/typography";
export type FieldControlProps = { id?: string; required?: boolean; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" };
export type FormFieldProps = {
  label: string; required?: boolean; description?: string; error?: string; className?: string;
  children: ReactElement<FieldControlProps> | ((props: FieldControlProps) => ReactNode);
};
/** Wrap one control, or use the render function to explicitly pass the association props. */
export function FormField({ label, required = false, description, error, children, className }: FormFieldProps) {
  const autoId = useId();
  const existing = typeof children === "function" ? undefined : children.props;
  const id = existing?.id ?? autoId;
  const props: FieldControlProps = { id, required: required || existing?.required,
    "aria-describedby": fieldDescription(existing?.["aria-describedby"], id, description, error),
    "aria-invalid": error ? true : existing?.["aria-invalid"] };
  return <FieldFrame id={id} label={label} description={description} error={error} className={className}>
    {typeof children === "function" ? children(props) : cloneElement(children, props)}
  </FieldFrame>;
}
export function FormRow({ children, columns = 2, className }: { children: ReactNode; columns?: 2 | 3 | 4; className?: string }) {
  return <Grid columns={{ base: 1, sm: columns }} gap={4} className={className}>{children}</Grid>;
}
export function FormSection({ title, description, children, className }: { title: string; description?: string; children: ReactNode; className?: string }) {
  return <VStack gap={4} className={className}><VStack gap={1}><Heading level={3}>{title}</Heading>
    {description && <Text variant="caption" tone="muted">{description}</Text>}</VStack><VStack gap={4}>{children}</VStack></VStack>;
}

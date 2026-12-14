/**
 * UI Component Library — barrel export.
 *
 * Import from here for convenience:
 *   import { Button, Input, Select, Badge, Modal, Card } from "@/design-system";
 */

// ── Primitives ──
export { Button } from "./Button";
export { CommandOption } from "./CommandOption";
export { ButtonLink } from "./ButtonLink";
export { DataState } from "./DataState";
export type { DataStateProps } from "./DataState";
export { DataTable } from "./DataTable";
export type { DataColumn, DataTableProps } from "./DataTable";
export type { ButtonVariant, ButtonSize } from "./Button";

export { IconButton } from "./IconButton";
export type { IconButtonVariant, IconButtonSize } from "./IconButton";

export { Input } from "./Input";

export { Select } from "./Select";

export { Textarea } from "./TextArea";

export { DateInput } from "./DateInput";

export { Checkbox } from "./Checkbox";
export { MultiSelect } from "./MultiSelect";
export type { CheckboxSize } from "./Checkbox";

export { ToggleChip } from "./ToggleChip";

export { SelectableCard } from "./SelectableCard";

export { ClickableCell } from "./ClickableCell";

export { FileUploadTrigger } from "./FileUploadTrigger";

export { AddCard } from "./AddCard";

// ── Display ──
export { Badge, StatusBadge } from "./Badge";
export type { BadgeVariant } from "./Badge";

export { CodeBadge } from "./CodeBadge";
export { FeatureErrorBoundary } from "./FeatureErrorBoundary";

export { StatCard } from "./StatCard";
export { MetricStrip } from "./MetricStrip";
export type { MetricTone } from "./MetricStrip";

export { DetailField, DetailGrid } from "./DetailField";

// ── Containers ──
export { Card, CardHeader } from "./Card";

export { Modal } from "./Modal";

export { FormModal } from "./FormModal";

export { EmptyState } from "./EmptyState";
export { ConfirmDialog } from "./ConfirmDialog";
export { FullscreenDialog } from "./FullscreenDialog";

// ── Form Layout ──
export { FormField, FormRow, FormSection } from "./FormField";

// ── Page Layout ──
export { PageMotion, PageMotionItem, FadeIn } from "./PageMotion";
export { PageHeader } from "./PageHeader";
export { Section } from "./Section";
export { SectionHeader } from "./SectionHeader";
export { ContentGrid } from "./ContentGrid";

// ── Feedback ──
export { AlertBanner } from "./AlertBanner";

export {
  Skeleton,
  StatCardSkeleton,
  StatCardGridSkeleton,
  TableSkeleton,
  ChartSkeleton,
} from "./Skeleton";

// ── Navigation ──
export { TabGroup } from "./TabGroup";
export type { TabDef } from "./TabGroup";
export { FilterBar } from "./FilterBar";
export { Switch } from "./Switch";
export { RadioGroup } from "./RadioGroup";
export { Tooltip, TooltipProvider } from "./Tooltip";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./Tabs";
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "./Accordion";
export { Separator } from "./Separator";
export { Progress } from "./Progress";
export { Avatar } from "./Avatar";
export { Sheet } from "./Sheet";
export { Popover } from "./Popover";
export * from "./dropdown-menu";
export type { InputProps } from "./Input";
export type { SelectProps } from "./Select";
export type { TextareaProps } from "./TextArea";
export type { DateInputProps } from "./DateInput";
export type { MultiSelectProps, Option } from "./MultiSelect";
export type { SwitchProps } from "./Switch";
export type { RadioGroupProps } from "./RadioGroup";
export type { ProgressProps } from "./Progress";
export type { FormFieldProps, FieldControlProps } from "./FormField";
export type { SheetProps } from "./Sheet";
export type { PopoverProps } from "./Popover";
export type { ConfirmDialogProps } from "./ConfirmDialog";
export type { CardProps } from "./Card";
export { RadioCard } from "./RadioCard";

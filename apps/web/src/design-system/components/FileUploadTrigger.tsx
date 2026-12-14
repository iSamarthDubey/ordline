"use client";

import { useRef, type ReactNode, type ChangeEvent } from "react";
import { cn } from "@/lib/utils";

type FileUploadTriggerProps = {
  /** Accepted file types (e.g., "image/jpeg,image/png" or ".csv") */
  accept: string;
  /** Called when a file is selected */
  onFileSelect: (file: File) => void;
  /** Whether the trigger is disabled */
  disabled?: boolean;
  /** Visual trigger element (button, card, etc.) */
  children: ReactNode;
  /** Additional class on the wrapper */
  className?: string;
};

/**
 * FileUploadTrigger — Vritti Design System.
 *
 * Wraps a visual trigger (button, card, icon) with a hidden file input.
 * Replaces the pattern of hidden `<input type="file">` + separate trigger button.
 *
 * Usage:
 *   <FileUploadTrigger accept=".csv" onFileSelect={handleFile}>
 *     <Button>Upload CSV</Button>
 *   </FileUploadTrigger>
 *
 *   <FileUploadTrigger accept="image/*" onFileSelect={handleAvatar}>
 *     <IconButton icon={<Upload />} label="Upload avatar" />
 *   </FileUploadTrigger>
 */
export function FileUploadTrigger({
  accept,
  onFileSelect,
  disabled = false,
  children,
  className,
}: FileUploadTriggerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    // Reset so the same file can be re-selected
    e.target.value = "";
  };

  return (
    <div
      className={cn("inline-flex", className)}
      onClick={handleClick}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-disabled={disabled}
    >
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        disabled={disabled}
        className="hidden"
        tabIndex={-1}
      />
    </div>
  );
}

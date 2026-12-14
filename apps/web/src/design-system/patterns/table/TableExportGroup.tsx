"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/design-system/components";

interface TableExportGroupProps {
  onExportCsv?: () => void;
  onExportXlsx?: () => void;
  onExportPdf?: () => void;
  disabled?: boolean;
  isExportingCsv?: boolean;
  isExportingXlsx?: boolean;
  isExportingPdf?: boolean;
  className?: string;
  scopeLabel?: string;
}

export function TableExportGroup({
  onExportCsv,
  onExportXlsx,
  onExportPdf,
  disabled = false,
  isExportingCsv = false,
  isExportingXlsx = false,
  isExportingPdf = false,
  className = "",
  scopeLabel,
}: TableExportGroupProps) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="sm"
            disabled={disabled} loading={isExportingCsv || isExportingXlsx || isExportingPdf}
            aria-label={`Export ${scopeLabel ?? "records"}`} icon={<Download className="h-4 w-4" />}>Export</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onExportCsv && <DropdownMenuItem disabled={disabled || isExportingCsv} onSelect={onExportCsv}>
            <Download className="mr-2 h-4 w-4" /> CSV
          </DropdownMenuItem>}
          {onExportXlsx && <DropdownMenuItem disabled={disabled || isExportingXlsx} onSelect={onExportXlsx}>
            <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel
          </DropdownMenuItem>}
          {onExportPdf && <DropdownMenuItem disabled={disabled || isExportingPdf} onSelect={onExportPdf}>
            <FileText className="mr-2 h-4 w-4" /> PDF
          </DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

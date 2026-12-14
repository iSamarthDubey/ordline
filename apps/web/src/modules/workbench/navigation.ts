import {
  Calculator,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  ReceiptText,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { workbenchCopy } from "@/config/workbench-copy";

export type NavRoute = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  title: string;
  placement: "primary" | "footer";
  routes: NavRoute[];
};

export const workbenchNavigation: NavGroup[] = [
  {
    title: workbenchCopy.navGroupOperations,
    placement: "primary",
    routes: [
      { href: "/", label: workbenchCopy.navOverview, icon: LayoutDashboard },
      { href: "/ingestion", label: workbenchCopy.navIngestion, icon: FileUp },
      { href: "/vouchers", label: workbenchCopy.navVouchers, icon: ReceiptText },
    ],
  },
  {
    title: workbenchCopy.navGroupCompliance,
    placement: "primary",
    routes: [
      { href: "/gst", label: workbenchCopy.navGst, icon: FileSpreadsheet },
      { href: "/tds", label: workbenchCopy.navTds, icon: Calculator },
      { href: "/tax-audit", label: workbenchCopy.navTaxAudit, icon: ShieldCheck },
    ],
  },
  {
    title: workbenchCopy.navGroupSystem,
    placement: "primary",
    routes: [{ href: "/settings", label: workbenchCopy.navAppearance, icon: Settings }],
  },
];

import { SettingsView } from "@/modules/workbench/components/SettingsView";
import { WorkbenchShell } from "@/modules/workbench/components/WorkbenchShell";

export default function SettingsPage() {
  return (
    <WorkbenchShell>
      <SettingsView />
    </WorkbenchShell>
  );
}

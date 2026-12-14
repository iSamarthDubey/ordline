import { OverviewView } from "@/modules/workbench/components/OverviewView";
import { WorkbenchShell } from "@/modules/workbench/components/WorkbenchShell";

export default function HomePage() {
  return (
    <WorkbenchShell>
      <OverviewView />
    </WorkbenchShell>
  );
}

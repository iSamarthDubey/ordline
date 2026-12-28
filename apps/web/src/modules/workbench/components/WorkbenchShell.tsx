"use client";

import { Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Sparkles, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  Badge,
  Box,
  Button,
  FormField,
  FormModal,
  HStack,
  IconButton,
  Input,
  Select,
  Sheet,
  Stack,
} from "@/design-system";
import { Brand } from "@/design-system/Brand";
import { NavigationControl, NavigationList } from "@/design-system/patterns/navigation/Navigation";
import { ShellHeader, ShellLayout, shellStyles } from "@/design-system/patterns/navigation/ShellLayout";
import { useShellNavigation } from "@/design-system/patterns/navigation/useShellNavigation";
import { createClient } from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { CopilotDrawer } from "@/modules/workbench/components/CopilotDrawer";
import { workbenchNavigation } from "@/modules/workbench/navigation";
import { useDesignSystemMode } from "@/ui/theme/provider";
import { Text } from "@/design-system";

function SidebarContent({
  pathname,
  expanded,
  onToggleExpand,
  mobile = false,
  onNavigate,
}: {
  pathname: string;
  expanded: boolean;
  onToggleExpand: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { mode, setMode } = useDesignSystemMode();
  const collapsed = !expanded && !mobile;
  const groups = workbenchNavigation.map((group) => ({
    label: group.title,
    placement: group.placement,
    items: group.routes.map(({ label, href, icon: Icon }) => ({
      label,
      href,
      icon: <Icon aria-hidden="true" />,
    })),
  }));

  const primaryGroups = mobile ? groups : groups.filter((g) => g.placement === "primary");

  return (
    <Stack className={mobile ? undefined : shellStyles.sidebar}>
      <Stack className={shellStyles.sidebarScroll}>
        <NavigationList
          groups={primaryGroups}
          pathname={pathname}
          root="/"
          collapsed={collapsed}
          onNavigate={onNavigate}
          renderLink={(href, content) => <Link href={href}>{content}</Link>}
        />
      </Stack>
      <Stack className={shellStyles.sidebarFooter}>
        <NavigationControl
          label={mode === "dark" ? workbenchCopy.themeLight : workbenchCopy.themeDark}
          icon={mode === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          collapsed={collapsed}
          onClick={() => setMode(mode === "dark" ? "light" : "dark")}
        />
        {!mobile && (
          <NavigationControl
            label={collapsed ? workbenchCopy.sidebarExpand : workbenchCopy.sidebarCollapse}
            icon={
              collapsed ? (
                <PanelLeftOpen aria-hidden="true" />
              ) : (
                <PanelLeftClose aria-hidden="true" />
              )
            }
            aria-expanded={expanded}
            collapsed={collapsed}
            onClick={onToggleExpand}
          />
        )}
      </Stack>
    </Stack>
  );
}

export function WorkbenchShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const navigation = useShellNavigation(pathname);
  const {
    clients,
    activeClientId,
    activeClient,
    setActiveClientId,
    period,
    setPeriod,
    financialYear,
    quarter,
    refreshClients,
  } = useClientWorkspace();

  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [clientName, setClientName] = useState("");
  const [tallyCompany, setTallyCompany] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [tan, setTan] = useState("");

  const handleCreateClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!clientName.trim() || !tallyCompany.trim()) return;
    setCreating(true);
    try {
      const created = await createClient({
        name: clientName.trim(),
        tally_company_name: tallyCompany.trim(),
        gstin: gstin.trim() || null,
        pan: pan.trim() || null,
        tan: tan.trim() || null,
      });
      await refreshClients();
      setActiveClientId(created.id);
      setClientName("");
      setTallyCompany("");
      setGstin("");
      setPan("");
      setTan("");
      setNewClientOpen(false);
      toast.success(workbenchCopy.clientCreatedToast);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : workbenchCopy.requestFailed);
    } finally {
      setCreating(false);
    }
  };

  const clientOptions = clients.map((c) => ({
    value: String(c.id),
    label: c.name,
  }));

  return (
    <ShellLayout
      collapsed={!sidebarExpanded}
      pathname={pathname}
      header={
        <ShellHeader
          leading={
            <HStack gap={2} align="center">
              <Stack className={shellStyles.mobileOnly}>
                <IconButton
                  label={workbenchCopy.menuOpen}
                  variant="outline"
                  icon={<Menu aria-hidden="true" />}
                  onClick={navigation.onOpen}
                />
              </Stack>
              <HStack gap={3} align="center">
                <Brand href="/" />
                <Box className={shellStyles.desktopOnly}>
                  <Stack gap={0}>
                    <Text variant="caption" tone="muted" className="ca-shell-brand-sub">
                      {workbenchCopy.shellBrandSubtitle}
                    </Text>
                  </Stack>
                </Box>
              </HStack>
            </HStack>
          }
          context={
            <HStack gap={2} align="center" className="ca-topbar-context">
              <Badge variant="neutral">{`${workbenchCopy.fyPrefix} ${financialYear} · ${quarter}`}</Badge>
              {activeClient ? (
                <Badge variant={activeClient.gstin ? "success" : "warning"} dot>
                  {activeClient.gstin ? `GSTIN ${activeClient.gstin}` : workbenchCopy.shellNoGstinBadge}
                </Badge>
              ) : (
                <Badge variant="warning" dot>
                  {workbenchCopy.clientSelectorPlaceholder}
                </Badge>
              )}
            </HStack>
          }
          search={
            <HStack gap={2} align="center" className="ca-header-bar">
              <Box className="ca-client-slot">
                <Select
                  size="sm"
                  aria-label={workbenchCopy.clientSelectorLabel}
                  placeholder={workbenchCopy.clientSelectorPlaceholder}
                  value={activeClientId !== null ? String(activeClientId) : ""}
                  options={clientOptions}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    setActiveClientId(Number.isFinite(val) && val > 0 ? val : null);
                  }}
                />
              </Box>
              <Box className="ca-period-slot">
                <Input
                  size="sm"
                  maxLength={7}
                  aria-label={workbenchCopy.periodGlobalLabel}
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  placeholder={workbenchCopy.periodPlaceholder}
                />
              </Box>
              <IconButton
                size="sm"
                variant="outline"
                label={workbenchCopy.createClientTitle}
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => setNewClientOpen(true)}
              />
            </HStack>
          }
          actions={
            <HStack gap={2} align="center">
              <Button
                size="sm"
                variant={copilotOpen ? "primary" : "secondary"}
                icon={<Sparkles size={14} aria-hidden="true" />}
                onClick={() => setCopilotOpen((prev) => !prev)}
              >
                {workbenchCopy.copilotToggle}
              </Button>
            </HStack>
          }
        />
      }
      sidebar={
        <SidebarContent
          pathname={pathname}
          expanded={sidebarExpanded}
          onToggleExpand={() => setSidebarExpanded((prev) => !prev)}
        />
      }
      dock={<CopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />}
      panel={
        <Sheet
          open={navigation.open}
          onClose={navigation.onClose}
          side="left"
          title={workbenchCopy.appName}
        >
          <SidebarContent
            pathname={pathname}
            expanded
            mobile
            onToggleExpand={() => undefined}
            onNavigate={navigation.onClose}
          />
        </Sheet>
      }
    >
      {children}

      <FormModal
        open={newClientOpen}
        onClose={() => setNewClientOpen(false)}
        title={workbenchCopy.createClientTitle}
        loading={creating}
        submitLabel={workbenchCopy.createClientAction}
        onSubmit={(event) => void handleCreateClient(event)}
      >
        <Stack gap={3}>
          <FormField label={workbenchCopy.clientNameLabel} required>
            <Input value={clientName} onChange={(e) => setClientName(e.target.value)} required />
          </FormField>
          <FormField label={workbenchCopy.clientTallyLabel} required>
            <Input
              value={tallyCompany}
              onChange={(e) => setTallyCompany(e.target.value)}
              required
            />
          </FormField>
          <FormField label={workbenchCopy.clientGstinLabel}>
            <Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
          </FormField>
          <FormField label={workbenchCopy.clientPanLabel}>
            <Input value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} />
          </FormField>
          <FormField label={workbenchCopy.clientTanInputLabel}>
            <Input value={tan} onChange={(e) => setTan(e.target.value.toUpperCase())} />
          </FormField>
        </Stack>
      </FormModal>
    </ShellLayout>
  );
}

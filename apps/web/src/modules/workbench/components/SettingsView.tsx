"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, Plus, RefreshCw, Save, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardHeader,
  CodeBadge,
  DataTable,
  EmptyState,
  FileUploadTrigger,
  FormField,
  Grid,
  HStack,
  Input,
  PageHeader,
  Stack,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
} from "@/design-system";
import {
  getKnowledgePackStatus,
  ingestStatutoryMarkdown,
  listTallyLedgers,
  syncKnowledgePack,
  syncTallyLedgers,
  updateClient,
  type SyncedLedgerItem,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";

type ClientDraft = {
  clientId: number;
  name: string;
  tally_company_name: string;
  gstin: string;
  pan: string;
  tan: string;
};

export function SettingsView() {
  const { activeClient, activeClientId, refreshClients } = useClientWorkspace();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<ClientDraft | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [actName, setActName] = useState("");
  const [markdownText, setMarkdownText] = useState("");
  const [ledgerName, setLedgerName] = useState("");
  const [ledgerGroup, setLedgerGroup] = useState("");
  const [ledgerGstin, setLedgerGstin] = useState("");
  const [ledgerTds, setLedgerTds] = useState("");
  const [packReleaseUrl, setPackReleaseUrl] = useState("");

  const packStatusQuery = useQuery({
    queryKey: ["knowledge-pack-status"],
    queryFn: getKnowledgePackStatus,
  });

  const syncPackMutation = useMutation({
    mutationFn: () => syncKnowledgePack(packReleaseUrl),
    onSuccess: async (summary) => {
      await queryClient.invalidateQueries({ queryKey: ["knowledge-pack-status"] });
      toast.success(
        `${workbenchCopy.packSyncedToast} (${summary.unique_processed} chunks, deactivated ${summary.deactivated})`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const ledgersQuery = useQuery({
    queryKey: ["tally-ledgers", activeClientId],
    queryFn: () => listTallyLedgers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const activeDraft: ClientDraft | null = activeClient
    ? draft?.clientId === activeClient.id
      ? draft
      : {
          clientId: activeClient.id,
          name: activeClient.name,
          tally_company_name: activeClient.tally_company_name,
          gstin: activeClient.gstin ?? "",
          pan: activeClient.pan ?? "",
          tan: activeClient.tan ?? "",
        }
    : null;

  const patchDraft = (patch: Partial<Omit<ClientDraft, "clientId">>) => {
    if (!activeDraft) return;
    setDraft({ ...activeDraft, ...patch });
  };

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!activeClient || !activeDraft) {
        throw new Error(workbenchCopy.noDataDescription);
      }
      return updateClient(activeClient.id, {
        name: activeDraft.name.trim(),
        tally_company_name: activeDraft.tally_company_name.trim(),
        gstin: activeDraft.gstin.trim() || null,
        pan: activeDraft.pan.trim() || null,
        tan: activeDraft.tan.trim() || null,
      });
    },
    onSuccess: async () => {
      setDraft(null);
      await refreshClients();
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.clientUpdatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const kbMutation = useMutation({
    mutationFn: () =>
      ingestStatutoryMarkdown({
        source_name: sourceName.trim(),
        act_name: actName.trim(),
        markdown_text: markdownText,
      }),
    onSuccess: () => {
      setSourceName("");
      setActName("");
      setMarkdownText("");
      toast.success(workbenchCopy.kbIngestedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleProfileSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeDraft?.name.trim() || !activeDraft.tally_company_name.trim()) return;
    updateMutation.mutate();
  };

  const handleKbFile = async (file: File) => {
    const content = await file.text();
    if (!sourceName.trim()) {
      setSourceName(file.name);
    }
    setMarkdownText(content);
  };

  const handleKbSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sourceName.trim() || !actName.trim() || !markdownText.trim()) return;
    kbMutation.mutate();
  };

  const syncLedgersMutation = useMutation({
    mutationFn: (ledgers: SyncedLedgerItem[]) =>
      syncTallyLedgers({ client_id: activeClientId!, ledgers }),
    onSuccess: async () => {
      setLedgerName("");
      setLedgerGroup("");
      setLedgerGstin("");
      setLedgerTds("");
      await queryClient.invalidateQueries({ queryKey: ["tally-ledgers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.ledgerSyncedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleLedgersFile = async (file: File) => {
    const raw = await file.text();
    let parsed: SyncedLedgerItem[];
    if (file.name.toLowerCase().endsWith(".json")) {
      const items = JSON.parse(raw) as SyncedLedgerItem[];
      parsed = Array.isArray(items) ? items : [];
    } else {
      parsed = parseCsvObjects(raw).map((r) => ({
        ledger_name: r.ledger_name || "",
        parent_group: r.parent_group || "Indirect Expenses",
        gstin: r.gstin || null,
        tds_section: r.tds_section || null,
      }));
    }
    const valid = parsed.filter((item) => item.ledger_name.trim());
    if (valid.length === 0) {
      throw new Error(workbenchCopy.noDataDescription);
    }
    await syncLedgersMutation.mutateAsync(valid);
  };

  const handleSingleLedgerSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ledgerName.trim() || !ledgerGroup.trim()) return;
    syncLedgersMutation.mutate([
      {
        ledger_name: ledgerName.trim(),
        parent_group: ledgerGroup.trim(),
        gstin: ledgerGstin.trim() || null,
        tds_section: ledgerTds.trim() || null,
      },
    ]);
  };

  return (
    <Stack gap={5}>
      <PageHeader title={workbenchCopy.appearanceTitle} subtitle={workbenchCopy.appearanceSubtitle} />

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">{workbenchCopy.settingsTabProfile}</TabsTrigger>
          <TabsTrigger value="ledgers">{workbenchCopy.settingsTabLedgers}</TabsTrigger>
          <TabsTrigger value="knowledge">{workbenchCopy.settingsTabKnowledge}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          {!activeDraft ? (
            <EmptyState
              title={workbenchCopy.noDataTitle}
              description={workbenchCopy.clientEmpty}
            />
          ) : (
            <Card>
              <CardHeader title={activeClient?.name ?? ""} subtitle={activeClient?.tally_company_name} />
              <form onSubmit={handleProfileSubmit}>
                <Stack gap={4}>
                  {updateMutation.error instanceof Error && (
                    <AlertBanner variant="danger">{updateMutation.error.message}</AlertBanner>
                  )}
                  <Grid columns={{ base: 1, sm: 2 }} gap={3}>
                    <FormField label={workbenchCopy.clientNameLabel} required>
                      <Input
                        value={activeDraft.name}
                        onChange={(e) => patchDraft({ name: e.target.value })}
                        required
                      />
                    </FormField>
                    <FormField label={workbenchCopy.clientTallyLabel} required>
                      <Input
                        value={activeDraft.tally_company_name}
                        onChange={(e) => patchDraft({ tally_company_name: e.target.value })}
                        required
                      />
                    </FormField>
                    <FormField label={workbenchCopy.clientGstinLabel}>
                      <Input
                        value={activeDraft.gstin}
                        onChange={(e) => patchDraft({ gstin: e.target.value.toUpperCase() })}
                      />
                    </FormField>
                    <FormField label={workbenchCopy.clientPanLabel}>
                      <Input
                        value={activeDraft.pan}
                        onChange={(e) => patchDraft({ pan: e.target.value.toUpperCase() })}
                      />
                    </FormField>
                    <FormField label={workbenchCopy.clientTanInputLabel}>
                      <Input
                        value={activeDraft.tan}
                        onChange={(e) => patchDraft({ tan: e.target.value.toUpperCase() })}
                      />
                    </FormField>
                  </Grid>
                  <HStack justify="end">
                    <Button
                      type="submit"
                      variant="primary"
                      icon={<Save size={16} aria-hidden="true" />}
                      loading={updateMutation.isPending}
                    >
                      {workbenchCopy.updateClientAction}
                    </Button>
                  </HStack>
                </Stack>
              </form>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="ledgers">
          {activeClientId === null ? (
            <EmptyState
              title={workbenchCopy.noDataTitle}
              description={workbenchCopy.clientEmpty}
            />
          ) : (
            <Stack gap={4}>
              <Card>
                <CardHeader
                  title={workbenchCopy.ledgersSectionTitle}
                  action={
                    <FileUploadTrigger
                      accept=".csv,.json,text/csv,application/json"
                      onFileSelect={(f) => {
                        void handleLedgersFile(f).catch((err) =>
                          toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                        );
                      }}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Upload size={14} aria-hidden="true" />}
                        loading={syncLedgersMutation.isPending}
                      >
                        {workbenchCopy.uploadLedgersAction}
                      </Button>
                    </FileUploadTrigger>
                  }
                />
                <form onSubmit={handleSingleLedgerSubmit}>
                  <Stack gap={3}>
                    <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
                      <FormField label={workbenchCopy.ledgerNameLabel} required>
                        <Input
                          value={ledgerName}
                          onChange={(e) => setLedgerName(e.target.value)}
                          required
                        />
                      </FormField>
                      <FormField label={workbenchCopy.ledgerGroupLabel} required>
                        <Input
                          value={ledgerGroup}
                          onChange={(e) => setLedgerGroup(e.target.value)}
                          required
                        />
                      </FormField>
                      <FormField label={workbenchCopy.clientGstinLabel}>
                        <Input
                          value={ledgerGstin}
                          onChange={(e) => setLedgerGstin(e.target.value.toUpperCase())}
                        />
                      </FormField>
                      <FormField label={workbenchCopy.ruleTdsSectionLabel}>
                        <Input
                          value={ledgerTds}
                          onChange={(e) => setLedgerTds(e.target.value)}
                        />
                      </FormField>
                    </Grid>
                    <HStack justify="end">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        icon={<Plus size={14} aria-hidden="true" />}
                        loading={syncLedgersMutation.isPending}
                      >
                        {workbenchCopy.addLedgerSingleAction}
                      </Button>
                    </HStack>
                  </Stack>
                </form>
              </Card>

              <DataTable
                columns={[
                  {
                    key: "ledger",
                    label: workbenchCopy.colLedger,
                    render: (row) => <Text variant="label">{row.ledger_name}</Text>,
                  },
                  {
                    key: "group",
                    label: workbenchCopy.colParentGroup,
                    render: (row) => <Badge variant="neutral">{row.parent_group}</Badge>,
                  },
                  {
                    key: "gstin",
                    label: workbenchCopy.colGstin,
                    render: (row) => <CodeBadge>{row.gstin ?? "-"}</CodeBadge>,
                  },
                  {
                    key: "tds",
                    label: workbenchCopy.colTdsSection,
                    render: (row) => <Text variant="bodySm">{row.tds_section ?? "-"}</Text>,
                  },
                ]}
                rows={ledgersQuery.data ?? []}
                getRowKey={(row) => row.id}
                emptyTitle={workbenchCopy.ledgersSectionTitle}
                emptyDescription={workbenchCopy.ledgersEmpty}
              />
            </Stack>
          )}
        </TabsContent>

        <TabsContent value="knowledge">
          <Stack gap={4}>
            <Card>
              <CardHeader
                title={workbenchCopy.packSyncTitle}
                subtitle={workbenchCopy.packSyncSubtitle}
                action={
                  <HStack gap={2} wrap>
                    {packStatusQuery.data ? (
                      <>
                        <Badge variant={packStatusQuery.data.active_chunks > 0 ? "success" : "warning"}>
                          {packStatusQuery.data.active_chunks} chunks
                        </Badge>
                        {packStatusQuery.data.pack_versions.length > 0 ? (
                          packStatusQuery.data.pack_versions.map((ver) => (
                            <CodeBadge key={ver}>v{ver}</CodeBadge>
                          ))
                        ) : (
                          <Badge variant="neutral">{workbenchCopy.packSyncEmpty}</Badge>
                        )}
                      </>
                    ) : null}
                  </HStack>
                }
              />
              <Stack gap={3}>
                {syncPackMutation.error instanceof Error && (
                  <AlertBanner variant="danger">{syncPackMutation.error.message}</AlertBanner>
                )}
                <FormField label={workbenchCopy.packSyncUrlLabel}>
                  <Input
                    value={packReleaseUrl}
                    placeholder={workbenchCopy.packSyncUrlPlaceholder}
                    onChange={(e) => setPackReleaseUrl(e.target.value)}
                  />
                </FormField>
                <HStack justify="between" align="center" wrap gap={3}>
                  <Text variant="bodySm" tone="muted">
                    {packStatusQuery.data
                      ? `${packStatusQuery.data.pack_repo}${packStatusQuery.data.auto_sync_enabled ? " · auto-sync on boot" : ""}`
                      : ""}
                  </Text>
                  <Button
                    type="button"
                    variant="primary"
                    icon={<RefreshCw size={16} aria-hidden="true" />}
                    loading={syncPackMutation.isPending}
                    onClick={() => syncPackMutation.mutate()}
                  >
                    {workbenchCopy.packSyncAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            <Card>
              <CardHeader title={workbenchCopy.settingsTabKnowledge} />
            <form onSubmit={handleKbSubmit}>
              <Stack gap={4}>
                {kbMutation.error instanceof Error && (
                  <AlertBanner variant="danger">{kbMutation.error.message}</AlertBanner>
                )}
                <Grid columns={{ base: 1, sm: 2 }} gap={3}>
                  <FormField label={workbenchCopy.kbSourceNameLabel} required>
                    <Input
                      value={sourceName}
                      placeholder={workbenchCopy.kbSourceNamePlaceholder}
                      onChange={(e) => setSourceName(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField label={workbenchCopy.kbActNameLabel} required>
                    <Input
                      value={actName}
                      placeholder={workbenchCopy.kbActNamePlaceholder}
                      onChange={(e) => setActName(e.target.value)}
                      required
                    />
                  </FormField>
                </Grid>
                <FormField label={workbenchCopy.kbMarkdownLabel} required>
                  <Textarea
                    rows={8}
                    value={markdownText}
                    placeholder={workbenchCopy.kbMarkdownPlaceholder}
                    onChange={(e) => setMarkdownText(e.target.value)}
                    required
                  />
                </FormField>
                <HStack justify="between" align="center" wrap gap={3}>
                  <FileUploadTrigger
                    accept=".md,.txt,text/markdown,text/plain"
                    onFileSelect={(f) => {
                      void handleKbFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.kbUploadMdAction}
                    </Button>
                  </FileUploadTrigger>
                  <Button
                    type="submit"
                    variant="primary"
                    icon={<BookOpenCheck size={16} aria-hidden="true" />}
                    loading={kbMutation.isPending}
                    disabled={!sourceName.trim() || !actName.trim() || !markdownText.trim()}
                  >
                    {workbenchCopy.kbIngestAction}
                  </Button>
                </HStack>
              </Stack>
            </form>
            </Card>
          </Stack>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}

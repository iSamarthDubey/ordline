"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, KeyRound, Plus, RefreshCw, Save, Trash2, Upload } from "lucide-react";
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
  FormModal,
  Grid,
  HStack,
  Input,
  PageHeader,
  Select,
  Stack,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
} from "@/design-system";
import {
  BYOK_PROVIDERS,
  getProviderDefaultConfig,
  readByokStore,
  writeByokStore,
  type ByokLlmConfig,
  type ByokStoreState,
} from "@/lib/api/byok";
import {
  fetchProviderModels,
  getKnowledgePackStatus,
  ingestStatutoryMarkdown,
  listMappingRules,
  listTallyLedgers,
  syncKnowledgePack,
  syncTallyLedgers,
  updateClient,
  upsertMappingRule,
  type MappingRuleResponse,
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
  const [ruleOpen, setRuleOpen] = useState(false);
  const [matchToken, setMatchToken] = useState("");
  const [ruleLedger, setRuleLedger] = useState("");
  const [ruleVoucherType, setRuleVoucherType] = useState("Payment");
  const [ruleGstTreatment, setRuleGstTreatment] = useState("None");
  const [ruleTdsSection, setRuleTdsSection] = useState("None");
  const [packReleaseUrl, setPackReleaseUrl] = useState("");
  const [byokStore, setByokStore] = useState<ByokStoreState>(() => readByokStore());
  const [selectedProviderId, setSelectedProviderId] = useState<string>(() => {
    const initial = readByokStore();
    return initial.activeProviderId || BYOK_PROVIDERS[0].id;
  });
  const [byokDraft, setByokDraft] = useState<ByokLlmConfig>(() => {
    const initial = readByokStore();
    const id = initial.activeProviderId || BYOK_PROVIDERS[0].id;
    return initial.providers[id] ?? getProviderDefaultConfig(id);
  });
  const [showByokKey, setShowByokKey] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);

  const fetchModelsMutation = useMutation({
    mutationFn: () => fetchProviderModels(byokDraft.baseUrl, byokDraft.apiKey),
    onSuccess: (res) => {
      setFetchedModels(res.models);
      if (!byokDraft.model && res.models.length > 0) {
        setByokDraft((prev) => ({ ...prev, model: res.models[0] }));
      }
      toast.success(`${workbenchCopy.byokConnectedStatus} (${res.models.length})`);
    },
    onError: (err) => {
      setFetchedModels([]);
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleSelectProvider = (providerId: string) => {
    setSelectedProviderId(providerId);
    setByokDraft(byokStore.providers[providerId] ?? getProviderDefaultConfig(providerId));
    setFetchedModels([]);
    fetchModelsMutation.reset();
  };

  const handleSaveByok = () => {
    const cleaned: ByokLlmConfig = {
      baseUrl: byokDraft.baseUrl.trim(),
      model: byokDraft.model.trim(),
      apiKey: byokDraft.apiKey.trim(),
    };
    const nextStore: ByokStoreState = {
      activeProviderId: selectedProviderId,
      providers: {
        ...byokStore.providers,
        [selectedProviderId]: cleaned,
      },
    };
    writeByokStore(nextStore);
    setByokStore(nextStore);
    setByokDraft(cleaned);
    toast.success(workbenchCopy.byokSavedToast);
  };

  const handleClearByok = () => {
    const remaining = { ...byokStore.providers };
    delete remaining[selectedProviderId];
    const nextActive =
      byokStore.activeProviderId === selectedProviderId ? "" : byokStore.activeProviderId;
    const nextStore: ByokStoreState = { activeProviderId: nextActive, providers: remaining };
    writeByokStore(nextStore);
    setByokStore(nextStore);
    setByokDraft(getProviderDefaultConfig(selectedProviderId));
    setFetchedModels([]);
    fetchModelsMutation.reset();
    toast.success(workbenchCopy.byokClearedToast);
  };

  const activeProviderLabel =
    BYOK_PROVIDERS.find((p) => p.id === byokStore.activeProviderId)?.label ??
    byokStore.activeProviderId;
  const activeProviderConfig = byokStore.activeProviderId
    ? byokStore.providers[byokStore.activeProviderId]
    : undefined;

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

  const rulesQuery = useQuery({
    queryKey: ["mapping-rules", activeClientId],
    queryFn: () => listMappingRules(activeClientId!),
    enabled: activeClientId !== null,
  });

  const createRuleMutation = useMutation({
    mutationFn: () =>
      upsertMappingRule(activeClientId!, {
        match_token: matchToken.trim(),
        ledger_name: ruleLedger.trim(),
        voucher_type: ruleVoucherType,
        gst_treatment: ruleGstTreatment.trim() || "None",
        tds_section: ruleTdsSection.trim() || "None",
      }),
    onSuccess: async () => {
      setRuleOpen(false);
      setMatchToken("");
      setRuleLedger("");
      await queryClient.invalidateQueries({ queryKey: ["mapping-rules", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.ruleSavedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleRuleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!matchToken.trim() || !ruleLedger.trim()) return;
    createRuleMutation.mutate();
  };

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
    const lower = file.name.toLowerCase();
    let parsed: SyncedLedgerItem[];
    if (lower.endsWith(".xml")) {
      const doc = new DOMParser().parseFromString(raw, "text/xml");
      const nodes = Array.from(doc.getElementsByTagName("LEDGER"));
      parsed = nodes.map((node) => {
        const attrName = node.getAttribute("NAME")?.trim() ?? "";
        const childName = node.getElementsByTagName("NAME")[0]?.textContent?.trim() ?? "";
        const parentGroup = node.getElementsByTagName("PARENT")[0]?.textContent?.trim() || "Indirect Expenses";
        const gstinText = node.getElementsByTagName("PARTYGSTIN")[0]?.textContent?.trim() || null;
        return {
          ledger_name: attrName || childName,
          parent_group: parentGroup,
          gstin: gstinText,
          tds_section: null,
        };
      });
    } else if (lower.endsWith(".json")) {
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
          <TabsTrigger value="rules">{workbenchCopy.settingsTabRules}</TabsTrigger>
          <TabsTrigger value="knowledge">{workbenchCopy.settingsTabKnowledge}</TabsTrigger>
          <TabsTrigger value="ai">{workbenchCopy.settingsTabAi}</TabsTrigger>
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
                      accept=".xml,.csv,.json,text/xml,application/xml,text/csv,application/json"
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

        <TabsContent value="rules">
          {activeClientId === null ? (
            <EmptyState
              title={workbenchCopy.noDataTitle}
              description={workbenchCopy.clientEmpty}
            />
          ) : (
            <Stack gap={4}>
              <Card>
                <CardHeader
                  title={workbenchCopy.rulesSectionTitle}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Plus size={14} aria-hidden="true" />}
                      onClick={() => setRuleOpen(true)}
                    >
                      {workbenchCopy.addRuleAction}
                    </Button>
                  }
                />
                <DataTable<MappingRuleResponse>
                  columns={[
                    {
                      key: "token",
                      label: workbenchCopy.colMatchToken,
                      render: (row) => <CodeBadge>{row.match_token}</CodeBadge>,
                    },
                    {
                      key: "ledger",
                      label: workbenchCopy.colLedger,
                      render: (row) => <Text variant="label">{row.ledger_name}</Text>,
                    },
                    {
                      key: "type",
                      label: workbenchCopy.colType,
                      render: (row) => <Badge variant="neutral">{row.voucher_type}</Badge>,
                    },
                    {
                      key: "gst",
                      label: workbenchCopy.colGstTreatment,
                      render: (row) => <Text variant="bodySm">{row.gst_treatment}</Text>,
                    },
                    {
                      key: "tds",
                      label: workbenchCopy.colTdsSection,
                      render: (row) => <Text variant="bodySm">{row.tds_section}</Text>,
                    },
                    {
                      key: "hits",
                      label: workbenchCopy.colHits,
                      align: "right",
                      render: (row) => <Badge variant="info">{String(row.hit_count)}</Badge>,
                    },
                  ]}
                  rows={rulesQuery.data ?? []}
                  getRowKey={(row) => row.id}
                  emptyTitle={workbenchCopy.rulesSectionTitle}
                  emptyDescription={workbenchCopy.rulesEmpty}
                />
              </Card>

              <FormModal
                open={ruleOpen}
                onClose={() => setRuleOpen(false)}
                title={workbenchCopy.addRuleTitle}
                submitLabel={workbenchCopy.addRuleAction}
                loading={createRuleMutation.isPending}
                onSubmit={handleRuleSubmit}
              >
                <Stack gap={3}>
                  <FormField label={workbenchCopy.ruleMatchTokenLabel} required>
                    <Input value={matchToken} onChange={(e) => setMatchToken(e.target.value)} />
                  </FormField>
                  {(ledgersQuery.data ?? []).length > 0 ? (
                    <Select
                      label={workbenchCopy.ruleLedgerLabel}
                      value={ruleLedger}
                      placeholder={workbenchCopy.bankLedgerPlaceholder}
                      options={(ledgersQuery.data ?? []).map((l) => ({
                        value: l.ledger_name,
                        label: l.ledger_name,
                      }))}
                      onChange={(e) => setRuleLedger(e.target.value)}
                    />
                  ) : (
                    <FormField label={workbenchCopy.ruleLedgerLabel} required>
                      <Input value={ruleLedger} onChange={(e) => setRuleLedger(e.target.value)} />
                    </FormField>
                  )}
                  <Select
                    label={workbenchCopy.ruleVoucherTypeLabel}
                    value={ruleVoucherType}
                    options={[
                      { value: "Payment", label: "Payment" },
                      { value: "Receipt", label: "Receipt" },
                      { value: "Purchase", label: "Purchase" },
                      { value: "Journal", label: "Journal" },
                    ]}
                    onChange={(e) => setRuleVoucherType(e.target.value)}
                  />
                  <Grid columns={{ base: 1, sm: 2 }} gap={3}>
                    <FormField label={workbenchCopy.ruleGstTreatmentLabel}>
                      <Input
                        value={ruleGstTreatment}
                        onChange={(e) => setRuleGstTreatment(e.target.value)}
                      />
                    </FormField>
                    <FormField label={workbenchCopy.ruleTdsSectionLabel}>
                      <Input
                        value={ruleTdsSection}
                        onChange={(e) => setRuleTdsSection(e.target.value)}
                      />
                    </FormField>
                  </Grid>
                </Stack>
              </FormModal>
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
                          {`${packStatusQuery.data.active_chunks} ${workbenchCopy.packChunksLabel}`}
                        </Badge>
                        {packStatusQuery.data.pack_versions.length > 0 ? (
                          packStatusQuery.data.pack_versions.map((ver) => (
                            <CodeBadge key={ver}>{`v${ver}`}</CodeBadge>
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
                      ? packStatusQuery.data.auto_sync_enabled
                        ? `${packStatusQuery.data.pack_repo} · ${workbenchCopy.packAutoSyncNote}`
                        : packStatusQuery.data.pack_repo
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

        <TabsContent value="ai">
          <Card>
            <CardHeader
              title={workbenchCopy.byokTitle}
              subtitle={workbenchCopy.byokSubtitle}
              action={
                <Badge variant={byokStore.activeProviderId ? "success" : "neutral"}>
                  {byokStore.activeProviderId
                    ? `${workbenchCopy.byokActiveBadge}: ${activeProviderLabel}${activeProviderConfig?.model ? ` · ${activeProviderConfig.model}` : ""}`
                    : workbenchCopy.byokServerDefaultBadge}
                </Badge>
              }
            />
            <Stack gap={4}>
              <Stack gap={2}>
                <Text variant="label">{workbenchCopy.byokPresetLabel}</Text>
                <HStack gap={2} wrap>
                  {BYOK_PROVIDERS.map((provider) => {
                    const isSelected = selectedProviderId === provider.id;
                    const isActive = byokStore.activeProviderId === provider.id;
                    const hasSaved = Boolean(
                      byokStore.providers[provider.id]?.apiKey ||
                        byokStore.providers[provider.id]?.model,
                    );
                    return (
                      <Button
                        key={provider.id}
                        type="button"
                        size="sm"
                        variant={isSelected ? "primary" : "secondary"}
                        onClick={() => handleSelectProvider(provider.id)}
                      >
                        {provider.label}
                        {isActive
                          ? ` (${workbenchCopy.byokActiveBadge})`
                          : hasSaved
                            ? ` (${workbenchCopy.byokSavedDotLabel})`
                            : ""}
                      </Button>
                    );
                  })}
                </HStack>
              </Stack>

              {fetchModelsMutation.error instanceof Error && (
                <AlertBanner variant="danger">{fetchModelsMutation.error.message}</AlertBanner>
              )}

              <Grid columns={{ base: 1, sm: 2 }} gap={3}>
                <FormField label={workbenchCopy.byokBaseUrlLabel} required>
                  <Input
                    name="byok-base-url"
                    autoComplete="off"
                    data-lpignore="true"
                    value={byokDraft.baseUrl}
                    placeholder={workbenchCopy.byokBaseUrlPlaceholder}
                    onChange={(e) =>
                      setByokDraft((prev) => ({ ...prev, baseUrl: e.target.value }))
                    }
                  />
                </FormField>

                <FormField label={workbenchCopy.byokApiKeyLabel}>
                  <HStack gap={2} align="center">
                    <Input
                      className="min-w-0 flex-1"
                      type={showByokKey ? "text" : "password"}
                      name="byok-provider-secret"
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      value={byokDraft.apiKey}
                      placeholder={workbenchCopy.byokApiKeyPlaceholder}
                      onChange={(e) =>
                        setByokDraft((prev) => ({ ...prev, apiKey: e.target.value }))
                      }
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="shrink-0 whitespace-nowrap"
                      onClick={() => setShowByokKey((prev) => !prev)}
                    >
                      {showByokKey ? workbenchCopy.byokHideKeyLabel : workbenchCopy.byokShowKeyLabel}
                    </Button>
                  </HStack>
                </FormField>
              </Grid>

              <FormField label={workbenchCopy.byokModelLabel}>
                <HStack gap={2} align="center" wrap>
                  {fetchedModels.length > 0 ? (
                    <Select
                      className="min-w-60 flex-1"
                      value={byokDraft.model}
                      placeholder={workbenchCopy.byokModelPlaceholder}
                      options={
                        byokDraft.model && !fetchedModels.includes(byokDraft.model)
                          ? [
                              { value: byokDraft.model, label: byokDraft.model },
                              ...fetchedModels.map((m) => ({ value: m, label: m })),
                            ]
                          : fetchedModels.map((m) => ({ value: m, label: m }))
                      }
                      onChange={(e) =>
                        setByokDraft((prev) => ({ ...prev, model: e.target.value }))
                      }
                    />
                  ) : (
                    <Input
                      className="min-w-60 flex-1"
                      name="byok-model-id"
                      autoComplete="off"
                      data-lpignore="true"
                      value={byokDraft.model}
                      placeholder={workbenchCopy.byokModelPlaceholder}
                      onChange={(e) =>
                        setByokDraft((prev) => ({ ...prev, model: e.target.value }))
                      }
                    />
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0 whitespace-nowrap"
                    icon={<RefreshCw size={15} aria-hidden="true" />}
                    loading={fetchModelsMutation.isPending}
                    disabled={!byokDraft.baseUrl.trim()}
                    onClick={() => fetchModelsMutation.mutate()}
                  >
                    {workbenchCopy.byokFetchModelsAction}
                  </Button>
                </HStack>
              </FormField>

              <HStack justify="end" gap={2}>
                <Button
                  type="button"
                  variant="secondary"
                  icon={<Trash2 size={15} aria-hidden="true" />}
                  onClick={handleClearByok}
                >
                  {workbenchCopy.byokClearAction}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  icon={<KeyRound size={15} aria-hidden="true" />}
                  disabled={!byokDraft.baseUrl.trim()}
                  onClick={handleSaveByok}
                >
                  {workbenchCopy.byokSaveAction}
                </Button>
              </HStack>
            </Stack>
          </Card>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}

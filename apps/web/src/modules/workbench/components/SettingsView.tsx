"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpenCheck,
  CheckCircle2,
  Database,
  FileText,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  AlertBanner,
  Badge,
  Box,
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
  Heading,
  HStack,
  Input,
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
  createKnowledgeSource,
  createKnowledgeVersion,
  extractKnowledgeVersion,
  getKnowledgePackStatus,
  getLlmModels,
  ingestKnowledgeVersion,
  listKnowledgeSources,
  listKnowledgeVersions,
  listTallyLedgers,
  registerAndIngestStatutoryMarkdown,
  syncKnowledgePacks,
  syncTallyLedgers,
  transitionKnowledgeVersionStatus,
  updateClient,
  uploadKnowledgeDocument,
  verifyKnowledgeVersion,
  type KnowledgeVersionItem,
  type SyncedLedgerItem,
} from "@/modules/workbench/api";
import { ApiError } from "@/lib/api/typed-client";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";
import { AppearanceSettings } from "@/ui/theme/appearance-settings";

type ClientDraft = {
  clientId: number;
  name: string;
  tally_company_name: string;
  gstin: string;
  pan: string;
  tan: string;
};

const KNOWLEDGE_UPLOAD_ACCEPT =
  ".pdf,.html,.htm,.txt,.md,.csv,.json,.xml,.docx,.odt,.rtf,.xlsx,.pptx";

const CATEGORY_OPTIONS = [
  { value: "legislation", label: workbenchCopy.kbCatLegislation },
  { value: "rules_and_regulations", label: workbenchCopy.kbCatRules },
  { value: "notification", label: workbenchCopy.kbCatNotification },
  { value: "circular_and_instruction", label: workbenchCopy.kbCatCircular },
  { value: "court_judgment", label: workbenchCopy.kbCatJudgment },
  { value: "professional_standard", label: workbenchCopy.kbCatStandard },
  { value: "government_publication", label: workbenchCopy.kbCatGovPub },
  { value: "regulatory_publication", label: workbenchCopy.kbCatRegPub },
  { value: "official_form_and_guidance", label: workbenchCopy.kbCatForms },
];

const JURISDICTION_OPTIONS = [
  { value: "central", label: workbenchCopy.kbJurCentral },
  { value: "state", label: workbenchCopy.kbJurState },
  { value: "union_territory", label: workbenchCopy.kbJurUt },
  { value: "international", label: workbenchCopy.kbJurIntl },
];

function versionStatusVariant(status: string) {
  if (status === "ingested") return "success" as const;
  if (status === "verified") return "info" as const;
  if (status === "pending") return "warning" as const;
  if (status === "rejected") return "danger" as const;
  return "neutral" as const;
}

function extractionStatusVariant(status: string) {
  if (status === "extracted") return "success" as const;
  if (status === "failed") return "danger" as const;
  return "neutral" as const;
}

export function SettingsView() {
  const { activeClient, activeClientId, refreshClients } = useClientWorkspace();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<ClientDraft | null>(null);

  // Quick markdown ingest state
  const [sourceName, setSourceName] = useState("");
  const [actName, setActName] = useState("");
  const [quickOfficialUrl, setQuickOfficialUrl] = useState("");
  const [quickEffectiveFrom, setQuickEffectiveFrom] = useState("");
  const [quickVerifiedBy, setQuickVerifiedBy] = useState("");
  const [markdownText, setMarkdownText] = useState("");

  // Shared knowledge source/version creation state
  const [newSourceTitle, setNewSourceTitle] = useState("");
  const [newSourceCategory, setNewSourceCategory] = useState("legislation");
  const [newSourceJurisdiction, setNewSourceJurisdiction] = useState("central");
  const [newSourceAuthority, setNewSourceAuthority] = useState("");
  const [newSourceDesc, setNewSourceDesc] = useState("");

  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [newVersionLabel, setNewVersionLabel] = useState("");
  const [newVersionUrl, setNewVersionUrl] = useState("");
  const [newVersionEffectiveFrom, setNewVersionEffectiveFrom] = useState("");
  const [newVersionEffectiveTo, setNewVersionEffectiveTo] = useState("");

  // Verify modal state
  const [verifyingVersion, setVerifyingVersion] = useState<KnowledgeVersionItem | null>(null);
  const [verifyEffectiveFrom, setVerifyEffectiveFrom] = useState("");
  const [verifyEffectiveTo, setVerifyEffectiveTo] = useState("");
  const [verifyReviewer, setVerifyReviewer] = useState("");
  const [verifyNotes, setVerifyNotes] = useState("");

  // Single Tally ledger state
  const [ledgerName, setLedgerName] = useState("");
  const [ledgerGroup, setLedgerGroup] = useState("");
  const [ledgerGstin, setLedgerGstin] = useState("");
  const [ledgerTds, setLedgerTds] = useState("");

  const ledgersQuery = useQuery({
    queryKey: ["tally-ledgers", activeClientId],
    queryFn: () => listTallyLedgers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const sourcesQuery = useQuery({
    queryKey: ["knowledge-sources"],
    queryFn: listKnowledgeSources,
  });

  const versionsQuery = useQuery({
    queryKey: ["knowledge-versions"],
    queryFn: () => listKnowledgeVersions(),
  });

  const ragStatusQuery = useQuery({
    queryKey: ["rag-pack-status"],
    queryFn: getKnowledgePackStatus,
    retry: false,
  });

  const llmModelsQuery = useQuery({
    queryKey: ["llm-models-status"],
    queryFn: getLlmModels,
    retry: false,
  });

  const llmMode = llmModelsQuery.isPending
    ? { label: workbenchCopy.ragStatusLlmChecking, variant: "neutral" as const }
    : llmModelsQuery.isSuccess
      ? { label: workbenchCopy.ragStatusLlmReady, variant: "success" as const }
      : llmModelsQuery.error instanceof ApiError &&
          llmModelsQuery.error.status === 422 &&
          llmModelsQuery.error.message.includes("API key")
        ? { label: workbenchCopy.ragStatusLlmEvidenceOnly, variant: "warning" as const }
        : { label: workbenchCopy.ragStatusLlmUnavailable, variant: "danger" as const };

  const sources = sourcesQuery.data ?? [];
  const versions = versionsQuery.data ?? [];
  const sourcesById = new Map(sources.map((s) => [s.id, s]));
  const activeSourceId =
    selectedSourceId || (sources.length > 0 ? String(sources[0]!.id) : "");

  const invalidateKnowledge = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["knowledge-sources"] }),
      queryClient.invalidateQueries({ queryKey: ["knowledge-versions"] }),
    ]);
  };

  const syncPacksMutation = useMutation({
    mutationFn: syncKnowledgePacks,
    onSuccess: async (result) => {
      toast.success(`Knowledge packs synced (${result.unique_processed} unique chunks).`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rag-pack-status"] }),
        invalidateKnowledge(),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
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
      registerAndIngestStatutoryMarkdown({
        source_name: sourceName.trim(),
        act_name: actName.trim(),
        markdown_text: markdownText,
        official_url: quickOfficialUrl.trim() || undefined,
        effective_from: quickEffectiveFrom.trim() || undefined,
        verified_by: quickVerifiedBy.trim() || undefined,
      }),
    onSuccess: async () => {
      setSourceName("");
      setActName("");
      setQuickOfficialUrl("");
      setQuickEffectiveFrom("");
      setQuickVerifiedBy("");
      setMarkdownText("");
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbIngestedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const createSourceMutation = useMutation({
    mutationFn: () =>
      createKnowledgeSource({
        title: newSourceTitle.trim(),
        category: newSourceCategory,
        jurisdiction: newSourceJurisdiction,
        issuing_authority: newSourceAuthority.trim(),
        description: newSourceDesc.trim() || null,
      }),
    onSuccess: async (created) => {
      setNewSourceTitle("");
      setNewSourceAuthority("");
      setNewSourceDesc("");
      setSelectedSourceId(String(created.id));
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbSourceCreatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const createVersionMutation = useMutation({
    mutationFn: () =>
      createKnowledgeVersion({
        source_id: Number(activeSourceId),
        version_label: newVersionLabel.trim(),
        official_url: newVersionUrl.trim(),
        effective_from: newVersionEffectiveFrom.trim() || null,
        effective_to: newVersionEffectiveTo.trim() || null,
      }),
    onSuccess: async () => {
      setNewVersionLabel("");
      setNewVersionUrl("");
      setNewVersionEffectiveFrom("");
      setNewVersionEffectiveTo("");
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionCreatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const uploadVersionMutation = useMutation({
    mutationFn: ({ versionId, file }: { versionId: number; file: File }) =>
      uploadKnowledgeDocument(versionId, file),
    onSuccess: async () => {
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionUploadedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const extractVersionMutation = useMutation({
    mutationFn: (versionId: number) => extractKnowledgeVersion(versionId),
    onSuccess: async () => {
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionExtractedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const verifyVersionMutation = useMutation({
    mutationFn: () => {
      if (!verifyingVersion) {
        throw new Error(workbenchCopy.requestFailed);
      }
      return verifyKnowledgeVersion(verifyingVersion.id, {
        effective_from: verifyEffectiveFrom.trim() || null,
        effective_to: verifyEffectiveTo.trim() || null,
        verified_by: verifyReviewer.trim() || null,
        verification_notes: verifyNotes.trim() || null,
      });
    },
    onSuccess: async () => {
      setVerifyingVersion(null);
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionVerifiedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const ingestVersionMutation = useMutation({
    mutationFn: (versionId: number) => ingestKnowledgeVersion(versionId),
    onSuccess: async () => {
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionIngestedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const transitionStatusMutation = useMutation({
    mutationFn: ({
      versionId,
      status,
    }: {
      versionId: number;
      status: "rejected" | "superseded";
    }) => transitionKnowledgeVersionStatus(versionId, status),
    onSuccess: async () => {
      await invalidateKnowledge();
      toast.success(workbenchCopy.kbVersionStatusToast);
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

  const handleCreateSource = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newSourceTitle.trim() || !newSourceAuthority.trim()) return;
    createSourceMutation.mutate();
  };

  const handleCreateVersion = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeSourceId || !newVersionLabel.trim() || !newVersionUrl.trim()) return;
    createVersionMutation.mutate();
  };

  const openVerifyModal = (row: KnowledgeVersionItem) => {
    setVerifyingVersion(row);
    setVerifyEffectiveFrom(row.effective_from ?? new Date().toISOString().slice(0, 10));
    setVerifyEffectiveTo(row.effective_to ?? "");
    setVerifyReviewer(row.verified_by ?? "");
    setVerifyNotes(row.verification_notes ?? "");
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

  const sourceOptions = sources.map((source) => ({
    value: String(source.id),
    label: `${source.title} (${source.issuing_authority})`,
  }));

  return (
    <Stack gap={5}>
      <Box className="ca-hero">
        <Box className="ca-hero-inner">
          <Box>
            <Text className="ca-page-kicker">{workbenchCopy.heroKickerSettings}</Text>
            <Heading level={1} className="ca-hero-title">{workbenchCopy.appearanceTitle}</Heading>
            <Text className="ca-hero-subtitle">{workbenchCopy.appearanceSubtitle}</Text>
          </Box>
          <HStack gap={2} wrap>
            <Badge variant="neutral" dot>{activeClient?.name ?? workbenchCopy.noClientSelected}</Badge>
            <Badge variant="info">{workbenchCopy.localModeBadge}</Badge>
          </HStack>
        </Box>
      </Box>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">{workbenchCopy.settingsTabProfile}</TabsTrigger>
          <TabsTrigger value="ledgers">{workbenchCopy.settingsTabLedgers}</TabsTrigger>
          <TabsTrigger value="knowledge">{workbenchCopy.settingsTabKnowledge}</TabsTrigger>
          <TabsTrigger value="appearance">{workbenchCopy.settingsTabAppearance}</TabsTrigger>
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
                title={workbenchCopy.ragStatusTitle}
                subtitle={workbenchCopy.ragStatusSubtitle}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RefreshCw size={15} aria-hidden="true" />}
                    loading={syncPacksMutation.isPending}
                    onClick={() => syncPacksMutation.mutate()}
                  >
                    {workbenchCopy.ragStatusSyncAction}
                  </Button>
                }
              />
              <Stack gap={3}>
                {ragStatusQuery.error instanceof Error && (
                  <AlertBanner variant="danger">{ragStatusQuery.error.message}</AlertBanner>
                )}
                <HStack gap={2} wrap>
                  <Badge variant={llmMode.variant} dot>{llmMode.label}</Badge>
                  {ragStatusQuery.data && (
                    <Badge variant={ragStatusQuery.data.auto_sync_enabled ? "success" : "neutral"}>
                      {ragStatusQuery.data.auto_sync_enabled
                        ? workbenchCopy.ragStatusAutoSyncOn
                        : workbenchCopy.ragStatusAutoSyncOff}
                    </Badge>
                  )}
                  {ragStatusQuery.dataUpdatedAt > 0 && (
                    <Text variant="caption" tone="muted">
                      {`${workbenchCopy.ragStatusCheckedLabel}: ${new Date(ragStatusQuery.dataUpdatedAt).toLocaleTimeString()}`}
                    </Text>
                  )}
                </HStack>
                <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Stack gap={1}>
                    <Text variant="caption" tone="muted">{workbenchCopy.ragStatusChunksLabel}</Text>
                    <Text variant="label" tone="primary">
                      {ragStatusQuery.data ? String(ragStatusQuery.data.active_chunks) : "—"}
                    </Text>
                  </Stack>
                  <Stack gap={1}>
                    <Text variant="caption" tone="muted">{workbenchCopy.ragStatusVersionsLabel}</Text>
                    <Text variant="label" tone="primary">
                      {ragStatusQuery.data?.pack_versions?.length
                        ? ragStatusQuery.data.pack_versions.join(", ")
                        : "—"}
                    </Text>
                  </Stack>
                  <Stack gap={1}>
                    <Text variant="caption" tone="muted">{workbenchCopy.ragStatusRepoLabel}</Text>
                    <Text variant="label" tone="primary">
                      {ragStatusQuery.data?.pack_repo ?? "—"}
                    </Text>
                  </Stack>
                </Grid>
                {llmMode.label === workbenchCopy.ragStatusLlmEvidenceOnly && (
                  <Text variant="caption" tone="muted">{workbenchCopy.ragStatusLlmHint}</Text>
                )}
              </Stack>
            </Card>

            <Card>
              <CardHeader
                title={workbenchCopy.kbQuickIngestTitle}
                subtitle={workbenchCopy.kbQuickIngestSubtitle}
              />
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
                  <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                    <FormField label={workbenchCopy.kbOfficialUrlLabel}>
                      <Input
                        type="url"
                        value={quickOfficialUrl}
                        placeholder={workbenchCopy.kbOfficialUrlPlaceholder}
                        onChange={(e) => setQuickOfficialUrl(e.target.value)}
                      />
                    </FormField>
                    <FormField label={workbenchCopy.kbEffectiveFromLabel}>
                      <Input
                        type="date"
                        value={quickEffectiveFrom}
                        onChange={(e) => setQuickEffectiveFrom(e.target.value)}
                      />
                    </FormField>
                    <FormField label={workbenchCopy.kbVerifiedByLabel}>
                      <Input
                        value={quickVerifiedBy}
                        placeholder={workbenchCopy.kbVerifiedByPlaceholder}
                        onChange={(e) => setQuickVerifiedBy(e.target.value)}
                      />
                    </FormField>
                  </Grid>
                  <FormField label={workbenchCopy.kbMarkdownLabel} required>
                    <Textarea
                      rows={6}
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

            <Card>
              <CardHeader
                title={workbenchCopy.kbRegistryTitle}
                subtitle={workbenchCopy.kbRegistrySubtitle}
              />
              <Stack gap={5}>
                <form onSubmit={handleCreateSource}>
                  <Stack gap={3}>
                    <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
                      <FormField label={workbenchCopy.kbSourceTitleLabel} required>
                        <Input
                          value={newSourceTitle}
                          placeholder={workbenchCopy.kbSourceTitlePlaceholder}
                          onChange={(e) => setNewSourceTitle(e.target.value)}
                          required
                        />
                      </FormField>
                      <Select
                        label={workbenchCopy.kbSourceCategoryLabel}
                        value={newSourceCategory}
                        options={CATEGORY_OPTIONS}
                        onChange={(e) => setNewSourceCategory(e.target.value)}
                      />
                      <Select
                        label={workbenchCopy.kbSourceJurisdictionLabel}
                        value={newSourceJurisdiction}
                        options={JURISDICTION_OPTIONS}
                        onChange={(e) => setNewSourceJurisdiction(e.target.value)}
                      />
                      <FormField label={workbenchCopy.kbSourceAuthorityLabel} required>
                        <Input
                          value={newSourceAuthority}
                          placeholder={workbenchCopy.kbSourceAuthorityPlaceholder}
                          onChange={(e) => setNewSourceAuthority(e.target.value)}
                          required
                        />
                      </FormField>
                    </Grid>
                    <HStack justify="between" align="end" wrap gap={3}>
                      <FormField label={workbenchCopy.kbSourceDescLabel} className="flex-1 min-w-60">
                        <Input
                          value={newSourceDesc}
                          placeholder={workbenchCopy.kbSourceDescPlaceholder}
                          onChange={(e) => setNewSourceDesc(e.target.value)}
                        />
                      </FormField>
                      <Button
                        type="submit"
                        variant="secondary"
                        size="sm"
                        icon={<Plus size={14} aria-hidden="true" />}
                        loading={createSourceMutation.isPending}
                        disabled={!newSourceTitle.trim() || !newSourceAuthority.trim()}
                      >
                        {workbenchCopy.kbCreateSourceAction}
                      </Button>
                    </HStack>
                  </Stack>
                </form>

                {sources.length === 0 ? (
                  <AlertBanner variant="info">{workbenchCopy.kbEmptySources}</AlertBanner>
                ) : (
                  <form onSubmit={handleCreateVersion}>
                    <Stack gap={3}>
                      <Grid columns={{ base: 1, sm: 2, lg: 5 }} gap={3}>
                        <Select
                          label={workbenchCopy.kbSelectSourceLabel}
                          value={activeSourceId}
                          options={sourceOptions}
                          onChange={(e) => setSelectedSourceId(e.target.value)}
                        />
                        <FormField label={workbenchCopy.kbVersionLabel} required>
                          <Input
                            value={newVersionLabel}
                            placeholder={workbenchCopy.kbVersionPlaceholder}
                            onChange={(e) => setNewVersionLabel(e.target.value)}
                            required
                          />
                        </FormField>
                        <FormField label={workbenchCopy.kbOfficialUrlLabel} required>
                          <Input
                            type="url"
                            value={newVersionUrl}
                            placeholder={workbenchCopy.kbOfficialUrlPlaceholder}
                            onChange={(e) => setNewVersionUrl(e.target.value)}
                            required
                          />
                        </FormField>
                        <FormField label={workbenchCopy.kbEffectiveFromLabel}>
                          <Input
                            type="date"
                            value={newVersionEffectiveFrom}
                            onChange={(e) => setNewVersionEffectiveFrom(e.target.value)}
                          />
                        </FormField>
                        <FormField label={workbenchCopy.kbEffectiveToLabel}>
                          <Input
                            type="date"
                            value={newVersionEffectiveTo}
                            onChange={(e) => setNewVersionEffectiveTo(e.target.value)}
                          />
                        </FormField>
                      </Grid>
                      <HStack justify="between" align="center" wrap gap={3}>
                        <Badge variant="neutral">
                          {`${workbenchCopy.kbAllSourcesLabel}: ${sources.length}`}
                        </Badge>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          icon={<Database size={14} aria-hidden="true" />}
                          loading={createVersionMutation.isPending}
                          disabled={!activeSourceId || !newVersionLabel.trim() || !newVersionUrl.trim()}
                        >
                          {workbenchCopy.kbCreateVersionAction}
                        </Button>
                      </HStack>
                    </Stack>
                  </form>
                )}
              </Stack>
            </Card>

            <DataTable
              columns={[
                {
                  key: "version",
                  label: workbenchCopy.kbColVersion,
                  render: (row) => {
                    const source = sourcesById.get(row.source_id);
                    return (
                      <Stack gap={1}>
                        <Text variant="label">{source?.title ?? `#${row.source_id}`}</Text>
                        <CodeBadge>{row.version_label}</CodeBadge>
                      </Stack>
                    );
                  },
                },
                {
                  key: "file",
                  label: workbenchCopy.kbColFile,
                  render: (row) => (
                    <Stack gap={1}>
                      <Text variant="bodySm">{row.original_filename ?? "-"}</Text>
                      {row.file_sha256 && (
                        <CodeBadge>{row.file_sha256.slice(0, 12)}</CodeBadge>
                      )}
                    </Stack>
                  ),
                },
                {
                  key: "extraction",
                  label: workbenchCopy.kbColExtraction,
                  render: (row) => (
                    <Badge variant={extractionStatusVariant(row.extraction_status)}>
                      {row.extraction_status}
                    </Badge>
                  ),
                },
                {
                  key: "effective",
                  label: workbenchCopy.kbColEffective,
                  render: (row) => (
                    <Text variant="bodySm">
                      {`${row.effective_from ?? "-"} -> ${row.effective_to ?? "-"}`}
                    </Text>
                  ),
                },
                {
                  key: "status",
                  label: workbenchCopy.colStatus,
                  render: (row) => (
                    <Stack gap={1}>
                      <Badge variant={versionStatusVariant(row.status)}>{row.status}</Badge>
                      {row.verified_by && (
                        <Text variant="caption">{row.verified_by}</Text>
                      )}
                    </Stack>
                  ),
                },
                {
                  key: "actions",
                  label: workbenchCopy.colActions,
                  render: (row) => (
                    <HStack gap={2} wrap>
                      {row.status === "pending" && (
                        <FileUploadTrigger
                          accept={KNOWLEDGE_UPLOAD_ACCEPT}
                          onFileSelect={(file) =>
                            uploadVersionMutation.mutate({ versionId: row.id, file })
                          }
                        >
                          <Button
                            size="xs"
                            variant="secondary"
                            icon={<Upload size={12} aria-hidden="true" />}
                            loading={uploadVersionMutation.isPending}
                          >
                            {workbenchCopy.kbUploadDocAction}
                          </Button>
                        </FileUploadTrigger>
                      )}
                      {row.status === "pending" && Boolean(row.storage_key) && (
                        <Button
                          size="xs"
                          variant="secondary"
                          icon={<FileText size={12} aria-hidden="true" />}
                          loading={extractVersionMutation.isPending}
                          onClick={() => extractVersionMutation.mutate(row.id)}
                        >
                          {workbenchCopy.kbExtractAction}
                        </Button>
                      )}
                      {(row.status === "pending" || row.status === "verified") && (
                        <Button
                          size="xs"
                          variant="secondary"
                          icon={<ShieldCheck size={12} aria-hidden="true" />}
                          onClick={() => openVerifyModal(row)}
                        >
                          {workbenchCopy.kbVerifyAction}
                        </Button>
                      )}
                      {row.status === "verified" && row.extraction_status === "extracted" && (
                        <Button
                          size="xs"
                          variant="primary"
                          icon={<CheckCircle2 size={12} aria-hidden="true" />}
                          loading={ingestVersionMutation.isPending}
                          onClick={() => ingestVersionMutation.mutate(row.id)}
                        >
                          {workbenchCopy.kbIngestRagAction}
                        </Button>
                      )}
                      {(row.status === "pending" || row.status === "verified") && (
                        <Button
                          size="xs"
                          variant="ghost"
                          loading={transitionStatusMutation.isPending}
                          onClick={() =>
                            transitionStatusMutation.mutate({
                              versionId: row.id,
                              status: "rejected",
                            })
                          }
                        >
                          {workbenchCopy.kbRejectAction}
                        </Button>
                      )}
                      {row.status === "ingested" && (
                        <Button
                          size="xs"
                          variant="ghost"
                          loading={transitionStatusMutation.isPending}
                          onClick={() =>
                            transitionStatusMutation.mutate({
                              versionId: row.id,
                              status: "superseded",
                            })
                          }
                        >
                          {workbenchCopy.kbSupersedeAction}
                        </Button>
                      )}
                    </HStack>
                  ),
                },
              ]}
              rows={versions}
              getRowKey={(row) => row.id}
              emptyTitle={workbenchCopy.kbRegistryTitle}
              emptyDescription={workbenchCopy.kbEmptyVersions}
            />
          </Stack>
        </TabsContent>

        <TabsContent value="appearance">
          <Card>
            <AppearanceSettings />
          </Card>
        </TabsContent>
      </Tabs>

      <FormModal
        open={verifyingVersion !== null}
        onClose={() => setVerifyingVersion(null)}
        title={workbenchCopy.kbVerifyModalTitle}
        description={verifyingVersion?.version_label}
        onSubmit={(e) => {
          e.preventDefault();
          verifyVersionMutation.mutate();
        }}
        submitLabel={workbenchCopy.kbVerifyAction}
        cancelLabel={workbenchCopy.cancelAction}
        loading={verifyVersionMutation.isPending}
      >
        <Grid columns={{ base: 1, sm: 2 }} gap={3}>
          <FormField label={workbenchCopy.kbEffectiveFromLabel} required>
            <Input
              type="date"
              value={verifyEffectiveFrom}
              onChange={(e) => setVerifyEffectiveFrom(e.target.value)}
              required
            />
          </FormField>
          <FormField label={workbenchCopy.kbEffectiveToLabel}>
            <Input
              type="date"
              value={verifyEffectiveTo}
              onChange={(e) => setVerifyEffectiveTo(e.target.value)}
            />
          </FormField>
        </Grid>
        <FormField label={workbenchCopy.kbVerifiedByLabel}>
          <Input
            value={verifyReviewer}
            placeholder={workbenchCopy.kbVerifiedByPlaceholder}
            onChange={(e) => setVerifyReviewer(e.target.value)}
          />
        </FormField>
        <FormField label={workbenchCopy.kbVerificationNotesLabel}>
          <Textarea
            rows={3}
            value={verifyNotes}
            onChange={(e) => setVerifyNotes(e.target.value)}
          />
        </FormField>
      </FormModal>
    </Stack>
  );
}

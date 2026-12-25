"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  Download,
  FileClock,
  FileSpreadsheet,
  FileUp,
  Plus,
  ReceiptText,
  Send,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  Action,
  AlertBanner,
  Badge,
  Box,
  Button,
  Card,
  CardHeader,
  CodeBadge,
  DataTable,
  DetailField,
  DetailGrid,
  EmptyState,
  FormField,
  FormModal,
  Grid,
  Heading,
  HStack,
  Input,
  MetricStrip,
  Select,
  Stack,
  TableSkeleton,
  Text,
  type DataColumn,
} from "@/design-system";
import {
  getPendingTallyBatch,
  listClientSummaries,
  listMappingRules,
  listTallyLedgers,
  listVouchers,
  upsertMappingRule,
  type ClientSummaryResponse,
  type MappingRuleResponse,
  type TallyLedgerResponse,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";

export function OverviewView() {
  const { activeClientId, activeClient, setActiveClientId, period, error } = useClientWorkspace();
  const queryClient = useQueryClient();

  const [ruleOpen, setRuleOpen] = useState(false);
  const [matchToken, setMatchToken] = useState("");
  const [ruleLedger, setRuleLedger] = useState("");
  const [ruleVoucherType, setRuleVoucherType] = useState("Payment");
  const [ruleGstTreatment, setRuleGstTreatment] = useState("None");
  const [ruleTdsSection, setRuleTdsSection] = useState("None");

  const summariesQuery = useQuery({
    queryKey: ["clients-summary"],
    queryFn: listClientSummaries,
  });

  const vouchersQuery = useQuery({
    queryKey: ["vouchers", activeClientId, "all"],
    queryFn: () => listVouchers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const rulesQuery = useQuery({
    queryKey: ["mapping-rules", activeClientId],
    queryFn: () => listMappingRules(activeClientId!),
    enabled: activeClientId !== null,
  });

  const ledgersQuery = useQuery({
    queryKey: ["tally-ledgers", activeClientId],
    queryFn: () => listTallyLedgers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const pendingTallyQuery = useQuery({
    queryKey: ["tally-pending", activeClientId],
    queryFn: () => getPendingTallyBatch(activeClientId!),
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

  const handleDownloadXml = () => {
    const xml = pendingTallyQuery.data?.tally_xml;
    if (!xml || !activeClient) return;
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tally-batch-client-${activeClient.id}-${period}.xml`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const summaries = useMemo(() => summariesQuery.data ?? [], [summariesQuery.data]);
  const firmDrafts = useMemo(
    () => summaries.reduce((acc, row) => acc + row.draft_count, 0),
    [summaries],
  );
  const firmQueued = useMemo(
    () => summaries.reduce((acc, row) => acc + row.queued_count, 0),
    [summaries],
  );
  const firmSynced = useMemo(
    () => summaries.reduce((acc, row) => acc + row.synced_count, 0),
    [summaries],
  );

  const clientColumns: DataColumn<ClientSummaryResponse>[] = useMemo(
    () => [
      {
        key: "name",
        label: workbenchCopy.colClient,
        render: (row) => (
          <HStack gap={2} align="center">
            <Text variant="label">{row.name}</Text>
            {row.id === activeClientId && (
              <Badge variant="info" dot>
                {workbenchCopy.activeClientBadge}
              </Badge>
            )}
          </HStack>
        ),
      },
      {
        key: "tally_company_name",
        label: workbenchCopy.colTallyCompany,
        render: (row) => <Text variant="bodySm">{row.tally_company_name}</Text>,
      },
      {
        key: "gstin",
        label: workbenchCopy.colGstin,
        render: (row) => <CodeBadge>{row.gstin ?? "-"}</CodeBadge>,
      },
      {
        key: "tan",
        label: workbenchCopy.colTan,
        render: (row) => <CodeBadge>{row.tan ?? "-"}</CodeBadge>,
      },
      {
        key: "documents",
        label: workbenchCopy.colDocuments,
        align: "right",
        render: (row) => <Text variant="bodySm">{String(row.document_count)}</Text>,
      },
      {
        key: "drafts",
        label: workbenchCopy.colDrafts,
        align: "right",
        render: (row) => (
          <Badge variant={row.draft_count > 0 ? "warning" : "neutral"}>
            {String(row.draft_count)}
          </Badge>
        ),
      },
      {
        key: "queued",
        label: workbenchCopy.colQueued,
        align: "right",
        render: (row) => (
          <Badge variant={row.queued_count > 0 ? "info" : "neutral"}>
            {String(row.queued_count)}
          </Badge>
        ),
      },
      {
        key: "synced",
        label: workbenchCopy.colSynced,
        align: "right",
        render: (row) => (
          <Badge variant={row.synced_count > 0 ? "success" : "neutral"}>
            {String(row.synced_count)}
          </Badge>
        ),
      },
      {
        key: "ledgers",
        label: workbenchCopy.colLedgers,
        align: "right",
        render: (row) => <Text variant="bodySm">{String(row.ledger_count)}</Text>,
      },
      {
        key: "rules",
        label: workbenchCopy.colRules,
        align: "right",
        render: (row) => <Text variant="bodySm">{String(row.rule_count)}</Text>,
      },
    ],
    [activeClientId],
  );

  const ruleColumns: DataColumn<MappingRuleResponse>[] = useMemo(
    () => [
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
    ],
    [],
  );

  const ledgerColumns: DataColumn<TallyLedgerResponse>[] = useMemo(
    () => [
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
    ],
    [],
  );

  const allVouchers = vouchersQuery.data ?? [];
  const compactPeriod = period.replace("-", "");
  const vouchers = /^\d{6}$/.test(compactPeriod)
    ? allVouchers.filter((v) => v.voucher_date.startsWith(compactPeriod))
    : allVouchers;
  const draftCount = vouchers.filter((v) => v.status === "draft").length;
  const queuedCount = vouchers.filter((v) => v.status === "queued_for_tally").length;
  const syncedCount = vouchers.filter((v) => v.status === "synced_to_tally").length;
  const rules = rulesQuery.data ?? [];
  const ledgers = ledgersQuery.data ?? [];
  const pendingTally = pendingTallyQuery.data;
  const activeSummary = useMemo(
    () => summaries.find((s) => s.id === activeClientId) ?? null,
    [summaries, activeClientId],
  );

  return (
    <Stack gap={6}>
      <Box className="ca-hero">
        <Box className="ca-hero-inner">
          <Box>
            <Text className="ca-page-kicker">{workbenchCopy.heroKickerOverview}</Text>
            <Heading level={1} className="ca-hero-title">{workbenchCopy.overviewTitle}</Heading>
            <Text className="ca-hero-subtitle">
              {`${workbenchCopy.overviewSubtitle} ${workbenchCopy.heroOverviewExtra}`}
            </Text>
          </Box>
          <HStack gap={2} align="center" wrap>
            <Badge variant="neutral">{`Period ${period}`}</Badge>
            {activeClient ? (
              <Badge variant={activeClient.gstin ? "success" : "warning"} dot>
                {activeClient.name}
              </Badge>
            ) : (
              <Badge variant="warning" dot>
                {workbenchCopy.clientSelectorPlaceholder}
              </Badge>
            )}
            <Action href="/ingestion" label={workbenchCopy.heroOpenDataIntakeAction} icon={<FileUp size={14} aria-hidden="true" />} variant="secondary" />
          </HStack>
        </Box>
      </Box>

      {error && <AlertBanner variant="danger">{error}</AlertBanner>}

      <MetricStrip
        label={workbenchCopy.firmBoardTitle}
        metrics={[
          {
            label: workbenchCopy.firmClientsCount,
            value: summaries.length,
            icon: <Building2 aria-hidden="true" />,
            tone: "neutral",
          },
          {
            label: workbenchCopy.firmPendingDrafts,
            value: firmDrafts,
            icon: <FileClock aria-hidden="true" />,
            tone: "warning",
          },
          {
            label: workbenchCopy.firmQueuedTally,
            value: firmQueued,
            icon: <Send aria-hidden="true" />,
            tone: "brand",
          },
          {
            label: workbenchCopy.firmSyncedTally,
            value: firmSynced,
            icon: <CheckCircle2 aria-hidden="true" />,
            tone: "success",
          },
        ]}
      />

      <Card>
        <CardHeader title={workbenchCopy.firmBoardTitle} subtitle={workbenchCopy.firmBoardSubtitle} />
        {summariesQuery.isLoading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            columns={clientColumns}
            rows={summaries}
            getRowKey={(row) => row.id}
            onRowClick={(row) => setActiveClientId(row.id)}
            emptyTitle={workbenchCopy.noDataTitle}
            emptyDescription={workbenchCopy.clientEmpty}
          />
        )}
      </Card>

      {!activeClient ? (
        <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />
      ) : (
        <>
          <Card>
            <CardHeader
              title={activeClient.name}
              subtitle={activeClient.tally_company_name}
              action={
                <Action
                  href="/settings"
                  label={workbenchCopy.navAppearance}
                  icon={<Settings size={14} aria-hidden="true" />}
                  variant="secondary"
                />
              }
            />
            <Stack gap={4}>
              <DetailGrid>
                <DetailField label={workbenchCopy.gstinLabel} value={activeClient.gstin ?? "-"} />
                <DetailField label={workbenchCopy.clientPanLabel} value={activeClient.pan ?? "-"} />
                <DetailField label={workbenchCopy.tanLabel} value={activeClient.tan ?? "-"} />
                <DetailField label={workbenchCopy.periodGlobalLabel} value={period} />
              </DetailGrid>

              <MetricStrip
                label={workbenchCopy.pipelineTitle}
                metrics={[
                  { label: workbenchCopy.kpiDraftsLabel, value: draftCount, tone: "warning" },
                  { label: workbenchCopy.kpiQueuedLabel, value: queuedCount, tone: "brand" },
                  { label: workbenchCopy.kpiSyncedLabel, value: syncedCount, tone: "success" },
                  { label: workbenchCopy.kpiTotalLabel, value: vouchers.length, tone: "neutral" },
                ]}
              />

              <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
                <Link href="/ingestion" className="ca-pipeline-step" data-complete={(activeSummary?.document_count ?? 0) > 0 ? "true" : undefined}>
                  <HStack justify="between" align="center">
                    <Box className="ca-step-index">1</Box>
                    <FileUp size={15} aria-hidden="true" />
                  </HStack>
                  <Text variant="label">{workbenchCopy.pipelineStep1}</Text>
                  <Badge variant={(activeSummary?.document_count ?? 0) > 0 ? "success" : "neutral"}>
                    {`${activeSummary?.document_count ?? 0} ${workbenchCopy.overviewDocsMetricSuffix}`}
                  </Badge>
                </Link>
                <Link href="/vouchers" className="ca-pipeline-step" data-complete={draftCount === 0 && vouchers.length > 0 ? "true" : undefined}>
                  <HStack justify="between" align="center">
                    <Box className="ca-step-index">2</Box>
                    <ReceiptText size={15} aria-hidden="true" />
                  </HStack>
                  <Text variant="label">{workbenchCopy.pipelineStep2}</Text>
                  <Badge variant={draftCount > 0 ? "warning" : "neutral"}>
                    {`${draftCount} ${workbenchCopy.overviewDraftsMetricSuffix}`}
                  </Badge>
                </Link>
                <Link href="/gst" className="ca-pipeline-step">
                  <HStack justify="between" align="center">
                    <Box className="ca-step-index">3</Box>
                    <FileSpreadsheet size={15} aria-hidden="true" />
                  </HStack>
                  <Text variant="label">{workbenchCopy.pipelineStep3}</Text>
                  <Badge variant="info">{period}</Badge>
                </Link>
                <Box className="ca-pipeline-step" data-complete={(pendingTally?.voucher_count ?? 0) > 0 ? "true" : undefined}>
                  <HStack justify="between" align="center">
                    <Box className="ca-step-index">4</Box>
                    <Download size={15} aria-hidden="true" />
                  </HStack>
                  <Text variant="label">{workbenchCopy.pipelineStep4}</Text>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download size={14} aria-hidden="true" />}
                    disabled={!pendingTally || pendingTally.voucher_count === 0}
                    onClick={handleDownloadXml}
                  >
                    {`${pendingTally?.voucher_count ?? 0} ${workbenchCopy.overviewQueuedMetricSuffix}`}
                  </Button>
                </Box>
              </Grid>
            </Stack>
          </Card>

          <Grid columns={{ base: 1, lg: 2 }} gap={4}>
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
              <DataTable
                columns={ruleColumns}
                rows={rules}
                getRowKey={(row) => row.id}
                emptyTitle={workbenchCopy.rulesSectionTitle}
                emptyDescription={workbenchCopy.rulesEmpty}
              />
            </Card>

            <Card>
              <CardHeader
                title={workbenchCopy.pendingXmlTitle}
                action={
                  pendingTally && pendingTally.voucher_count > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Download size={14} aria-hidden="true" />}
                      onClick={handleDownloadXml}
                    >
                      {workbenchCopy.downloadTallyXmlAction}
                    </Button>
                  ) : undefined
                }
              />
              <Stack gap={3}>
                <Text variant="label">{workbenchCopy.tallyBridgeTitle}</Text>
                <CodeBadge>{`connector watch --client-id ${activeClient.id}`}</CodeBadge>
                <Text variant="caption" tone="muted">
                  {workbenchCopy.tallyBridgeHint}
                </Text>
                {!pendingTally || pendingTally.voucher_count === 0 ? (
                  <Text variant="bodySm" tone="muted">
                    {workbenchCopy.pendingXmlEmpty}
                  </Text>
                ) : (
                  <HStack gap={2} wrap>
                    <Badge variant="info">{String(pendingTally.voucher_count)}</Badge>
                    {pendingTally.guids.map((g) => (
                      <CodeBadge key={g}>{g}</CodeBadge>
                    ))}
                  </HStack>
                )}
              </Stack>
            </Card>
          </Grid>

          <Card>
            <CardHeader
              title={workbenchCopy.ledgersSectionTitle}
              action={
                <Action
                  href="/settings"
                  label={workbenchCopy.settingsTabLedgers}
                  icon={<Settings size={14} aria-hidden="true" />}
                  variant="secondary"
                />
              }
            />
            <DataTable
              columns={ledgerColumns}
              rows={ledgers}
              getRowKey={(row) => row.id}
              emptyTitle={workbenchCopy.ledgersSectionTitle}
              emptyDescription={workbenchCopy.ledgersEmpty}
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
              {ledgers.length > 0 ? (
                <Select
                  label={workbenchCopy.ruleLedgerLabel}
                  value={ruleLedger}
                  placeholder={workbenchCopy.bankLedgerPlaceholder}
                  options={ledgers.map((l) => ({ value: l.ledger_name, label: l.ledger_name }))}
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
                  <Input value={ruleTdsSection} onChange={(e) => setRuleTdsSection(e.target.value)} />
                </FormField>
              </Grid>
            </Stack>
          </FormModal>
        </>
      )}
    </Stack>
  );
}

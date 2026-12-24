"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Download,
  FileSpreadsheet,
  FileUp,
  ReceiptText,
  Settings,
} from "lucide-react";
import { useMemo } from "react";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  Action,
  AlertBanner,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  Grid,
  HStack,
  MetricStrip,
  PageHeader,
  Stack,
  TableSkeleton,
  Text,
  type DataColumn,
} from "@/design-system";
import {
  getPendingTallyBatch,
  listClientSummaries,
  listVouchers,
  type ClientSummaryResponse,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";

export function OverviewView() {
  const { activeClientId, activeClient, setActiveClientId, period, error } = useClientWorkspace();

  const summariesQuery = useQuery({
    queryKey: ["clients-summary"],
    queryFn: listClientSummaries,
  });

  const vouchersQuery = useQuery({
    queryKey: ["vouchers", activeClientId, "all"],
    queryFn: () => listVouchers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const pendingTallyQuery = useQuery({
    queryKey: ["tally-pending", activeClientId],
    queryFn: () => getPendingTallyBatch(activeClientId!),
    enabled: activeClientId !== null,
  });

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

  const summaries = useMemo(() => {
    const rows = summariesQuery.data ?? [];
    return [...rows].sort((a, b) => {
      const urgencyDiff = b.draft_count + b.queued_count - (a.draft_count + a.queued_count);
      return urgencyDiff !== 0 ? urgencyDiff : a.id - b.id;
    });
  }, [summariesQuery.data]);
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
          <HStack gap={2} align="center" className="whitespace-nowrap">
            <Text variant="label" className="whitespace-nowrap">
              {row.name}
            </Text>
            {row.id === activeClientId && (
              <Badge variant="info" dot className="shrink-0">
                {workbenchCopy.activeClientBadge}
              </Badge>
            )}
          </HStack>
        ),
      },
      {
        key: "tally_company_name",
        label: workbenchCopy.colTallyCompany,
        render: (row) => (
          <Text variant="bodySm" className="whitespace-nowrap">
            {row.tally_company_name}
          </Text>
        ),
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
    ],
    [activeClientId],
  );

  const allVouchers = vouchersQuery.data ?? [];
  const compactPeriod = period.replace("-", "");
  const vouchers = /^\d{6}$/.test(compactPeriod)
    ? allVouchers.filter((v) => v.voucher_date.startsWith(compactPeriod))
    : allVouchers;
  const draftCount = vouchers.filter((v) => v.status === "draft").length;
  const queuedCount = vouchers.filter((v) => v.status === "queued_for_tally").length;
  const syncedCount = vouchers.filter((v) => v.status === "synced_to_tally").length;
  const pendingTally = pendingTallyQuery.data;

  return (
    <Stack gap={6}>
      <PageHeader title={workbenchCopy.overviewTitle} subtitle={workbenchCopy.overviewSubtitle} />

      {error && <AlertBanner variant="danger">{error}</AlertBanner>}

      <MetricStrip
        label={workbenchCopy.firmBoardTitle}
        metrics={[
          { label: workbenchCopy.firmClientsCount, value: summaries.length, tone: "neutral" },
          { label: workbenchCopy.firmPendingDrafts, value: firmDrafts, tone: "warning" },
          { label: workbenchCopy.firmQueuedTally, value: firmQueued, tone: "brand" },
          { label: workbenchCopy.firmSyncedTally, value: firmSynced, tone: "success" },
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
                <Action
                  href="/ingestion"
                  label={workbenchCopy.pipelineStep1}
                  icon={<FileUp size={15} aria-hidden="true" />}
                  variant="secondary"
                />
                <Action
                  href="/vouchers"
                  label={workbenchCopy.pipelineStep2}
                  icon={<ReceiptText size={15} aria-hidden="true" />}
                  variant="secondary"
                />
                <Action
                  href="/gst"
                  label={workbenchCopy.pipelineStep3}
                  icon={<FileSpreadsheet size={15} aria-hidden="true" />}
                  variant="secondary"
                />
                <Button
                  variant="secondary"
                  icon={<Download size={15} aria-hidden="true" />}
                  disabled={!pendingTally || pendingTally.voucher_count === 0}
                  onClick={handleDownloadXml}
                >
                  {workbenchCopy.pipelineStep4}
                </Button>
              </Grid>
            </Stack>
          </Card>
        </>
      )}
    </Stack>
  );
}

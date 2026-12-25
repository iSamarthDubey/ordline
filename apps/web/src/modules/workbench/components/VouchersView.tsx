"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Eye, Pencil, Plus, XCircle } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  AlertBanner,
  Badge,
  Box,
  Button,
  Card,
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
import { DetailDrawer } from "@/design-system/patterns/table/DetailDrawer";
import {
  approveVouchers,
  createManualVoucher,
  listTallyLedgers,
  listVouchers,
  rejectVouchers,
  updateDraftVoucher,
  type CreateDraftVoucherRequest,
  type TallyVoucherLine,
  type VoucherResponse,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { formatAmount, formatPercent } from "@/modules/workbench/format";

const STATUS_BADGE = {
  draft: "warning",
  queued_for_tally: "info",
  synced_to_tally: "success",
  sync_failed: "danger",
  rejected: "neutral",
} as const;

function counterpartyIndex(row: VoucherResponse): number {
  if (row.voucher_type === "Receipt" && row.lines_json.length > 1) return 1;
  return 0;
}

function totalDebitAmount(row: VoucherResponse): number {
  const debits = row.lines_json
    .filter((l) => Boolean(l.is_debit))
    .reduce((acc, l) => acc + Number(l.amount ?? 0), 0);
  if (debits > 0) return debits;
  return row.lines_json[0] ? Number(row.lines_json[0].amount ?? 0) : 0;
}

function totalCreditAmount(row: VoucherResponse): number {
  return row.lines_json
    .filter((l) => !l.is_debit)
    .reduce((acc, l) => acc + Number(l.amount ?? 0), 0);
}

function primaryAmount(row: VoucherResponse): string {
  return formatAmount(totalDebitAmount(row));
}

function ledgerSummary(row: VoucherResponse): string {
  const idx = counterpartyIndex(row);
  const target = row.lines_json[idx];
  return target ? String(target.ledger_name) : "-";
}

export function VouchersView() {
  const { activeClientId } = useClientWorkspace();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [learnToken, setLearnToken] = useState("");
  const [learnLedger, setLearnLedger] = useState("");
  const [learnGst, setLearnGst] = useState("");
  const [learnTds, setLearnTds] = useState("");
  const [inspectedVoucher, setInspectedVoucher] = useState<VoucherResponse | null>(null);
  const [editingVoucher, setEditingVoucher] = useState<VoucherResponse | null>(null);
  const [editCounterparty, setEditCounterparty] = useState("");
  const [editNarration, setEditNarration] = useState("");
  const [newVoucherOpen, setNewVoucherOpen] = useState(false);
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualType, setManualType] =
    useState<CreateDraftVoucherRequest["voucher_type"]>("Journal");
  const [manualRef, setManualRef] = useState("");
  const [manualNarration, setManualNarration] = useState("");
  const [manualDebitLedger, setManualDebitLedger] = useState("");
  const [manualCreditLedger, setManualCreditLedger] = useState("");
  const [manualAmount, setManualAmount] = useState("");

  const vouchersQuery = useQuery({
    queryKey: ["vouchers", activeClientId, statusFilter],
    queryFn: () => listVouchers(activeClientId!, statusFilter || undefined),
    enabled: activeClientId !== null,
  });

  const ledgersQuery = useQuery({
    queryKey: ["tally-ledgers", activeClientId],
    queryFn: () => listTallyLedgers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const ledgerOptions = useMemo(
    () => (ledgersQuery.data ?? []).map((l) => ({ value: l.ledger_name, label: l.ledger_name })),
    [ledgersQuery.data],
  );

  const approveMutation = useMutation({
    mutationFn: (ids: number[]) =>
      approveVouchers(
        activeClientId!,
        ids,
        learnToken.trim() && learnLedger.trim()
          ? {
              token: learnToken.trim(),
              ledger: learnLedger.trim(),
              gstTreatment: learnGst.trim() || undefined,
              tdsSection: learnTds.trim() || undefined,
            }
          : undefined,
      ),
    onSuccess: async () => {
      setSelectedIds([]);
      setLearnToken("");
      setLearnLedger("");
      setLearnGst("");
      setLearnTds("");
      setInspectedVoucher(null);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.approvedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (ids: number[]) => rejectVouchers(activeClientId!, ids),
    onSuccess: async () => {
      setSelectedIds([]);
      setInspectedVoucher(null);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.rejectedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editingVoucher) return null;
      const targetIdx = counterpartyIndex(editingVoucher);
      const updatedLines: TallyVoucherLine[] = editingVoucher.lines_json.map((line, idx) => ({
        ledger_name: idx === targetIdx ? editCounterparty.trim() : String(line.ledger_name),
        is_debit: Boolean(line.is_debit),
        amount: String(line.amount),
      }));
      return updateDraftVoucher(editingVoucher.id, {
        client_id: activeClientId!,
        narration: editNarration.trim() || undefined,
        lines: updatedLines,
      });
    },
    onSuccess: async (updated) => {
      setEditingVoucher(null);
      if (updated) {
        setInspectedVoucher(updated);
      }
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      toast.success(workbenchCopy.updatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const createManualMutation = useMutation({
    mutationFn: () =>
      createManualVoucher({
        client_id: activeClientId!,
        voucher_date: manualDate.replaceAll("-", ""),
        voucher_type: manualType,
        reference: manualRef.trim(),
        narration: manualNarration.trim(),
        lines: [
          {
            ledger_name: manualDebitLedger.trim(),
            is_debit: true,
            amount: manualAmount.trim(),
          },
          {
            ledger_name: manualCreditLedger.trim(),
            is_debit: false,
            amount: manualAmount.trim(),
          },
        ],
        confidence: 1.0,
        source_tier: "manual",
      }),
    onSuccess: async () => {
      setNewVoucherOpen(false);
      setManualRef("");
      setManualNarration("");
      setManualAmount("");
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.manualVoucherCreatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleManualSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !manualRef.trim() ||
      !manualNarration.trim() ||
      !manualDebitLedger.trim() ||
      !manualCreditLedger.trim() ||
      !manualAmount.trim()
    ) {
      return;
    }
    createManualMutation.mutate();
  };

  const filtered = useMemo(() => {
    const items = vouchersQuery.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.narration.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        ledgerSummary(item).toLowerCase().includes(q),
    );
  }, [vouchersQuery.data, search]);

  const draftIds = useMemo(
    () => filtered.filter((row) => row.status === "draft").map((row) => row.id),
    [filtered],
  );

  const toggleRow = (row: VoucherResponse) => {
    if (row.status !== "draft") return;
    setSelectedIds((prev) =>
      prev.includes(row.id) ? prev.filter((item) => item !== row.id) : [...prev, row.id],
    );
  };

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? draftIds : []);
  };

  const openEditModal = (row: VoucherResponse) => {
    const idx = counterpartyIndex(row);
    const currentLedger = row.lines_json[idx] ? String(row.lines_json[idx].ledger_name) : "";
    setEditingVoucher(row);
    setEditCounterparty(currentLedger);
    setEditNarration(row.narration);
  };

  const handleEditSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editCounterparty.trim()) return;
    updateMutation.mutate();
  };

  const columns: DataColumn<VoucherResponse>[] = useMemo(
    () => [
      {
        key: "date",
        label: workbenchCopy.colDate,
        render: (row) => <CodeBadge>{row.voucher_date}</CodeBadge>,
      },
      {
        key: "ref",
        label: workbenchCopy.colReference,
        render: (row) => (
          <Stack gap={1}>
            <Text variant="label">{row.reference}</Text>
            <Badge variant="neutral">{row.voucher_type}</Badge>
          </Stack>
        ),
      },
      {
        key: "narration",
        label: workbenchCopy.colNarration,
        render: (row) => <Text variant="bodySm">{row.narration}</Text>,
      },
      {
        key: "ledger",
        label: workbenchCopy.colCounterparty,
        render: (row) => (
          <Stack gap={1}>
            <Text variant="label">{ledgerSummary(row)}</Text>
            <HStack gap={1} wrap>
              <Badge variant="info">{row.source_tier}</Badge>
              <Badge variant={row.confidence >= 0.8 ? "success" : "warning"}>
                {formatPercent(row.confidence)}
              </Badge>
              {row.lines_json.length > 2 && (
                <Badge variant="neutral">
                  {`${row.lines_json.length} ${workbenchCopy.voucherMultiLineSuffix}`}
                </Badge>
              )}
            </HStack>
          </Stack>
        ),
      },
      {
        key: "amount",
        label: workbenchCopy.colAmount,
        align: "right",
        render: (row) => <Text variant="label">{primaryAmount(row)}</Text>,
      },
      {
        key: "flags",
        label: workbenchCopy.colFlags,
        render: (row) => (
          <HStack gap={1} wrap>
            <Badge variant={STATUS_BADGE[row.status as keyof typeof STATUS_BADGE] ?? "neutral"}>
              {row.status}
            </Badge>
            {row.audit_flags_json.map((flag, fIdx) => (
              <Badge key={fIdx} variant="danger">
                {String(flag.clause ?? flag.code ?? workbenchCopy.statusFailed)}
              </Badge>
            ))}
          </HStack>
        ),
      },
      {
        key: "actions",
        label: workbenchCopy.colActions,
        align: "right",
        render: (row) => (
          <HStack gap={1} justify="end">
            <Button
              variant="ghost"
              size="sm"
              icon={<Eye size={14} aria-hidden="true" />}
              onClick={(e) => {
                e.stopPropagation();
                setInspectedVoucher(row);
              }}
            >
              {workbenchCopy.overviewStepAction}
            </Button>
            {row.status === "draft" && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Pencil size={14} aria-hidden="true" />}
                onClick={(e) => {
                  e.stopPropagation();
                  openEditModal(row);
                }}
              >
                {workbenchCopy.editLedgerAction}
              </Button>
            )}
          </HStack>
        ),
      },
    ],
    [],
  );

  if (activeClientId === null) {
    return <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />;
  }

  const allItems = vouchersQuery.data ?? [];
  const draftTotal = allItems.filter((v) => v.status === "draft").length;
  const queuedTotal = allItems.filter((v) => v.status === "queued_for_tally").length;
  const syncedTotal = allItems.filter((v) => v.status === "synced_to_tally").length;

  return (
    <Stack gap={5}>
      <Box className="ca-hero">
        <Box className="ca-hero-inner">
          <Box>
            <Text className="ca-page-kicker">{workbenchCopy.heroKickerVouchers}</Text>
            <Heading level={1} className="ca-hero-title">{workbenchCopy.vouchersTitle}</Heading>
            <Text className="ca-hero-subtitle">{workbenchCopy.vouchersSubtitle}</Text>
          </Box>
          <HStack gap={2} wrap>
            <Badge variant="warning">{`${draftTotal} pending`}</Badge>
            <Badge variant="info">{`${queuedTotal} queued`}</Badge>
            <Badge variant="success">{`${syncedTotal} synced`}</Badge>
          </HStack>
        </Box>
      </Box>
      <HStack gap={2} wrap justify="end">
        <Button
          variant="secondary"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => setNewVoucherOpen(true)}
        >
          {workbenchCopy.newVoucherAction}
        </Button>
        <Button
          variant="secondary"
          icon={<XCircle size={16} aria-hidden="true" />}
          loading={rejectMutation.isPending}
          disabled={selectedIds.length === 0}
          onClick={() => rejectMutation.mutate(selectedIds)}
        >
          {`${workbenchCopy.rejectSelectedAction} (${selectedIds.length})`}
        </Button>
        <Button
          variant="primary"
          icon={<CheckCheck size={16} aria-hidden="true" />}
          loading={approveMutation.isPending}
          disabled={selectedIds.length === 0}
          onClick={() => approveMutation.mutate(selectedIds)}
        >
          {`${workbenchCopy.approveSelectedAction} (${selectedIds.length})`}
        </Button>
      </HStack>

      <MetricStrip
        label={workbenchCopy.vouchersTitle}
        metrics={[
          { label: workbenchCopy.kpiDraftsLabel, value: draftTotal, tone: "warning" },
          { label: workbenchCopy.kpiQueuedLabel, value: queuedTotal, tone: "brand" },
          { label: workbenchCopy.kpiSyncedLabel, value: syncedTotal, tone: "success" },
          { label: workbenchCopy.kpiTotalLabel, value: allItems.length, tone: "neutral" },
        ]}
      />

      <Card>
        <Stack gap={3}>
          <HStack gap={3} wrap align="end">
            <Box className="ca-filter-search">
              <Input
                placeholder={workbenchCopy.searchNarrationPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Box>
            <Select
              label={workbenchCopy.statusFilterLabel}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "", label: workbenchCopy.statusAll },
                { value: "draft", label: workbenchCopy.statusDraft },
                { value: "queued_for_tally", label: workbenchCopy.statusQueued },
                { value: "synced_to_tally", label: workbenchCopy.statusSynced },
                { value: "sync_failed", label: workbenchCopy.statusFailed },
                { value: "rejected", label: workbenchCopy.statusRejected },
              ]}
            />
          </HStack>
          <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
            <FormField label={workbenchCopy.learnTokenLabel}>
              <Input
                value={learnToken}
                placeholder={workbenchCopy.learnTokenPlaceholder}
                onChange={(e) => setLearnToken(e.target.value)}
              />
            </FormField>
            {ledgerOptions.length > 0 ? (
              <Select
                label={workbenchCopy.learnLedgerLabel}
                value={learnLedger}
                placeholder={workbenchCopy.bankLedgerPlaceholder}
                options={ledgerOptions}
                onChange={(e) => setLearnLedger(e.target.value)}
              />
            ) : (
              <FormField label={workbenchCopy.learnLedgerLabel}>
                <Input value={learnLedger} onChange={(e) => setLearnLedger(e.target.value)} />
              </FormField>
            )}
            <FormField label={workbenchCopy.ruleGstTreatmentLabel}>
              <Input
                value={learnGst}
                placeholder={workbenchCopy.learnGstTreatmentPlaceholder}
                onChange={(e) => setLearnGst(e.target.value)}
              />
            </FormField>
            <FormField label={workbenchCopy.ruleTdsSectionLabel}>
              <Input
                value={learnTds}
                placeholder={workbenchCopy.learnTdsSectionPlaceholder}
                onChange={(e) => setLearnTds(e.target.value)}
              />
            </FormField>
          </Grid>
          <Text variant="caption" tone="muted">
            {workbenchCopy.voucherInspectHint}
          </Text>
        </Stack>
      </Card>

      {vouchersQuery.error instanceof Error && (
        <AlertBanner variant="danger">{vouchersQuery.error.message}</AlertBanner>
      )}

      {vouchersQuery.isLoading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          getRowKey={(row) => row.id}
          selectedKeys={selectedIds}
          isRowSelectable={(row) => row.status === "draft"}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
          onRowClick={(row) => setInspectedVoucher(row)}
          selectAllLabel={workbenchCopy.colSelectAll}
          emptyTitle={workbenchCopy.noDataTitle}
          emptyDescription={workbenchCopy.noDataDescription}
        />
      )}

      <DetailDrawer
        open={inspectedVoucher !== null}
        onClose={() => setInspectedVoucher(null)}
        title={inspectedVoucher ? `${inspectedVoucher.voucher_type} · ${inspectedVoucher.reference}` : workbenchCopy.voucherInspectorTitle}
        subtitle={inspectedVoucher?.narration}
      >
        {inspectedVoucher && (
          <Stack gap={4}>
            <HStack gap={2} wrap align="center">
              <Badge
                variant={STATUS_BADGE[inspectedVoucher.status as keyof typeof STATUS_BADGE] ?? "neutral"}
                dot
              >
                {inspectedVoucher.status}
              </Badge>
              <Badge variant="info">{inspectedVoucher.source_tier}</Badge>
              <Badge variant={inspectedVoucher.confidence >= 0.8 ? "success" : "warning"}>
                {formatPercent(inspectedVoucher.confidence)}
              </Badge>
            </HStack>

            <DetailGrid columns={2}>
              <DetailField label={workbenchCopy.colDate} value={inspectedVoucher.voucher_date} />
              <DetailField label={workbenchCopy.voucherMetaGuid} value={inspectedVoucher.guid} />
              <DetailField
                label={workbenchCopy.voucherTotalDebits}
                value={formatAmount(totalDebitAmount(inspectedVoucher))}
              />
              <DetailField
                label={workbenchCopy.voucherTotalCredits}
                value={formatAmount(totalCreditAmount(inspectedVoucher))}
              />
            </DetailGrid>

            <Stack gap={2}>
              <Text variant="label">{workbenchCopy.voucherDrCrLinesTitle}</Text>
              <Stack gap={2}>
                {inspectedVoucher.lines_json.map((line, idx) => (
                  <Box key={`${String(line.ledger_name)}-${idx}`} className="ca-balance-row">
                    <HStack justify="between" align="center" gap={2}>
                      <HStack gap={2} align="center">
                        <Badge variant={line.is_debit ? "warning" : "info"}>
                          {line.is_debit ? workbenchCopy.voucherDebitTag : workbenchCopy.voucherCreditTag}
                        </Badge>
                        <Text variant="bodySm">{String(line.ledger_name)}</Text>
                      </HStack>
                      <Text variant="label">{formatAmount(String(line.amount))}</Text>
                    </HStack>
                  </Box>
                ))}
              </Stack>
            </Stack>

            {inspectedVoucher.audit_flags_json.length > 0 && (
              <Stack gap={2}>
                <Text variant="label">{workbenchCopy.voucherAuditFlagsTitle}</Text>
                {inspectedVoucher.audit_flags_json.map((flag, idx) => (
                  <AlertBanner key={idx} variant="danger">
                    {`${String(flag.code ?? flag.clause ?? "")}: ${String(flag.detail ?? "")} (${formatAmount(String(flag.amount ?? "0.00"))})`}
                  </AlertBanner>
                ))}
              </Stack>
            )}

            {inspectedVoucher.status === "draft" && (
              <HStack gap={2} justify="end" wrap>
                <Button
                  variant="secondary"
                  icon={<Pencil size={14} aria-hidden="true" />}
                  onClick={() => openEditModal(inspectedVoucher)}
                >
                  {workbenchCopy.editLedgerAction}
                </Button>
                <Button
                  variant="secondary"
                  icon={<XCircle size={14} aria-hidden="true" />}
                  loading={rejectMutation.isPending}
                  onClick={() => rejectMutation.mutate([inspectedVoucher.id])}
                >
                  {workbenchCopy.rejectSelectedAction}
                </Button>
                <Button
                  variant="primary"
                  icon={<CheckCheck size={14} aria-hidden="true" />}
                  loading={approveMutation.isPending}
                  onClick={() => approveMutation.mutate([inspectedVoucher.id])}
                >
                  {workbenchCopy.approveSelectedAction}
                </Button>
              </HStack>
            )}
          </Stack>
        )}
      </DetailDrawer>

      <FormModal
        open={editingVoucher !== null}
        onClose={() => setEditingVoucher(null)}
        title={workbenchCopy.editLedgerTitle}
        submitLabel={workbenchCopy.saveVoucherAction}
        loading={updateMutation.isPending}
        onSubmit={handleEditSubmit}
      >
        <Stack gap={3}>
          {ledgerOptions.length > 0 ? (
            <Select
              label={workbenchCopy.counterpartyLedgerLabel}
              value={editCounterparty}
              options={ledgerOptions}
              onChange={(e) => setEditCounterparty(e.target.value)}
            />
          ) : (
            <FormField label={workbenchCopy.counterpartyLedgerLabel} required>
              <Input
                value={editCounterparty}
                onChange={(e) => setEditCounterparty(e.target.value)}
              />
            </FormField>
          )}
          <FormField label={workbenchCopy.narrationLabel}>
            <Input value={editNarration} onChange={(e) => setEditNarration(e.target.value)} />
          </FormField>
        </Stack>
      </FormModal>

      <FormModal
        open={newVoucherOpen}
        onClose={() => setNewVoucherOpen(false)}
        title={workbenchCopy.newVoucherTitle}
        submitLabel={workbenchCopy.newVoucherAction}
        loading={createManualMutation.isPending}
        onSubmit={handleManualSubmit}
      >
        <Stack gap={3}>
          <Grid columns={{ base: 1, sm: 2 }} gap={3}>
            <FormField label={workbenchCopy.voucherDateLabel} required>
              <Input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                required
              />
            </FormField>
            <Select
              label={workbenchCopy.voucherTypeLabel}
              value={manualType}
              options={[
                { value: "Journal", label: "Journal" },
                { value: "Payment", label: "Payment" },
                { value: "Receipt", label: "Receipt" },
                { value: "Purchase", label: "Purchase" },
                { value: "Sales", label: "Sales" },
                { value: "Contra", label: "Contra" },
              ]}
              onChange={(e) => setManualType(e.target.value as CreateDraftVoucherRequest["voucher_type"])}
            />
          </Grid>
          <Grid columns={{ base: 1, sm: 2 }} gap={3}>
            <FormField label={workbenchCopy.voucherRefLabel} required>
              <Input value={manualRef} onChange={(e) => setManualRef(e.target.value)} required />
            </FormField>
            <FormField label={workbenchCopy.amountLabel} required>
              <Input value={manualAmount} onChange={(e) => setManualAmount(e.target.value)} required />
            </FormField>
          </Grid>
          <Grid columns={{ base: 1, sm: 2 }} gap={3}>
            {ledgerOptions.length > 0 ? (
              <Select
                label={workbenchCopy.debitLedgerLabel}
                value={manualDebitLedger}
                placeholder={workbenchCopy.bankLedgerPlaceholder}
                options={ledgerOptions}
                onChange={(e) => setManualDebitLedger(e.target.value)}
              />
            ) : (
              <FormField label={workbenchCopy.debitLedgerLabel} required>
                <Input
                  value={manualDebitLedger}
                  onChange={(e) => setManualDebitLedger(e.target.value)}
                  required
                />
              </FormField>
            )}
            {ledgerOptions.length > 0 ? (
              <Select
                label={workbenchCopy.creditLedgerLabel}
                value={manualCreditLedger}
                placeholder={workbenchCopy.bankLedgerPlaceholder}
                options={ledgerOptions}
                onChange={(e) => setManualCreditLedger(e.target.value)}
              />
            ) : (
              <FormField label={workbenchCopy.creditLedgerLabel} required>
                <Input
                  value={manualCreditLedger}
                  onChange={(e) => setManualCreditLedger(e.target.value)}
                  required
                />
              </FormField>
            )}
          </Grid>
          <FormField label={workbenchCopy.narrationLabel} required>
            <Input
              value={manualNarration}
              onChange={(e) => setManualNarration(e.target.value)}
              required
            />
          </FormField>
        </Stack>
      </FormModal>
    </Stack>
  );
}

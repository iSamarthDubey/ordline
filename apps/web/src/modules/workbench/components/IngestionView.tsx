"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, Play, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  CodeBadge,
  DataTable,
  DetailField,
  DetailGrid,
  EmptyState,
  FileUploadTrigger,
  FormField,
  Grid,
  HStack,
  Input,
  MetricStrip,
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
  downloadCoreArtifact,
  draftPurchaseFromInvoice,
  draftVoucherFromBankRow,
  extractBankPdfToCsv,
  extractPdfText,
  ingestBankCsv,
  ingestGstr2bJson,
  ingestInvoiceText,
  listDocuments,
  listTallyLedgers,
  reconcileBrs,
  type BankReconciliationReport,
  type BankTxnForRecon,
  type BookPaymentRecord,
  type GSTInvoiceRecord,
  type IngestBankCSVResponse,
  type VoucherResponse,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";
import { formatAmount } from "@/modules/workbench/format";

export function IngestionView() {
  const { activeClientId, activeClient, period: globalPeriod } = useClientWorkspace();
  const queryClient = useQueryClient();

  const [openingBalance, setOpeningBalance] = useState("");
  const [bankLedger, setBankLedger] = useState("");
  const [csvFilename, setCsvFilename] = useState("");
  const [csvText, setCsvText] = useState("");
  const [pdfPassword, setPdfPassword] = useState("");
  const [extractedPdfPreview, setExtractedPdfPreview] = useState("");
  const [showBankRawText, setShowBankRawText] = useState(false);
  const [showInvoiceRawText, setShowInvoiceRawText] = useState(false);
  const [ingestResult, setIngestResult] = useState<IngestBankCSVResponse | null>(null);
  const [drafts, setDrafts] = useState<VoucherResponse[]>([]);

  const [invoiceFilename, setInvoiceFilename] = useState("");
  const [invoicePeriodOverride, setInvoicePeriodOverride] = useState<string | null>(null);
  const [invoiceText, setInvoiceText] = useState("");
  const [savedInvoice, setSavedInvoice] = useState<{ documentId: number; invoice: GSTInvoiceRecord } | null>(null);
  const [supplierLedger, setSupplierLedger] = useState("");
  const [expenseLedger, setExpenseLedger] = useState("");
  const [purchaseVoucherDate, setPurchaseVoucherDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isMsmeVendor, setIsMsmeVendor] = useState(false);
  const [daysUnpaid, setDaysUnpaid] = useState("0");
  const [blockedItcCategory, setBlockedItcCategory] = useState(false);

  const [brsAccount, setBrsAccount] = useState("");
  const [brsPeriodOverride, setBrsPeriodOverride] = useState<string | null>(null);
  const invoicePeriod = invoicePeriodOverride ?? globalPeriod;
  const brsPeriod = brsPeriodOverride ?? globalPeriod;
  const [brsBankLines, setBrsBankLines] = useState<BankTxnForRecon[]>([]);
  const [brsBookPayments, setBrsBookPayments] = useState<BookPaymentRecord[]>([]);
  const [brsBankLabel, setBrsBankLabel] = useState("");
  const [brsBooksLabel, setBrsBooksLabel] = useState("");
  const [brsReport, setBrsReport] = useState<BankReconciliationReport | null>(null);

  const ledgersQuery = useQuery({
    queryKey: ["tally-ledgers", activeClientId],
    queryFn: () => listTallyLedgers(activeClientId!),
    enabled: activeClientId !== null,
  });

  const documentsQuery = useQuery({
    queryKey: ["documents", activeClientId],
    queryFn: () => listDocuments(activeClientId!),
    enabled: activeClientId !== null,
  });

  const allLedgerOptions = useMemo(
    () => (ledgersQuery.data ?? []).map((l) => ({ value: l.ledger_name, label: l.ledger_name })),
    [ledgersQuery.data],
  );

  const bankLedgerOptions = useMemo(() => {
    const all = ledgersQuery.data ?? [];
    const banks = all.filter((l) => l.parent_group.toLowerCase().includes("bank"));
    const source = banks.length > 0 ? banks : all;
    return source.map((l) => ({ value: l.ledger_name, label: l.ledger_name }));
  }, [ledgersQuery.data]);

  const resolvedBankLedger = bankLedger || bankLedgerOptions[0]?.value || "";

  const runBankIngestAndDraft = async (
    filename: string,
    csvContent: string,
    openingBal: string,
  ) => {
    if (!csvContent.trim()) {
      throw new Error(workbenchCopy.noFileSelected);
    }
    if (!resolvedBankLedger.trim()) {
      throw new Error(workbenchCopy.bankLedgerPlaceholder);
    }
    const verified = await ingestBankCsv({
      client_id: activeClientId!,
      filename: filename || `bank-${Date.now()}.csv`,
      opening_balance: openingBal.trim() || "0.00",
      csv_text: csvContent,
    });
    setIngestResult(verified);

    const parsedRows = parseCsvObjects(csvContent);
    const created: VoucherResponse[] = [];
    for (let i = 0; i < parsedRows.length; i += 1) {
      const row = parsedRows[i];
      const draft = await draftVoucherFromBankRow({
        client_id: activeClientId!,
        document_id: verified.document_id,
        bank_ledger: resolvedBankLedger.trim(),
        fallback_ledger: "Suspense Account",
        row: {
          row_no: i + 1,
          txn_date: row.tx_date ?? "",
          narration: row.narration ?? "",
          reference: row.reference || `ROW-${i + 1}`,
          debit: row.debit || "0.00",
          credit: row.credit || "0.00",
          balance: row.balance ?? "0.00",
        },
      });
      created.push(draft);
    }
    return created;
  };

  const bankMutation = useMutation({
    mutationFn: () => runBankIngestAndDraft(csvFilename, csvText, openingBalance),
    onSuccess: async (created) => {
      setDrafts(created);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(workbenchCopy.draftedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleBankCsvFile = async (file: File) => {
    const content = await file.text();
    setCsvFilename(file.name);
    setCsvText(content);
    if (!resolvedBankLedger.trim()) {
      toast.info(workbenchCopy.bankLedgerPlaceholder);
      return;
    }
    try {
      const created = await runBankIngestAndDraft(file.name, content, openingBalance);
      setDrafts(created);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(workbenchCopy.draftedToast);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    }
  };

  const pdfMutation = useMutation({
    mutationFn: async (file: File) => {
      const res = await extractBankPdfToCsv(file, pdfPassword || undefined);
      setExtractedPdfPreview(res.masked_text);
      setCsvFilename(res.filename);
      setCsvText(res.csv_text);
      const nextOpening = !openingBalance.trim() && res.opening_balance
        ? res.opening_balance
        : openingBalance;
      if (!openingBalance.trim() && res.opening_balance) {
        setOpeningBalance(res.opening_balance);
      }
      if (!resolvedBankLedger.trim()) {
        toast.info(`${workbenchCopy.pdfExtractedToast} (${res.row_count})`);
        return null;
      }
      const created = await runBankIngestAndDraft(res.filename, res.csv_text, nextOpening);
      return { rowCount: res.row_count, created };
    },
    onSuccess: async (result) => {
      if (!result) return;
      setDrafts(result.created);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(`${workbenchCopy.draftedToast} (${result.rowCount})`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const invoicePdfMutation = useMutation({
    mutationFn: async (file: File) => {
      const res = await extractPdfText(file, pdfPassword || undefined);
      setInvoiceFilename(res.filename);
      setInvoiceText(res.masked_text);
      if (!activeClient?.gstin) {
        toast.info(workbenchCopy.missingClientGstin);
        return null;
      }
      return ingestInvoiceText({
        client_id: activeClientId!,
        filename: res.filename || `invoice-${Date.now()}.txt`,
        recipient_gstin: activeClient.gstin,
        return_period: invoicePeriod,
        invoice_text: res.masked_text,
      });
    },
    onSuccess: async (ingested) => {
      if (!ingested) return;
      setSavedInvoice({ documentId: ingested.document_id, invoice: ingested.invoice });
      setInvoiceText("");
      setInvoiceFilename("");
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(workbenchCopy.invoiceSavedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const invoiceMutation = useMutation({
    mutationFn: async () => {
      if (!activeClient?.gstin) {
        throw new Error(workbenchCopy.missingClientGstin);
      }
      return ingestInvoiceText({
        client_id: activeClientId!,
        filename: invoiceFilename.trim() || `invoice-${Date.now()}.txt`,
        recipient_gstin: activeClient.gstin,
        return_period: invoicePeriod,
        invoice_text: invoiceText,
      });
    },
    onSuccess: async (res) => {
      setSavedInvoice({ documentId: res.document_id, invoice: res.invoice });
      setInvoiceText("");
      setInvoiceFilename("");
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(workbenchCopy.invoiceSavedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const purchaseVoucherMutation = useMutation({
    mutationFn: () => {
      if (!savedInvoice) {
        throw new Error(workbenchCopy.noFileSelected);
      }
      return draftPurchaseFromInvoice({
        client_id: activeClientId!,
        document_id: savedInvoice.documentId,
        voucher_date: purchaseVoucherDate.replaceAll("-", ""),
        supplier_ledger: supplierLedger.trim(),
        expense_ledger: expenseLedger.trim(),
        invoice: savedInvoice.invoice,
        is_msme_vendor: isMsmeVendor,
        days_unpaid: Number.parseInt(daysUnpaid, 10) || 0,
        blocked_itc_category: blockedItcCategory,
      });
    },
    onSuccess: async (created) => {
      setDrafts((prev) => [created, ...prev]);
      setSavedInvoice(null);
      await queryClient.invalidateQueries({ queryKey: ["vouchers", activeClientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
      toast.success(workbenchCopy.purchaseVoucherCreatedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const gstr2bMutation = useMutation({
    mutationFn: async (file: File) => {
      const rawJson = await file.text();
      return ingestGstr2bJson({
        client_id: activeClientId!,
        filename: file.name,
        raw_json: rawJson,
        recipient_gstin: activeClient?.gstin ?? null,
        return_period: invoicePeriod || null,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["documents", activeClientId] });
      toast.success(workbenchCopy.gstr2bSavedToast);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const brsMutation = useMutation({
    mutationFn: () =>
      reconcileBrs({
        account_masked: brsAccount.trim(),
        period_label: brsPeriod.trim(),
        bank_lines: brsBankLines,
        ledger_payments: brsBookPayments,
        tolerance: "1.00",
      }),
    onSuccess: setBrsReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleBrsBankFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as BankTxnForRecon[];
      setBrsBankLines(Array.isArray(parsed) ? parsed : []);
    } else {
      const rows = parseCsvObjects(raw);
      setBrsBankLines(
        rows.map((r) => ({
          reference: r.reference ?? "",
          debit: r.debit || "0.00",
        })),
      );
    }
    setBrsBankLabel(file.name);
  };

  const handleBrsBooksFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as BookPaymentRecord[];
      setBrsBookPayments(Array.isArray(parsed) ? parsed : []);
    } else {
      const rows = parseCsvObjects(raw);
      setBrsBookPayments(
        rows.map((r) => ({
          reference: r.reference ?? "",
          party_name: r.party_name || r.vendor_name || r.ledger_name || "",
          amount: r.amount || "0.00",
        })),
      );
    }
    setBrsBooksLabel(file.name);
  };

  const handleDownloadBrsExcel = async () => {
    try {
      await downloadCoreArtifact(
        "/api/v1/reconcile/brs/workbook",
        {
          account_masked: brsAccount.trim(),
          period_label: brsPeriod.trim(),
          bank_lines: brsBankLines,
          ledger_payments: brsBookPayments,
          tolerance: "1.00",
        },
        `brs-${brsPeriod || "report"}.xlsx`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    }
  };

  if (activeClientId === null) {
    return <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />;
  }

  const documents = documentsQuery.data ?? [];

  return (
    <Stack gap={5}>
      <PageHeader title={workbenchCopy.bankUploadTitle} subtitle={workbenchCopy.bankUploadHint} />

      <Tabs defaultValue="bank">
        <TabsList>
          <TabsTrigger value="bank">{workbenchCopy.tabBankStatement}</TabsTrigger>
          <TabsTrigger value="invoice">{workbenchCopy.tabPurchaseInvoice}</TabsTrigger>
          <TabsTrigger value="gstr2b">{workbenchCopy.tabGstr2bUpload}</TabsTrigger>
          <TabsTrigger value="brs">{workbenchCopy.tabBrsRecon}</TabsTrigger>
        </TabsList>

        <TabsContent value="bank">
          <Card>
            <Stack gap={4}>
              <Grid columns={{ base: 1, sm: 3 }} gap={4}>
                <FormField label={workbenchCopy.openingBalanceLabel}>
                  <Input
                    value={openingBalance}
                    placeholder={workbenchCopy.openingBalancePlaceholder}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                  />
                </FormField>
                {bankLedgerOptions.length > 0 ? (
                  <Select
                    label={workbenchCopy.bankLedgerLabel}
                    value={resolvedBankLedger}
                    placeholder={workbenchCopy.bankLedgerPlaceholder}
                    options={bankLedgerOptions}
                    onChange={(e) => setBankLedger(e.target.value)}
                  />
                ) : (
                  <FormField label={workbenchCopy.bankLedgerLabel}>
                    <Input
                      value={resolvedBankLedger}
                      placeholder={workbenchCopy.bankLedgerPlaceholder}
                      onChange={(e) => setBankLedger(e.target.value)}
                    />
                  </FormField>
                )}
                <FormField label={workbenchCopy.pdfPasswordLabel}>
                  <Input
                    type="password"
                    value={pdfPassword}
                    placeholder={workbenchCopy.pdfPasswordPlaceholder}
                    onChange={(e) => setPdfPassword(e.target.value)}
                  />
                </FormField>
              </Grid>

              <HStack gap={3} align="center" wrap>
                <FileUploadTrigger accept=".csv,text/csv" onFileSelect={(f) => void handleBankCsvFile(f)}>
                  <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                    {workbenchCopy.uploadBankCsvAction}
                  </Button>
                </FileUploadTrigger>
                <FileUploadTrigger accept=".pdf,application/pdf" onFileSelect={(f) => pdfMutation.mutate(f)}>
                  <Button
                    variant="secondary"
                    icon={<FileUp size={16} aria-hidden="true" />}
                    loading={pdfMutation.isPending}
                  >
                    {workbenchCopy.uploadBankPdfAction}
                  </Button>
                </FileUploadTrigger>
                <Text variant="bodySm" tone="muted">
                  {csvFilename || workbenchCopy.noFileSelected}
                </Text>
              </HStack>

              {extractedPdfPreview && (
                <HStack gap={2} align="center" justify="between">
                  <Badge variant="success">{workbenchCopy.rawTextReadyBadge}</Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowBankRawText((prev) => !prev)}
                  >
                    {showBankRawText ? workbenchCopy.hideRawTextAction : workbenchCopy.showRawTextAction}
                  </Button>
                </HStack>
              )}

              {extractedPdfPreview && showBankRawText && (
                <Textarea rows={5} value={extractedPdfPreview} readOnly />
              )}

              <HStack justify="end">
                <Button
                  variant="primary"
                  icon={<Play size={16} aria-hidden="true" />}
                  loading={bankMutation.isPending}
                  disabled={!csvText.trim() || !resolvedBankLedger.trim()}
                  onClick={() => bankMutation.mutate()}
                >
                  {workbenchCopy.ingestAndDraftAction}
                </Button>
              </HStack>
            </Stack>
          </Card>
        </TabsContent>

        <TabsContent value="invoice">
          <Card>
            <Stack gap={4}>
              {!activeClient?.gstin && (
                <AlertBanner variant="warning">{workbenchCopy.missingClientGstin}</AlertBanner>
              )}
              <Grid columns={{ base: 1, sm: 2 }} gap={4}>
                <FormField label={workbenchCopy.invoiceFilenameLabel}>
                  <Input
                    value={invoiceFilename}
                    placeholder={workbenchCopy.invoiceFilenamePlaceholder}
                    onChange={(e) => setInvoiceFilename(e.target.value)}
                  />
                </FormField>
                <FormField label={workbenchCopy.periodLabel}>
                  <Input
                    value={invoicePeriod}
                    onChange={(e) => setInvoicePeriodOverride(e.target.value)}
                  />
                </FormField>
              </Grid>
              <HStack gap={3} align="center" justify="between" wrap>
                <HStack gap={3} align="center" wrap>
                  <FileUploadTrigger
                    accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                    onFileSelect={(f) => invoicePdfMutation.mutate(f)}
                  >
                    <Button
                      variant="secondary"
                      icon={<FileUp size={16} aria-hidden="true" />}
                      loading={invoicePdfMutation.isPending}
                    >
                      {workbenchCopy.invoiceUploadPdfAction}
                    </Button>
                  </FileUploadTrigger>
                  {invoiceText.trim() ? (
                    <Badge variant="success">{workbenchCopy.rawTextReadyBadge}</Badge>
                  ) : (
                    <Text variant="bodySm" tone="muted">
                      {workbenchCopy.noFileSelected}
                    </Text>
                  )}
                </HStack>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowInvoiceRawText((prev) => !prev)}
                >
                  {showInvoiceRawText ? workbenchCopy.hideRawTextAction : workbenchCopy.showRawTextAction}
                </Button>
              </HStack>
              {showInvoiceRawText && (
                <FormField label={workbenchCopy.invoiceTextLabel}>
                  <Textarea
                    rows={6}
                    value={invoiceText}
                    onChange={(e) => setInvoiceText(e.target.value)}
                  />
                </FormField>
              )}
              <HStack justify="end">
                <Button
                  variant="primary"
                  loading={invoiceMutation.isPending}
                  disabled={!invoiceText.trim() || !activeClient?.gstin}
                  onClick={() => invoiceMutation.mutate()}
                >
                  {workbenchCopy.ingestInvoiceAction}
                </Button>
              </HStack>
            </Stack>
          </Card>

          {savedInvoice && (
            <Card>
              <CardHeader title={workbenchCopy.purchaseVoucherTitle} />
              <Stack gap={4}>
                <DetailGrid columns={4}>
                  <DetailField label={workbenchCopy.colInvoiceNo} value={savedInvoice.invoice.invoice_number} />
                  <DetailField label={workbenchCopy.colGstinSupplier} value={savedInvoice.invoice.supplier_gstin} />
                  <DetailField
                    label={workbenchCopy.colTaxableValue}
                    value={formatAmount(savedInvoice.invoice.taxable_value)}
                  />
                  <DetailField
                    label={workbenchCopy.colIgst}
                    value={formatAmount(
                      Number(savedInvoice.invoice.igst ?? 0) +
                        Number(savedInvoice.invoice.cgst ?? 0) +
                        Number(savedInvoice.invoice.sgst ?? 0),
                    )}
                  />
                </DetailGrid>
                <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                  {allLedgerOptions.length > 0 ? (
                    <Select
                      label={workbenchCopy.supplierLedgerLabel}
                      value={supplierLedger}
                      placeholder={workbenchCopy.bankLedgerPlaceholder}
                      options={allLedgerOptions}
                      onChange={(e) => setSupplierLedger(e.target.value)}
                    />
                  ) : (
                    <FormField label={workbenchCopy.supplierLedgerLabel} required>
                      <Input value={supplierLedger} onChange={(e) => setSupplierLedger(e.target.value)} />
                    </FormField>
                  )}
                  {allLedgerOptions.length > 0 ? (
                    <Select
                      label={workbenchCopy.expenseLedgerLabel}
                      value={expenseLedger}
                      placeholder={workbenchCopy.bankLedgerPlaceholder}
                      options={allLedgerOptions}
                      onChange={(e) => setExpenseLedger(e.target.value)}
                    />
                  ) : (
                    <FormField label={workbenchCopy.expenseLedgerLabel} required>
                      <Input value={expenseLedger} onChange={(e) => setExpenseLedger(e.target.value)} />
                    </FormField>
                  )}
                  <FormField label={workbenchCopy.voucherDateLabel}>
                    <Input
                      type="date"
                      value={purchaseVoucherDate}
                      onChange={(e) => setPurchaseVoucherDate(e.target.value)}
                    />
                  </FormField>
                </Grid>
                <Grid columns={{ base: 1, sm: 3 }} gap={3} align="center">
                  <Checkbox
                    checked={isMsmeVendor}
                    label={workbenchCopy.isMsmeVendorLabel}
                    onChange={(e) => setIsMsmeVendor(e.target.checked)}
                  />
                  <FormField label={workbenchCopy.daysUnpaidLabel}>
                    <Input
                      value={daysUnpaid}
                      disabled={!isMsmeVendor}
                      onChange={(e) => setDaysUnpaid(e.target.value)}
                    />
                  </FormField>
                  <Checkbox
                    checked={blockedItcCategory}
                    label={workbenchCopy.blockedItcLabel}
                    onChange={(e) => setBlockedItcCategory(e.target.checked)}
                  />
                </Grid>
                <HStack justify="end">
                  <Button
                    variant="primary"
                    loading={purchaseVoucherMutation.isPending}
                    disabled={!supplierLedger.trim() || !expenseLedger.trim()}
                    onClick={() => purchaseVoucherMutation.mutate()}
                  >
                    {workbenchCopy.draftPurchaseVoucherAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="gstr2b">
          <Card>
            <Stack gap={4}>
              <Grid columns={{ base: 1, sm: 2 }} gap={4}>
                <FormField label={workbenchCopy.periodLabel}>
                  <Input
                    value={invoicePeriod}
                    onChange={(e) => setInvoicePeriodOverride(e.target.value)}
                  />
                </FormField>
                <HStack align="end">
                  <FileUploadTrigger
                    accept=".json,application/json"
                    onFileSelect={(f) => gstr2bMutation.mutate(f)}
                  >
                    <Button
                      variant="primary"
                      icon={<Upload size={16} aria-hidden="true" />}
                      loading={gstr2bMutation.isPending}
                    >
                      {workbenchCopy.uploadGstr2bAction}
                    </Button>
                  </FileUploadTrigger>
                </HStack>
              </Grid>
            </Stack>
          </Card>
        </TabsContent>

        <TabsContent value="brs">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <Grid columns={{ base: 1, sm: 2 }} gap={4}>
                  <FormField label={workbenchCopy.brsAccountLabel}>
                    <Input value={brsAccount} onChange={(e) => setBrsAccount(e.target.value)} />
                  </FormField>
                  <FormField label={workbenchCopy.brsPeriodLabel}>
                    <Input value={brsPeriod} onChange={(e) => setBrsPeriodOverride(e.target.value)} />
                  </FormField>
                </Grid>
                <HStack gap={3} wrap align="center">
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleBrsBankFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadBrsBankAction}
                    </Button>
                  </FileUploadTrigger>
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleBrsBooksFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadBrsBooksAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {brsBankLabel || brsBooksLabel
                      ? `${brsBankLabel || "-"} (${brsBankLines.length}) / ${brsBooksLabel || "-"} (${brsBookPayments.length})`
                      : workbenchCopy.noFileSelected}
                  </Text>
                </HStack>
                <HStack justify="end" gap={2}>
                  <Button
                    variant="secondary"
                    icon={<Download size={16} aria-hidden="true" />}
                    disabled={brsBankLines.length === 0 || brsAccount.trim().length < 4}
                    onClick={() => void handleDownloadBrsExcel()}
                  >
                    {workbenchCopy.downloadBrsExcelAction}
                  </Button>
                  <Button
                    variant="primary"
                    icon={<Play size={16} aria-hidden="true" />}
                    loading={brsMutation.isPending}
                    disabled={brsBankLines.length === 0 || brsAccount.trim().length < 4}
                    onClick={() => brsMutation.mutate()}
                  >
                    {workbenchCopy.runBrsAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>
            {brsReport && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.tabBrsRecon}
                  metrics={[
                    { label: workbenchCopy.brsMetricMatched, value: brsReport.matched_count, tone: "success" },
                    { label: workbenchCopy.brsMetricMismatch, value: brsReport.mismatch_count, tone: "danger" },
                    { label: workbenchCopy.brsMetricBankOnly, value: brsReport.unmatched_bank_count, tone: "warning" },
                    { label: workbenchCopy.brsMetricBooksOnly, value: brsReport.unmatched_ledger_count, tone: "neutral" },
                  ]}
                />
                <DataTable
                  columns={[
                    {
                      key: "ref",
                      label: workbenchCopy.colReference,
                      render: (f) => <CodeBadge>{f.reference}</CodeBadge>,
                    },
                    {
                      key: "status",
                      label: workbenchCopy.colStatus,
                      render: (f) => (
                        <Badge variant={f.status === "matched" ? "success" : "danger"}>
                          {f.status}
                        </Badge>
                      ),
                    },
                    {
                      key: "detail",
                      label: workbenchCopy.colDetail,
                      render: (f) => <Text variant="bodySm">{f.detail}</Text>,
                    },
                  ]}
                  rows={brsReport.findings}
                  getRowKey={(f, idx) => `${f.reference}-${idx}`}
                />
              </Stack>
            )}
          </Stack>
        </TabsContent>
      </Tabs>

      {bankMutation.error instanceof Error && (
        <AlertBanner variant="danger">{bankMutation.error.message}</AlertBanner>
      )}

      {ingestResult && (
        <Card>
          <HStack justify="between" align="center" wrap gap={3}>
            <HStack gap={2} align="center">
              <Badge variant={ingestResult.verification.verified ? "success" : "danger"}>
                {String(ingestResult.verification.closing_balance)}
              </Badge>
              <CodeBadge>{ingestResult.verification.basis_digest.slice(0, 16)}</CodeBadge>
            </HStack>
            <Text variant="caption" tone="muted">
              {String(ingestResult.verification.row_count)}
            </Text>
          </HStack>
        </Card>
      )}

      {drafts.length > 0 && (
        <DataTable
          columns={[
            {
              key: "ref",
              label: workbenchCopy.colReference,
              render: (v) => <CodeBadge>{v.reference}</CodeBadge>,
            },
            {
              key: "tier",
              label: workbenchCopy.colTier,
              render: (v) => <Badge variant="info">{v.source_tier}</Badge>,
            },
            {
              key: "narration",
              label: workbenchCopy.colNarration,
              render: (v) => <Text variant="bodySm">{v.narration}</Text>,
            },
            {
              key: "ledger",
              label: workbenchCopy.colCounterparty,
              render: (v) => (
                <Badge variant={v.confidence >= 0.8 ? "success" : "warning"}>
                  {v.lines_json.map((l) => String(l.ledger_name)).join(" / ")}
                </Badge>
              ),
            },
          ]}
          rows={drafts}
          getRowKey={(v) => v.id}
        />
      )}

      <Card>
        <CardHeader title={workbenchCopy.documentVaultTitle} />
        <DataTable
          columns={[
            {
              key: "type",
              label: workbenchCopy.colDocType,
              render: (doc) => <Badge variant="neutral">{doc.doc_type}</Badge>,
            },
            {
              key: "filename",
              label: workbenchCopy.colFilename,
              render: (doc) => <Text variant="label">{doc.filename}</Text>,
            },
            {
              key: "digest",
              label: workbenchCopy.colSha256,
              render: (doc) => (
                <CodeBadge>{doc.basis_digest ? doc.basis_digest.slice(0, 12) : String(doc.id)}</CodeBadge>
              ),
            },
            {
              key: "verified",
              label: workbenchCopy.colStatus,
              align: "right",
              render: (doc) => (
                <Badge variant={doc.math_verified ? "success" : "warning"}>
                  {doc.math_verified ? workbenchCopy.brsMetricMatched : workbenchCopy.statusFailed}
                </Badge>
              ),
            },
          ]}
          rows={documents}
          getRowKey={(doc) => doc.id}
          emptyTitle={workbenchCopy.documentVaultTitle}
          emptyDescription={workbenchCopy.documentVaultEmpty}
        />
      </Card>
    </Stack>
  );
}

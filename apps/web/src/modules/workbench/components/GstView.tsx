"use client";

import { useMutation } from "@tanstack/react-query";
import { Download, Play, Sparkles, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { workbenchCopy } from "@/config/workbench-copy";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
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
} from "@/design-system";
import {
  downloadCoreArtifact,
  ingestGstr2bJson,
  previewGstr3b,
  reconcileClientGstr2b,
  reconcileGstr2b,
  type GSTInvoiceRecord,
  type GSTReconciliationReport,
  type GSTR3BSummary,
  type OutwardSupplyRecord,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";
import { formatAmount } from "@/modules/workbench/format";

function parseInvoiceRows(raw: string, isJson: boolean, gstin: string, period: string): GSTInvoiceRecord[] {
  if (isJson) {
    const parsed = JSON.parse(raw) as GSTInvoiceRecord[];
    return Array.isArray(parsed) ? parsed : [];
  }
  return parseCsvObjects(raw).map((r) => ({
    supplier_gstin: r.supplier_gstin ?? "",
    recipient_gstin: r.recipient_gstin || gstin,
    return_period: r.return_period || period,
    invoice_number: r.invoice_number ?? "",
    taxable_value: r.taxable_value || "0.00",
    igst: r.igst || "0.00",
    cgst: r.cgst || "0.00",
    sgst: r.sgst || "0.00",
  }));
}

export function GstView() {
  const { activeClientId, activeClient, period, setPeriod, openCopilot } = useClientWorkspace();
  const [gstinOverride, setGstinOverride] = useState<{ clientId: number | null; value: string } | null>(null);
  const [bucketFilter, setBucketFilter] = useState("");
  const [purchaseRecords, setPurchaseRecords] = useState<GSTInvoiceRecord[]>([]);
  const [gstr2bRecords, setGstr2bRecords] = useState<GSTInvoiceRecord[]>([]);
  const [purchaseLabel, setPurchaseLabel] = useState("");
  const [gstr2bLabel, setGstr2bLabel] = useState("");
  const [showAdHocFiles, setShowAdHocFiles] = useState(false);
  const [report, setReport] = useState<GSTReconciliationReport | null>(null);

  const [outwardSupplies, setOutwardSupplies] = useState<OutwardSupplyRecord[]>([]);
  const [eligibleItc, setEligibleItc] = useState<GSTInvoiceRecord[]>([]);
  const [outwardLabel, setOutwardLabel] = useState("");
  const [itcLabel, setItcLabel] = useState("");
  const [gstr3bSummary, setGstr3bSummary] = useState<GSTR3BSummary | null>(null);

  const gstin = gstinOverride?.clientId === activeClientId ? gstinOverride.value : (activeClient?.gstin ?? "");

  const vaultReconMutation = useMutation({
    mutationFn: () => reconcileClientGstr2b(activeClientId!, period),
    onSuccess: setReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const fileReconMutation = useMutation({
    mutationFn: () =>
      reconcileGstr2b({
        return_period: period,
        recipient_gstin: gstin,
        purchase_register: purchaseRecords,
        gstr2b_entries: gstr2bRecords,
        tolerance: "1.00",
      }),
    onSuccess: setReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const gstr3bMutation = useMutation({
    mutationFn: () =>
      previewGstr3b({
        gstin,
        return_period: period,
        outward_supplies: outwardSupplies,
        eligible_itc_invoices: eligibleItc,
      }),
    onSuccess: setGstr3bSummary,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handlePurchaseFile = async (file: File) => {
    const raw = await file.text();
    setPurchaseRecords(parseInvoiceRows(raw, file.name.toLowerCase().endsWith(".json"), gstin, period));
    setPurchaseLabel(file.name);
  };

  const handleGstr2bFile = async (file: File) => {
    const raw = await file.text();
    const saved = await ingestGstr2bJson({
      client_id: activeClientId!,
      filename: file.name,
      raw_json: raw,
      recipient_gstin: gstin || null,
      return_period: period || null,
    });
    setGstr2bRecords(saved.invoices);
    setGstr2bLabel(file.name);
    toast.success(workbenchCopy.gstr2bSavedToast);
  };

  const handleOutwardFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as OutwardSupplyRecord[];
      setOutwardSupplies(Array.isArray(parsed) ? parsed : []);
    } else {
      setOutwardSupplies(
        parseCsvObjects(raw).map((r) => ({
          invoice_number: r.invoice_number ?? "",
          taxable_value: r.taxable_value || "0.00",
          igst: r.igst || "0.00",
          cgst: r.cgst || "0.00",
          sgst: r.sgst || "0.00",
        })),
      );
    }
    setOutwardLabel(file.name);
  };

  const handleItcFile = async (file: File) => {
    const raw = await file.text();
    setEligibleItc(parseInvoiceRows(raw, file.name.toLowerCase().endsWith(".json"), gstin, period));
    setItcLabel(file.name);
  };

  const handleDownloadStoredExcel = async () => {
    try {
      await downloadCoreArtifact(
        "/api/v1/reconcile/gstr2b/from-client/workbook",
        { client_id: activeClientId, return_period: period, tolerance: "1.00" },
        `gstr2b-${period}.xlsx`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    }
  };

  const handleDownloadUploadedExcel = async () => {
    try {
      await downloadCoreArtifact(
        "/api/v1/reconcile/gstr2b/workbook",
        {
          return_period: period,
          recipient_gstin: gstin,
          purchase_register: purchaseRecords,
          gstr2b_entries: gstr2bRecords,
          tolerance: "1.00",
        },
        `gstr2b-${period}.xlsx`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    }
  };

  if (activeClientId === null) {
    return <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />;
  }

  return (
    <Stack gap={5}>
      <PageHeader title={workbenchCopy.gstr2bTitle} subtitle={workbenchCopy.gstr2bSubtitle} />

      {!activeClient?.gstin && (
        <AlertBanner variant="warning">{workbenchCopy.missingClientGstin}</AlertBanner>
      )}

      <Card>
        <Grid columns={{ base: 1, sm: 2 }} gap={4}>
          <FormField label={workbenchCopy.gstinLabel}>
            <Input
              value={gstin}
              onChange={(e) =>
                setGstinOverride({ clientId: activeClientId, value: e.target.value.toUpperCase() })
              }
            />
          </FormField>
          <FormField label={workbenchCopy.periodLabel}>
            <Input value={period} onChange={(e) => setPeriod(e.target.value)} />
          </FormField>
        </Grid>
      </Card>

      <Tabs defaultValue="gstr2b">
        <TabsList>
          <TabsTrigger value="gstr2b">{workbenchCopy.tabGstr2b}</TabsTrigger>
          <TabsTrigger value="gstr3b">{workbenchCopy.tabGstr3b}</TabsTrigger>
        </TabsList>

        <TabsContent value="gstr2b">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack justify="between" gap={2} wrap>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAdHocFiles((prev) => !prev)}
                  >
                    {showAdHocFiles
                      ? workbenchCopy.gstHideAdHocFilesAction
                      : workbenchCopy.gstShowAdHocFilesAction}
                  </Button>
                  <HStack gap={2} wrap>
                    <Button
                      variant="secondary"
                      icon={<Download size={16} aria-hidden="true" />}
                      disabled={!gstin}
                      onClick={() => void handleDownloadStoredExcel()}
                    >
                      {workbenchCopy.downloadStoredExcelLabel}
                    </Button>
                    <Button
                      variant="primary"
                      icon={<Play size={16} aria-hidden="true" />}
                      loading={vaultReconMutation.isPending}
                      disabled={!gstin}
                      onClick={() => vaultReconMutation.mutate()}
                    >
                      {workbenchCopy.runStoredGstr2bAction}
                    </Button>
                  </HStack>
                </HStack>

                {showAdHocFiles && (
                  <Stack gap={3}>
                    <HStack gap={3} wrap align="center">
                      <FileUploadTrigger
                        accept=".csv,.json,text/csv,application/json"
                        onFileSelect={(f) => {
                          void handlePurchaseFile(f).catch((err) =>
                            toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                          );
                        }}
                      >
                        <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                          {workbenchCopy.uploadPurchaseCsvAction}
                        </Button>
                      </FileUploadTrigger>
                      <FileUploadTrigger
                        accept=".json,application/json"
                        onFileSelect={(f) => {
                          void handleGstr2bFile(f).catch((err) =>
                            toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                          );
                        }}
                      >
                        <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                          {workbenchCopy.uploadGstr2bFileAction}
                        </Button>
                      </FileUploadTrigger>
                      <Text variant="bodySm" tone="muted">
                        {purchaseLabel || gstr2bLabel
                          ? `${purchaseLabel || "-"} / ${gstr2bLabel || "-"}`
                          : workbenchCopy.noFileSelected}
                      </Text>
                    </HStack>

                    <HStack justify="end" gap={2} wrap>
                      {(purchaseRecords.length > 0 || gstr2bRecords.length > 0) && (
                        <Button
                          variant="secondary"
                          icon={<Download size={16} aria-hidden="true" />}
                          disabled={!gstin}
                          onClick={() => void handleDownloadUploadedExcel()}
                        >
                          {workbenchCopy.downloadExcelLabel}
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        icon={<Play size={16} aria-hidden="true" />}
                        loading={fileReconMutation.isPending}
                        disabled={!gstin || (purchaseRecords.length === 0 && gstr2bRecords.length === 0)}
                        onClick={() => fileReconMutation.mutate()}
                      >
                        {workbenchCopy.runUploadedGstr2bAction}
                      </Button>
                    </HStack>
                  </Stack>
                )}
              </Stack>
            </Card>

            {vaultReconMutation.error instanceof Error && (
              <AlertBanner variant="danger">{vaultReconMutation.error.message}</AlertBanner>
            )}
            {fileReconMutation.error instanceof Error && (
              <AlertBanner variant="danger">{fileReconMutation.error.message}</AlertBanner>
            )}

            {report && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.gstr2bTitle}
                  metrics={[
                    { label: workbenchCopy.gstMatchedLabel, value: report.matched_count, tone: "success" },
                    { label: workbenchCopy.gstMismatchLabel, value: report.mismatch_count, tone: "danger" },
                    { label: workbenchCopy.gstMissing2bLabel, value: report.missing_in_2b_count, tone: "warning" },
                    { label: workbenchCopy.gstMissingBooksLabel, value: report.missing_in_books_count, tone: "neutral" },
                  ]}
                />
                <HStack justify="end">
                  <Select
                    size="sm"
                    label={workbenchCopy.gstFilterLabel}
                    value={bucketFilter}
                    onChange={(e) => setBucketFilter(e.target.value)}
                    options={[
                      { value: "", label: workbenchCopy.gstBucketAll },
                      { value: "matched", label: workbenchCopy.gstMatchedLabel },
                      { value: "amount_mismatch", label: workbenchCopy.gstMismatchLabel },
                      { value: "missing_in_2b", label: workbenchCopy.gstMissing2bLabel },
                      { value: "missing_in_books", label: workbenchCopy.gstMissingBooksLabel },
                    ]}
                  />
                </HStack>
                <DataTable
                  columns={[
                    {
                      key: "invoice",
                      label: workbenchCopy.colInvoiceNo,
                      render: (f) => <CodeBadge>{f.invoice_number}</CodeBadge>,
                    },
                    {
                      key: "supplier",
                      label: workbenchCopy.colGstinSupplier,
                      render: (f) => <Text variant="label">{f.supplier_gstin}</Text>,
                    },
                    {
                      key: "status",
                      label: workbenchCopy.colBucket,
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
                    {
                      key: "actions",
                      label: workbenchCopy.colActions,
                      align: "right",
                      render: (f) =>
                        f.status !== "matched" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Sparkles size={14} aria-hidden="true" />}
                            onClick={() =>
                              openCopilot(
                                `Explain GSTR-2B reconciliation status "${f.status}" for invoice ${f.invoice_number} (Supplier GSTIN: ${f.supplier_gstin}): ${f.detail}. What ITC action is required under CGST Sec 16(2)(aa) / Rule 36(4)?`,
                              )
                            }
                          >
                            {workbenchCopy.askAiExplainAction}
                          </Button>
                        ) : null,
                    },
                  ]}
                  rows={
                    bucketFilter
                      ? report.findings.filter((f) => f.status === bucketFilter)
                      : report.findings
                  }
                  getRowKey={(f, idx) => `${f.supplier_gstin}-${f.invoice_number}-${idx}`}
                />
              </Stack>
            )}
          </Stack>
        </TabsContent>

        <TabsContent value="gstr3b">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack gap={3} wrap align="center">
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleOutwardFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadOutwardAction}
                    </Button>
                  </FileUploadTrigger>
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleItcFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadEligibleItcAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {outwardLabel || itcLabel
                      ? `${outwardLabel || "-"} (${outwardSupplies.length}) / ${itcLabel || "-"} (${eligibleItc.length})`
                      : workbenchCopy.noFileSelected}
                  </Text>
                </HStack>
                <HStack justify="end">
                  <Button
                    variant="primary"
                    icon={<Play size={16} aria-hidden="true" />}
                    loading={gstr3bMutation.isPending}
                    disabled={!gstin || (outwardSupplies.length === 0 && eligibleItc.length === 0)}
                    onClick={() => gstr3bMutation.mutate()}
                  >
                    {workbenchCopy.runGstr3bAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {gstr3bSummary && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.tabGstr3b}
                  metrics={[
                    {
                      label: workbenchCopy.gstr3bOutwardTaxable,
                      value: formatAmount(gstr3bSummary.outward_taxable_value),
                      tone: "neutral",
                    },
                    {
                      label: workbenchCopy.gstr3bOutwardTax,
                      value: formatAmount(
                        Number(gstr3bSummary.outward_igst) +
                          Number(gstr3bSummary.outward_cgst) +
                          Number(gstr3bSummary.outward_sgst),
                      ),
                      tone: "brand",
                    },
                    {
                      label: workbenchCopy.gstr3bTotalItc,
                      value: formatAmount(
                        Number(gstr3bSummary.eligible_itc_igst) +
                          Number(gstr3bSummary.eligible_itc_cgst) +
                          Number(gstr3bSummary.eligible_itc_sgst),
                      ),
                      tone: "success",
                    },
                    {
                      label: workbenchCopy.gstr3bNetCash,
                      value: formatAmount(gstr3bSummary.total_net_cash_payable),
                      tone: "warning",
                    },
                  ]}
                />
                <Card>
                  <DetailGrid>
                    <DetailField label={workbenchCopy.gstinLabel} value={gstr3bSummary.gstin} />
                    <DetailField label={workbenchCopy.periodLabel} value={gstr3bSummary.return_period} />
                    <DetailField label={workbenchCopy.gstr3bNetCash} value={gstr3bSummary.total_net_cash_payable} />
                  </DetailGrid>
                </Card>
              </Stack>
            )}
          </Stack>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}

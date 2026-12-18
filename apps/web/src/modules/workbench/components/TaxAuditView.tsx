"use client";

import { useMutation } from "@tanstack/react-query";
import { Download, ShieldCheck, Sparkles, Upload } from "lucide-react";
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
  evaluateClientTaxAudit,
  evaluateTaxAudit,
  generateItrDraft,
  parseAisJson,
  reconcileAisForm16,
  type AISData,
  type ExpenseAuditEntry,
  type Form16Data,
  type Form3CDClauseSummary,
  type ITRDraftDocument,
  type ReconciliationReport,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";
import { formatAmount } from "@/modules/workbench/format";

function nextAyFromFy(fy: string): string {
  const start = Number.parseInt(fy.slice(0, 4), 10);
  if (Number.isNaN(start)) return fy;
  const ayStart = start + 1;
  return `${ayStart}-${String((ayStart + 1) % 100).padStart(2, "0")}`;
}

export function TaxAuditView() {
  const { activeClientId, activeClient, financialYear: globalFy, openCopilot } = useClientWorkspace();
  const [fyOverride, setFyOverride] = useState<string | null>(null);
  const fy = fyOverride ?? globalFy;
  const [labelOverride, setLabelOverride] = useState<{ clientId: number | null; value: string } | null>(null);
  const [uploadedEntries, setUploadedEntries] = useState<ExpenseAuditEntry[]>([]);
  const [auditFilename, setAuditFilename] = useState("");
  const [aisFilename, setAisFilename] = useState("");
  const [aisRawJson, setAisRawJson] = useState("");
  const [auditReport, setAuditReport] = useState<Form3CDClauseSummary | null>(null);
  const [aisResult, setAisResult] = useState<AISData | null>(null);

  const [employerName, setEmployerName] = useState("");
  const [employerTanOverride, setEmployerTanOverride] = useState<{ clientId: number | null; value: string } | null>(null);
  const [employeeName, setEmployeeName] = useState("");
  const [employeePanMasked, setEmployeePanMasked] = useState("");
  const [grossSalary, setGrossSalary] = useState("");
  const [standardDeduction, setStandardDeduction] = useState("75000.00");
  const [chapterVia, setChapterVia] = useState("0.00");
  const [tdsDeducted, setTdsDeducted] = useState("");
  const [regime, setRegime] = useState<"new" | "old">("new");
  const [itrForm, setItrForm] = useState<"ITR-1" | "ITR-4">("ITR-1");
  const [computedTax, setComputedTax] = useState("");
  const [reconReport, setReconReport] = useState<ReconciliationReport | null>(null);
  const [itrDraft, setItrDraft] = useState<ITRDraftDocument | null>(null);

  const clientLabel = labelOverride?.clientId === activeClientId ? labelOverride.value : (activeClient?.name ?? "");
  const employerTan =
    employerTanOverride?.clientId === activeClientId ? employerTanOverride.value : (activeClient?.tan ?? "");

  const buildForm16Payload = (): Form16Data => ({
    financial_year: fy,
    assessment_year: nextAyFromFy(fy),
    employer_name: employerName.trim(),
    employer_tan: employerTan.trim(),
    employee_pan_masked: employeePanMasked.trim(),
    gross_salary: grossSalary.trim() || "0.00",
    standard_deduction: standardDeduction.trim() || "0.00",
    chapter_via_deductions: chapterVia.trim() || "0.00",
    tds_deducted: tdsDeducted.trim() || "0.00",
  });

  const clientAuditMutation = useMutation({
    mutationFn: () => evaluateClientTaxAudit(activeClientId!, fy),
    onSuccess: setAuditReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const fileAuditMutation = useMutation({
    mutationFn: () =>
      evaluateTaxAudit({
        financial_year: fy,
        client_label: clientLabel,
        entries: uploadedEntries,
      }),
    onSuccess: setAuditReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const aisMutation = useMutation({
    mutationFn: () => parseAisJson(aisRawJson),
    onSuccess: setAisResult,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const reconMutation = useMutation({
    mutationFn: () =>
      reconcileAisForm16({
        financial_year: fy,
        client_label: clientLabel || employeeName.trim(),
        form16: employerName.trim() && employerTan.trim() && employeePanMasked.trim() ? buildForm16Payload() : null,
        ais: aisResult,
      }),
    onSuccess: setReconReport,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const itrMutation = useMutation({
    mutationFn: () =>
      generateItrDraft({
        form16: buildForm16Payload(),
        ais: aisResult,
        regime,
        itr_form: itrForm,
      }),
    onSuccess: setItrDraft,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const handleAuditFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as ExpenseAuditEntry[];
      setUploadedEntries(Array.isArray(parsed) ? parsed : []);
    } else {
      const rows = parseCsvObjects(raw);
      setUploadedEntries(
        rows.map((r) => ({
          voucher_ref: r.voucher_ref ?? "",
          vendor_name: r.vendor_name ?? "",
          amount: r.amount || "0.00",
          payment_mode: (r.payment_mode || "bank") as ExpenseAuditEntry["payment_mode"],
          is_transport_operator: r.is_transport_operator === "true",
          is_msme_micro_or_small: r.is_msme_micro_or_small === "true",
          has_written_msme_agreement: r.has_written_msme_agreement !== "false",
          days_outstanding: Number.parseInt(r.days_outstanding || "0", 10) || 0,
          gst_itc_claimed: r.gst_itc_claimed || "0.00",
          blocked_itc_category: (r.blocked_itc_category || "none") as ExpenseAuditEntry["blocked_itc_category"],
        })),
      );
    }
    setAuditFilename(file.name);
  };

  const handleAisFile = async (file: File) => {
    const raw = await file.text();
    setAisFilename(file.name);
    setAisRawJson(raw);
  };

  const handleDownloadItrJson = () => {
    if (!itrDraft) return;
    const blob = new Blob([JSON.stringify(itrDraft, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${itrForm.toLowerCase()}-${fy}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadForm16Pdf = async () => {
    try {
      await downloadCoreArtifact(
        "/api/v1/reconcile/form16-pdf",
        {
          form16: buildForm16Payload(),
          employee_name: employeeName.trim(),
          computed_tax: computedTax.trim() ? computedTax.trim() : null,
        },
        `form16-part-b-${fy}.pdf`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    }
  };

  if (activeClientId === null) {
    return <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />;
  }

  const form16Ready = Boolean(
    employerName.trim() && employerTan.trim() && employeePanMasked.trim() && grossSalary.trim() && tdsDeducted.trim(),
  );

  const activeError =
    clientAuditMutation.error ??
    fileAuditMutation.error ??
    aisMutation.error ??
    reconMutation.error ??
    itrMutation.error;

  return (
    <Stack gap={5}>
      <PageHeader title={workbenchCopy.taxAuditTitle} subtitle={workbenchCopy.taxAuditSubtitle} />

      {activeError instanceof Error && (
        <AlertBanner variant="danger">{activeError.message}</AlertBanner>
      )}

      <Card>
        <Grid columns={{ base: 1, sm: 2 }} gap={3}>
          <FormField label={workbenchCopy.fyLabel}>
            <Input value={fy} onChange={(e) => setFyOverride(e.target.value)} />
          </FormField>
          <FormField label={workbenchCopy.clientLabelField}>
            <Input
              value={clientLabel}
              onChange={(e) => setLabelOverride({ clientId: activeClientId, value: e.target.value })}
            />
          </FormField>
        </Grid>
      </Card>

      <Tabs defaultValue="form3cd">
        <TabsList>
          <TabsTrigger value="form3cd">{workbenchCopy.tabForm3cd}</TabsTrigger>
          <TabsTrigger value="ais-itr">{workbenchCopy.tabAisItr}</TabsTrigger>
          <TabsTrigger value="form16-pdf">{workbenchCopy.tabForm16Pdf}</TabsTrigger>
        </TabsList>

        <TabsContent value="form3cd">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack gap={3} align="center" wrap>
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleAuditFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadAuditFileAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {auditFilename ? `${auditFilename} (${uploadedEntries.length})` : workbenchCopy.noFileSelected}
                  </Text>
                </HStack>

                <HStack justify="end" gap={2} wrap>
                  <Button
                    variant="secondary"
                    icon={<ShieldCheck size={16} aria-hidden="true" />}
                    loading={fileAuditMutation.isPending}
                    disabled={uploadedEntries.length === 0 || !clientLabel.trim()}
                    onClick={() => fileAuditMutation.mutate()}
                  >
                    {workbenchCopy.runTaxAuditAction}
                  </Button>
                  <Button
                    variant="primary"
                    icon={<ShieldCheck size={16} aria-hidden="true" />}
                    loading={clientAuditMutation.isPending}
                    onClick={() => clientAuditMutation.mutate()}
                  >
                    {workbenchCopy.runClientAuditAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {auditReport && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.taxAuditTitle}
                  metrics={[
                    { label: workbenchCopy.auditMetricFlags, value: auditReport.flag_count, tone: "danger" },
                    {
                      label: workbenchCopy.auditMetric40a3,
                      value: formatAmount(auditReport.disallowed_40a3_total),
                      tone: "warning",
                    },
                    {
                      label: workbenchCopy.auditMetric43bh,
                      value: formatAmount(auditReport.disallowed_43bh_total),
                      tone: "warning",
                    },
                    {
                      label: workbenchCopy.auditMetric175,
                      value: formatAmount(auditReport.blocked_itc_17_5_total),
                      tone: "brand",
                    },
                  ]}
                />
                <DataTable
                  columns={[
                    {
                      key: "clause",
                      label: workbenchCopy.colClause,
                      render: (flag) => <Badge variant="danger">{flag.clause}</Badge>,
                    },
                    {
                      key: "ref",
                      label: workbenchCopy.colReference,
                      render: (flag) => <CodeBadge>{flag.voucher_ref}</CodeBadge>,
                    },
                    {
                      key: "vendor",
                      label: workbenchCopy.colDeductee,
                      render: (flag) => <Text variant="label">{flag.vendor_name}</Text>,
                    },
                    {
                      key: "reason",
                      label: workbenchCopy.colDetail,
                      render: (flag) => <Text variant="bodySm">{flag.reason}</Text>,
                    },
                    {
                      key: "actions",
                      label: workbenchCopy.colActions,
                      align: "right",
                      render: (flag) => (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Sparkles size={14} aria-hidden="true" />}
                          onClick={() =>
                            openCopilot(
                              `Explain Form 3CD ${flag.clause} disallowance for ${flag.vendor_name} (Ref: ${flag.voucher_ref}): "${flag.reason}". What statutory exception or accounting adjustment applies?`,
                            )
                          }
                        >
                          {workbenchCopy.askAiExplainAction}
                        </Button>
                      ),
                    },
                  ]}
                  rows={auditReport.flags}
                  getRowKey={(flag, idx) => `${flag.voucher_ref}-${idx}`}
                />
              </Stack>
            )}
          </Stack>
        </TabsContent>

        <TabsContent value="ais-itr">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack gap={3} align="center" wrap>
                  <FileUploadTrigger
                    accept=".json,application/json"
                    onFileSelect={(f) => {
                      void handleAisFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadAisFileAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {aisFilename || workbenchCopy.noFileSelected}
                  </Text>
                </HStack>
                <HStack justify="end">
                  <Button
                    variant="secondary"
                    loading={aisMutation.isPending}
                    disabled={!aisRawJson.trim()}
                    onClick={() => aisMutation.mutate()}
                  >
                    {workbenchCopy.parseAisAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {aisResult && (
              <Card>
                <DetailGrid>
                  <DetailField label={workbenchCopy.fyLabel} value={aisResult.financial_year} />
                  <DetailField label={workbenchCopy.clientPanLabel} value={aisResult.taxpayer_pan_masked} />
                  <DetailField label={workbenchCopy.aisSalaryLabel} value={String(aisResult.salary_reported ?? "0.00")} />
                  <DetailField label={workbenchCopy.aisInterestLabel} value={String(aisResult.savings_interest ?? "0.00")} />
                </DetailGrid>
              </Card>
            )}

            <Card>
              <Stack gap={4}>
                <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                  <FormField label={workbenchCopy.employerNameLabel}>
                    <Input value={employerName} onChange={(e) => setEmployerName(e.target.value)} />
                  </FormField>
                  <FormField label={workbenchCopy.tanLabel}>
                    <Input
                      value={employerTan}
                      onChange={(e) =>
                        setEmployerTanOverride({ clientId: activeClientId, value: e.target.value.toUpperCase() })
                      }
                    />
                  </FormField>
                  <FormField label={workbenchCopy.employeePanLabel}>
                    <Input value={employeePanMasked} onChange={(e) => setEmployeePanMasked(e.target.value.toUpperCase())} />
                  </FormField>
                  <FormField label={workbenchCopy.grossSalaryLabel}>
                    <Input value={grossSalary} onChange={(e) => setGrossSalary(e.target.value)} />
                  </FormField>
                  <FormField label={workbenchCopy.standardDeductionLabel}>
                    <Input value={standardDeduction} onChange={(e) => setStandardDeduction(e.target.value)} />
                  </FormField>
                  <FormField label={workbenchCopy.chapterViaLabel}>
                    <Input value={chapterVia} onChange={(e) => setChapterVia(e.target.value)} />
                  </FormField>
                  <FormField label={workbenchCopy.tdsDeductedLabel}>
                    <Input value={tdsDeducted} onChange={(e) => setTdsDeducted(e.target.value)} />
                  </FormField>
                  <Select
                    label={workbenchCopy.regimeLabel}
                    value={regime}
                    onChange={(e) => setRegime(e.target.value as "new" | "old")}
                    options={[
                      { value: "new", label: "New Regime" },
                      { value: "old", label: "Old Regime" },
                    ]}
                  />
                  <Select
                    label={workbenchCopy.itrFormLabel}
                    value={itrForm}
                    onChange={(e) => setItrForm(e.target.value as "ITR-1" | "ITR-4")}
                    options={[
                      { value: "ITR-1", label: "ITR-1" },
                      { value: "ITR-4", label: "ITR-4" },
                    ]}
                  />
                </Grid>

                <HStack justify="end" gap={2} wrap>
                  <Button
                    variant="secondary"
                    loading={reconMutation.isPending}
                    disabled={!aisResult && !form16Ready}
                    onClick={() => reconMutation.mutate()}
                  >
                    {workbenchCopy.runAisForm16Action}
                  </Button>
                  <Button
                    variant="primary"
                    loading={itrMutation.isPending}
                    disabled={!form16Ready}
                    onClick={() => itrMutation.mutate()}
                  >
                    {workbenchCopy.generateItrDraftAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {reconReport && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.runAisForm16Action}
                  metrics={[
                    { label: workbenchCopy.reconMismatches, value: reconReport.mismatch_count, tone: "danger" },
                    { label: workbenchCopy.reconMissingSource, value: reconReport.missing_source_count, tone: "warning" },
                    {
                      label: workbenchCopy.reconUnreconciled,
                      value: formatAmount(reconReport.total_unreconciled_amount),
                      tone: "brand",
                    },
                  ]}
                />
                <DataTable
                  columns={[
                    {
                      key: "severity",
                      label: workbenchCopy.colStatus,
                      render: (f) => (
                        <Badge variant={f.severity === "match" ? "success" : "danger"}>
                          {f.severity}
                        </Badge>
                      ),
                    },
                    {
                      key: "label",
                      label: workbenchCopy.colLabel,
                      render: (f) => <Text variant="label">{f.label}</Text>,
                    },
                    {
                      key: "detail",
                      label: workbenchCopy.colDetail,
                      render: (f) => <Text variant="bodySm">{f.detail}</Text>,
                    },
                  ]}
                  rows={reconReport.findings}
                  getRowKey={(f, idx) => `${f.label}-${idx}`}
                />
              </Stack>
            )}

            {itrDraft && (
              <Card>
                <Stack gap={3}>
                  <DetailGrid>
                    <DetailField label={workbenchCopy.itrFormLabel} value={itrDraft.itr_form ?? itrForm} />
                    <DetailField label={workbenchCopy.itrTaxableIncome} value={itrDraft.total_taxable_income} />
                    <DetailField label={workbenchCopy.itrTdsCredit} value={itrDraft.total_tds_credit} />
                  </DetailGrid>
                  <HStack justify="end">
                    <Button
                      variant="secondary"
                      icon={<Download size={16} aria-hidden="true" />}
                      onClick={handleDownloadItrJson}
                    >
                      {workbenchCopy.downloadItrJsonAction}
                    </Button>
                  </HStack>
                </Stack>
              </Card>
            )}
          </Stack>
        </TabsContent>

        <TabsContent value="form16-pdf">
          <Card>
            <Stack gap={4}>
              <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                <FormField label={workbenchCopy.employeeNameLabel} required>
                  <Input value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.employerNameLabel} required>
                  <Input value={employerName} onChange={(e) => setEmployerName(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.tanLabel} required>
                  <Input
                    value={employerTan}
                    onChange={(e) =>
                      setEmployerTanOverride({ clientId: activeClientId, value: e.target.value.toUpperCase() })
                    }
                  />
                </FormField>
                <FormField label={workbenchCopy.employeePanLabel} required>
                  <Input value={employeePanMasked} onChange={(e) => setEmployeePanMasked(e.target.value.toUpperCase())} />
                </FormField>
                <FormField label={workbenchCopy.grossSalaryLabel} required>
                  <Input value={grossSalary} onChange={(e) => setGrossSalary(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.tdsDeductedLabel} required>
                  <Input value={tdsDeducted} onChange={(e) => setTdsDeducted(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.standardDeductionLabel}>
                  <Input value={standardDeduction} onChange={(e) => setStandardDeduction(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.chapterViaLabel}>
                  <Input value={chapterVia} onChange={(e) => setChapterVia(e.target.value)} />
                </FormField>
                <FormField label={workbenchCopy.computedTaxLabel}>
                  <Input value={computedTax} onChange={(e) => setComputedTax(e.target.value)} />
                </FormField>
              </Grid>
              <HStack justify="end">
                <Button
                  variant="primary"
                  icon={<Download size={16} aria-hidden="true" />}
                  disabled={!form16Ready || !employeeName.trim()}
                  onClick={() => void handleDownloadForm16Pdf()}
                >
                  {workbenchCopy.downloadForm16PdfAction}
                </Button>
              </HStack>
            </Stack>
          </Card>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}

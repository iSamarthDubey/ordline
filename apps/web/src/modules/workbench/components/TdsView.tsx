"use client";

import { useMutation } from "@tanstack/react-query";
import { Calculator, Upload } from "lucide-react";
import { useState } from "react";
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
  DetailField,
  DetailGrid,
  EmptyState,
  FileUploadTrigger,
  FormField,
  Grid,
  Heading,
  HStack,
  Input,
  MetricStrip,
  Select,
  Stack,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
} from "@/design-system";
import {
  previewChallan281,
  previewTds24q,
  previewTds26q,
  type Challan281Summary,
  type SalaryTdsRow,
  type TDS24QPreview,
  type TDS26QSummary,
  type VendorPaymentForTDS,
} from "@/modules/workbench/api";
import { useClientWorkspace } from "@/modules/workbench/client-context";
import { parseCsvObjects } from "@/modules/workbench/csv-parser";
import { formatAmount, formatPercent } from "@/modules/workbench/format";

function nextAyFromFy(fy: string): string {
  const start = Number.parseInt(fy.slice(0, 4), 10);
  if (Number.isNaN(start)) return fy;
  const ayStart = start + 1;
  return `${ayStart}-${String((ayStart + 1) % 100).padStart(2, "0")}`;
}

function sectionCodeForChallan(payments: VendorPaymentForTDS[]): string {
  const raw = payments[0]?.section ?? "194J";
  return raw.split("_")[0];
}

export function TdsView() {
  const { activeClientId, activeClient, financialYear: globalFy, quarter: globalQuarter } = useClientWorkspace();
  const [tanOverride, setTanOverride] = useState<{ clientId: number | null; value: string } | null>(null);
  const [fyOverride, setFyOverride] = useState<string | null>(null);
  const [quarterOverride, setQuarterOverride] = useState<"Q1" | "Q2" | "Q3" | "Q4" | null>(null);
  const fy = fyOverride ?? globalFy;
  const quarter = quarterOverride ?? globalQuarter;
  const [payments, setPayments] = useState<VendorPaymentForTDS[]>([]);
  const [filename, setFilename] = useState("");
  const [summary26q, setSummary26q] = useState<TDS26QSummary | null>(null);
  const [challan281, setChallan281] = useState<Challan281Summary | null>(null);
  const [challanMajorHead, setChallanMajorHead] = useState<"auto" | "0020" | "0021">("auto");
  const [challanInterest, setChallanInterest] = useState("0.00");
  const [challanFee234e, setChallanFee234e] = useState("0.00");

  const [salaryRows, setSalaryRows] = useState<SalaryTdsRow[]>([]);
  const [salaryFilename, setSalaryFilename] = useState("");
  const [summary24q, setSummary24q] = useState<TDS24QPreview | null>(null);

  const tan = tanOverride?.clientId === activeClientId ? tanOverride.value : (activeClient?.tan ?? "");

  const handlePaymentsFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as VendorPaymentForTDS[];
      setPayments(Array.isArray(parsed) ? parsed : []);
    } else {
      const rows = parseCsvObjects(raw);
      setPayments(
        rows.map((r) => ({
          vendor_name: r.vendor_name ?? "",
          vendor_pan: r.vendor_pan || null,
          section: (r.section || "194J_PROF") as VendorPaymentForTDS["section"],
          gross_amount: r.gross_amount || "0.00",
          tds_already_deducted: r.tds_already_deducted || "0.00",
        })),
      );
    }
    setFilename(file.name);
  };

  const handleSalaryFile = async (file: File) => {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(raw) as SalaryTdsRow[];
      setSalaryRows(
        (Array.isArray(parsed) ? parsed : []).map((r) => ({
          ...r,
          financial_year: r.financial_year ?? fy,
          quarter: r.quarter ?? quarter,
          employer_tan: r.employer_tan ?? tan,
        })),
      );
    } else {
      const rows = parseCsvObjects(raw);
      setSalaryRows(
        rows.map((r) => ({
          employee_code: r.employee_code ?? "",
          employee_name: r.employee_name ?? "",
          gross_salary: r.gross_salary || "0.00",
          tds_deducted: r.tds_deducted || "0.00",
          financial_year: r.financial_year || fy,
          quarter: (r.quarter || quarter) as "Q1" | "Q2" | "Q3" | "Q4",
          employer_tan: r.employer_tan || tan,
        })),
      );
    }
    setSalaryFilename(file.name);
  };

  const tdsMutation = useMutation({
    mutationFn: async () =>
      previewTds26q({
        financial_year: fy,
        quarter,
        deductor_tan: tan,
        payments,
      }),
    onSuccess: async (res) => {
      setSummary26q(res);
      const payableShortfall = Math.max(0, Number(res.total_shortfall)).toFixed(2);
      const allCorporate = payments.length > 0 && payments.every((p) => p.section === "194C_CORP");
      const resolvedMajorHead =
        challanMajorHead === "auto" ? (allCorporate ? "0020" : "0021") : challanMajorHead;
      const ch = await previewChallan281({
        deductor_tan: tan,
        assessment_year: nextAyFromFy(fy),
        major_head: resolvedMajorHead,
        minor_head: "200",
        section_code: sectionCodeForChallan(payments),
        tds_amount: payableShortfall,
        interest: challanInterest.trim() || "0.00",
        fee_234e: challanFee234e.trim() || "0.00",
      });
      setChallan281(ch);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  const tds24qMutation = useMutation({
    mutationFn: () =>
      previewTds24q({
        financial_year: fy,
        quarter,
        employer_tan: tan,
        salary_rows: salaryRows,
      }),
    onSuccess: setSummary24q,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed);
    },
  });

  if (activeClientId === null) {
    return <EmptyState title={workbenchCopy.noDataTitle} description={workbenchCopy.clientEmpty} />;
  }

  return (
    <Stack gap={5}>
      <Box className="ca-hero">
        <Box className="ca-hero-inner">
          <Box>
            <Text className="ca-page-kicker">{workbenchCopy.heroKickerTds}</Text>
            <Heading level={1} className="ca-hero-title">{workbenchCopy.tdsTitle}</Heading>
            <Text className="ca-hero-subtitle">{workbenchCopy.tdsSubtitle}</Text>
          </Box>
          <HStack gap={2} wrap>
            <Badge variant="neutral" dot>{activeClient?.name ?? workbenchCopy.noClientSelected}</Badge>
            <Badge variant="info">{`${workbenchCopy.fyPrefix} ${fy} · ${quarter}`}</Badge>
          </HStack>
        </Box>
      </Box>

      {!activeClient?.tan && (
        <AlertBanner variant="warning">{workbenchCopy.missingClientTan}</AlertBanner>
      )}

      <Card>
        <Grid columns={{ base: 1, sm: 3 }} gap={4}>
          <FormField label={workbenchCopy.tanLabel}>
            <Input
              value={tan}
              onChange={(e) =>
                setTanOverride({ clientId: activeClientId, value: e.target.value.toUpperCase() })
              }
            />
          </FormField>
          <FormField label={workbenchCopy.fyLabel}>
            <Input value={fy} onChange={(e) => setFyOverride(e.target.value)} />
          </FormField>
          <Select
            label={workbenchCopy.quarterLabel}
            value={quarter}
            onChange={(e) => setQuarterOverride(e.target.value as "Q1" | "Q2" | "Q3" | "Q4")}
            options={[
              { value: "Q1", label: "Q1" },
              { value: "Q2", label: "Q2" },
              { value: "Q3", label: "Q3" },
              { value: "Q4", label: "Q4" },
            ]}
          />
        </Grid>
      </Card>

      <Tabs defaultValue="tds26q">
        <TabsList>
          <TabsTrigger value="tds26q">{workbenchCopy.tabTds26q}</TabsTrigger>
          <TabsTrigger value="tds24q">{workbenchCopy.tabTds24q}</TabsTrigger>
        </TabsList>

        <TabsContent value="tds26q">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack gap={3} align="center" wrap>
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handlePaymentsFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadPaymentsFileAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {filename
                      ? `${filename} (${payments.length})`
                      : workbenchCopy.noFileSelected}
                  </Text>
                </HStack>

                <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Select
                    label={workbenchCopy.challanMajorHeadLabel}
                    value={challanMajorHead}
                    onChange={(e) => setChallanMajorHead(e.target.value as "auto" | "0020" | "0021")}
                    options={[
                      { value: "auto", label: workbenchCopy.challanMajorAuto },
                      { value: "0021", label: workbenchCopy.challanMajorNonCorp },
                      { value: "0020", label: workbenchCopy.challanMajorCorp },
                    ]}
                  />
                  <FormField label={workbenchCopy.challanInterestInputLabel}>
                    <Input
                      value={challanInterest}
                      onChange={(e) => setChallanInterest(e.target.value)}
                    />
                  </FormField>
                  <FormField label={workbenchCopy.challanFee234eInputLabel}>
                    <Input
                      value={challanFee234e}
                      onChange={(e) => setChallanFee234e(e.target.value)}
                    />
                  </FormField>
                </Grid>

                <HStack justify="end">
                  <Button
                    variant="primary"
                    icon={<Calculator size={16} aria-hidden="true" />}
                    loading={tdsMutation.isPending}
                    disabled={!tan || payments.length === 0}
                    onClick={() => tdsMutation.mutate()}
                  >
                    {workbenchCopy.compute26qAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {tdsMutation.error instanceof Error && (
              <AlertBanner variant="danger">{tdsMutation.error.message}</AlertBanner>
            )}

            {summary26q && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.tdsTitle}
                  metrics={[
                    { label: workbenchCopy.tdsMetricDeductees, value: summary26q.deductee_count, tone: "neutral" },
                    {
                      label: workbenchCopy.tdsMetricExpected,
                      value: formatAmount(summary26q.total_expected_tds),
                      tone: "brand",
                    },
                    {
                      label: workbenchCopy.tdsMetricShortfall,
                      value: formatAmount(summary26q.total_shortfall),
                      tone: "danger",
                    },
                    {
                      label: workbenchCopy.tdsMetricChallan,
                      value: formatAmount(challan281?.total_payable_288b ?? "0.00"),
                      tone: "success",
                    },
                  ]}
                />
                <DataTable
                  columns={[
                    {
                      key: "vendor",
                      label: workbenchCopy.colDeductee,
                      render: (line) => <Text variant="label">{line.vendor_name}</Text>,
                    },
                    {
                      key: "pan",
                      label: workbenchCopy.colPan,
                      render: (line) => <CodeBadge>{line.vendor_pan_masked}</CodeBadge>,
                    },
                    {
                      key: "section",
                      label: workbenchCopy.colSection,
                      render: (line) => (
                        <Badge variant={line.vendor_pan_masked === "NO_PAN_206AA" ? "danger" : "info"}>
                          {line.section}
                        </Badge>
                      ),
                    },
                    {
                      key: "gross",
                      label: workbenchCopy.colGrossAmount,
                      align: "right",
                      render: (line) => <Text variant="bodySm">{formatAmount(line.gross_amount)}</Text>,
                    },
                    {
                      key: "rate",
                      label: workbenchCopy.colTdsRate,
                      align: "right",
                      render: (line) => <Badge variant="neutral">{formatPercent(Number(line.applicable_rate))}</Badge>,
                    },
                    {
                      key: "expected",
                      label: workbenchCopy.colTdsExpected,
                      align: "right",
                      render: (line) => <Text variant="bodySm">{formatAmount(line.expected_tds)}</Text>,
                    },
                    {
                      key: "deducted",
                      label: workbenchCopy.colTdsDeducted,
                      align: "right",
                      render: (line) => (
                        <Text variant="bodySm">{formatAmount(line.tds_already_deducted)}</Text>
                      ),
                    },
                    {
                      key: "shortfall",
                      label: workbenchCopy.colShortfall,
                      align: "right",
                      render: (line) => (
                        <Badge variant={Number(line.short_deduction) > 0 ? "warning" : "success"}>
                          {formatAmount(line.short_deduction)}
                        </Badge>
                      ),
                    },
                  ]}
                  rows={summary26q.lines}
                  getRowKey={(line, idx) => `${line.vendor_name}-${idx}`}
                />
                {challan281 && (
                  <Card>
                    <CardHeader title={workbenchCopy.challan281Title} />
                    <DetailGrid columns={4}>
                      <DetailField label={workbenchCopy.tanLabel} value={challan281.deductor_tan} />
                      <DetailField
                        label={workbenchCopy.challanMajorMinorLabel}
                        value={`${challan281.major_head} / ${challan281.minor_head}`}
                      />
                      <DetailField label={workbenchCopy.challanSectionLabel} value={challan281.section_code} />
                      <DetailField label={workbenchCopy.ayLabel} value={challan281.assessment_year} />
                      <DetailField label={workbenchCopy.challanTdsLabel} value={formatAmount(challan281.tds_amount)} />
                      <DetailField label={workbenchCopy.challanInterestLabel} value={formatAmount(challan281.interest)} />
                      <DetailField label={workbenchCopy.challanFee234eLabel} value={formatAmount(challan281.fee_234e)} />
                      <DetailField
                        label={workbenchCopy.challanTotal288bLabel}
                        value={formatAmount(challan281.total_payable_288b)}
                      />
                    </DetailGrid>
                  </Card>
                )}
              </Stack>
            )}
          </Stack>
        </TabsContent>

        <TabsContent value="tds24q">
          <Stack gap={4}>
            <Card>
              <Stack gap={4}>
                <HStack gap={3} align="center" wrap>
                  <FileUploadTrigger
                    accept=".csv,.json,text/csv,application/json"
                    onFileSelect={(f) => {
                      void handleSalaryFile(f).catch((err) =>
                        toast.error(err instanceof Error ? err.message : workbenchCopy.requestFailed),
                      );
                    }}
                  >
                    <Button variant="secondary" icon={<Upload size={16} aria-hidden="true" />}>
                      {workbenchCopy.uploadSalaryRowsAction}
                    </Button>
                  </FileUploadTrigger>
                  <Text variant="bodySm" tone="muted">
                    {salaryFilename
                      ? `${salaryFilename} (${salaryRows.length})`
                      : workbenchCopy.noFileSelected}
                  </Text>
                </HStack>

                <Grid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Select
                    label={workbenchCopy.challanMajorHeadLabel}
                    value={challanMajorHead}
                    onChange={(e) => setChallanMajorHead(e.target.value as "auto" | "0020" | "0021")}
                    options={[
                      { value: "auto", label: workbenchCopy.challanMajorAuto },
                      { value: "0021", label: workbenchCopy.challanMajorNonCorp },
                      { value: "0020", label: workbenchCopy.challanMajorCorp },
                    ]}
                  />
                  <FormField label={workbenchCopy.challanInterestInputLabel}>
                    <Input
                      value={challanInterest}
                      onChange={(e) => setChallanInterest(e.target.value)}
                    />
                  </FormField>
                  <FormField label={workbenchCopy.challanFee234eInputLabel}>
                    <Input
                      value={challanFee234e}
                      onChange={(e) => setChallanFee234e(e.target.value)}
                    />
                  </FormField>
                </Grid>

                <HStack justify="end">
                  <Button
                    variant="primary"
                    icon={<Calculator size={16} aria-hidden="true" />}
                    loading={tds24qMutation.isPending}
                    disabled={!tan || salaryRows.length === 0}
                    onClick={() => tds24qMutation.mutate()}
                  >
                    {workbenchCopy.compute24qAction}
                  </Button>
                </HStack>
              </Stack>
            </Card>

            {tds24qMutation.error instanceof Error && (
              <AlertBanner variant="danger">{tds24qMutation.error.message}</AlertBanner>
            )}

            {summary24q && (
              <Stack gap={3}>
                <MetricStrip
                  label={workbenchCopy.tabTds24q}
                  metrics={[
                    { label: workbenchCopy.tds24qEmployees, value: summary24q.deductee_count, tone: "neutral" },
                    {
                      label: workbenchCopy.tds24qGrossSalary,
                      value: formatAmount(summary24q.total_gross_salary),
                      tone: "brand",
                    },
                    {
                      label: workbenchCopy.tds24qTotalTds,
                      value: formatAmount(summary24q.total_tds_deducted),
                      tone: "success",
                    },
                    { label: workbenchCopy.tds24qStatus, value: summary24q.release_status ?? "draft", tone: "warning" },
                  ]}
                />
                <DataTable
                  columns={[
                    {
                      key: "code",
                      label: workbenchCopy.colReference,
                      render: (d) => <CodeBadge>{d.employee_code}</CodeBadge>,
                    },
                    {
                      key: "name",
                      label: workbenchCopy.colDeductee,
                      render: (d) => <Text variant="label">{d.employee_name}</Text>,
                    },
                    {
                      key: "gross",
                      label: workbenchCopy.colGrossPaid,
                      align: "right",
                      render: (d) => <Text variant="bodySm">{formatAmount(d.gross_salary)}</Text>,
                    },
                    {
                      key: "tds",
                      label: workbenchCopy.colTdsDeducted,
                      align: "right",
                      render: (d) => <Badge variant="info">{formatAmount(d.tds_deducted)}</Badge>,
                    },
                  ]}
                  rows={summary24q.deductees}
                  getRowKey={(d) => d.employee_code}
                />
              </Stack>
            )}
          </Stack>
        </TabsContent>
      </Tabs>
    </Stack>
  );
}

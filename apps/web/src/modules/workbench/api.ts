import { aiApi, coreApi, unwrapApi } from "@/lib/api/typed-client";
import type { components as AiSchemas } from "@/types/generated/ai-api";
import type { components as ApiSchemas } from "@/types/generated/api";

export type AuthProvidersResponse = ApiSchemas["schemas"]["ProvidersResponse"];
export type AuthMeResponse = ApiSchemas["schemas"]["MeResponse"];
export type ClientResponse = ApiSchemas["schemas"]["ClientResponse"];
export type ClientSummaryResponse = ApiSchemas["schemas"]["ClientSummaryResponse"];
export type CreateClientRequest = ApiSchemas["schemas"]["CreateClientRequest"];
export type UpdateClientRequest = ApiSchemas["schemas"]["UpdateClientRequest"];
export type MappingRuleDTO = ApiSchemas["schemas"]["MappingRuleDTO"];
export type MappingRuleResponse = ApiSchemas["schemas"]["MappingRuleResponse"];
export type PendingTallyBatchResponse = ApiSchemas["schemas"]["PendingTallyBatchResponse"];
export type TallyLedgerResponse = ApiSchemas["schemas"]["TallyLedgerResponse"];
export type DocumentSummaryResponse = ApiSchemas["schemas"]["DocumentSummaryResponse"];
export type ExtractPdfResponse = ApiSchemas["schemas"]["ExtractPdfResponse"];
export type IngestInvoiceTextResponse = ApiSchemas["schemas"]["IngestInvoiceTextResponse"];
export type IngestGSTR2BResponse = ApiSchemas["schemas"]["IngestGSTR2BResponse"];
export type VoucherResponse = ApiSchemas["schemas"]["VoucherResponse"];
export type CreateDraftVoucherRequest = ApiSchemas["schemas"]["CreateDraftVoucherRequest"];
export type PurchaseFromInvoiceRequest = ApiSchemas["schemas"]["PurchaseFromInvoiceRequest"];
export type SyncTallyLedgersRequest = ApiSchemas["schemas"]["SyncTallyLedgersRequest"];
export type SyncedLedgerItem = ApiSchemas["schemas"]["SyncedLedgerItem"];
export type TallyVoucherLine = ApiSchemas["schemas"]["TallyVoucherLine"];
export type IngestBankCSVResponse = ApiSchemas["schemas"]["IngestBankCSVResponse"];
export type BankTxnForRecon = ApiSchemas["schemas"]["BankTxnForRecon"];
export type BookPaymentRecord = ApiSchemas["schemas"]["BookPaymentRecord"];
export type BankReconciliationReport = ApiSchemas["schemas"]["BankReconciliationReport"];
export type GSTInvoiceRecord = ApiSchemas["schemas"]["GSTInvoiceRecord-Input"];
export type GSTR2BReconcileRequest = ApiSchemas["schemas"]["GSTR2BReconcileRequest"];
export type GSTReconciliationReport = ApiSchemas["schemas"]["GSTReconciliationReport"];
export type OutwardSupplyRecord = ApiSchemas["schemas"]["OutwardSupplyRecord"];
export type GSTR3BRequest = ApiSchemas["schemas"]["GSTR3BRequest"];
export type GSTR3BSummary = ApiSchemas["schemas"]["GSTR3BSummary"];
export type VendorPaymentForTDS = ApiSchemas["schemas"]["VendorPaymentForTDS"];
export type TDS26QRequest = ApiSchemas["schemas"]["TDS26QRequest"];
export type TDS26QSummary = ApiSchemas["schemas"]["TDS26QSummary"];
export type SalaryTdsRow = ApiSchemas["schemas"]["SalaryTdsRow"];
export type TDS24QPreview = ApiSchemas["schemas"]["TDS24QPreview"];
export type Challan281Input = ApiSchemas["schemas"]["Challan281Input"];
export type Challan281Summary = ApiSchemas["schemas"]["Challan281Summary"];
export type ExpenseAuditEntry = ApiSchemas["schemas"]["ExpenseAuditEntry"];
export type TaxAuditRequest = ApiSchemas["schemas"]["TaxAuditRequest"];
export type Form3CDClauseSummary = ApiSchemas["schemas"]["Form3CDClauseSummary"];
export type AISData = ApiSchemas["schemas"]["AISData-Output"];
export type Form16Data = ApiSchemas["schemas"]["Form16Data"];
export type ReconciliationReport = ApiSchemas["schemas"]["ReconciliationReport"];
export type ITRDraftDocument = ApiSchemas["schemas"]["ITRDraftDocument"];
export type RagSearchResult = AiSchemas["schemas"]["RagSearchResult"];
export type RagAskResponse = AiSchemas["schemas"]["RagAskResponse"];
export type ClassificationDecision = AiSchemas["schemas"]["ClassificationDecision"];

export async function listClients(): Promise<ClientResponse[]> {
  return unwrapApi(coreApi.GET("/api/v1/clients"));
}

export async function listClientSummaries(): Promise<ClientSummaryResponse[]> {
  return unwrapApi(coreApi.GET("/api/v1/clients/summary"));
}

export async function createClient(body: CreateClientRequest): Promise<ClientResponse> {
  return unwrapApi(coreApi.POST("/api/v1/clients", { body }));
}

export async function updateClient(
  clientId: number,
  body: UpdateClientRequest,
): Promise<ClientResponse> {
  return unwrapApi(
    coreApi.PATCH("/api/v1/clients/{client_id}", {
      params: { path: { client_id: clientId } },
      body,
    }),
  );
}

export async function ingestStatutoryMarkdown(body: {
  source_name: string;
  act_name: string;
  markdown_text: string;
  knowledge_document_version_id: number;
}) {
  return unwrapApi(aiApi.POST("/api/v1/rag/ingest/markdown", { body }));
}

export type KnowledgePackStatus = AiSchemas["schemas"]["KnowledgePackStatusResponse"];
export type LlmModelsStatus = AiSchemas["schemas"]["LlmModelsResponse"];

export async function getKnowledgePackStatus(): Promise<KnowledgePackStatus> {
  return unwrapApi(aiApi.GET("/api/v1/rag/packs/status"));
}

export async function syncKnowledgePacks(): Promise<{ unique_processed: number }> {
  return unwrapApi(aiApi.POST("/api/v1/rag/packs/sync", { body: {} }));
}

export async function getLlmModels(): Promise<LlmModelsStatus> {
  return unwrapApi(aiApi.GET("/api/v1/agents/models"));
}

async function coreJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/core${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    credentials: "same-origin",
    ...init,
  });
  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    const detail =
      errBody && typeof errBody.detail === "string"
        ? errBody.detail
        : `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export type KnowledgeSourceItem = {
  id: number;
  title: string;
  category: string;
  jurisdiction: string;
  issuing_authority: string;
  description: string | null;
};

export type KnowledgeVersionItem = {
  id: number;
  source_id: number;
  version_label: string;
  publication_date: string | null;
  effective_from: string | null;
  effective_to: string | null;
  official_url: string | null;
  file_sha256: string | null;
  storage_key: string | null;
  original_filename: string | null;
  extracted_sha256: string | null;
  extracted_storage_key: string | null;
  extraction_status: string;
  extraction_error: string | null;
  status: string;
  verified_by: string | null;
  verified_at: string | null;
  verification_notes: string | null;
};

export async function listKnowledgeSources(): Promise<KnowledgeSourceItem[]> {
  return coreJson<KnowledgeSourceItem[]>("/api/v1/knowledge/sources");
}

export async function createKnowledgeSource(body: {
  title: string;
  category: string;
  jurisdiction: string;
  issuing_authority: string;
  description?: string | null;
}): Promise<KnowledgeSourceItem> {
  return coreJson<KnowledgeSourceItem>("/api/v1/knowledge/sources", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function listKnowledgeVersions(sourceId?: number): Promise<KnowledgeVersionItem[]> {
  const qs = sourceId ? `?source_id=${sourceId}` : "";
  return coreJson<KnowledgeVersionItem[]>(`/api/v1/knowledge/versions${qs}`);
}

export async function createKnowledgeVersion(body: {
  source_id: number;
  version_label: string;
  official_url: string;
  publication_date?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
}): Promise<KnowledgeVersionItem> {
  return coreJson<KnowledgeVersionItem>("/api/v1/knowledge/versions", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function uploadKnowledgeDocument(
  versionId: number,
  file: File,
): Promise<{ version_id: number; filename: string; file_sha256: string; status: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`/api/core/api/v1/knowledge/versions/${versionId}/upload`, {
    method: "POST",
    credentials: "same-origin",
    body: formData,
  });
  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    const detail =
      errBody && typeof errBody.detail === "string"
        ? errBody.detail
        : `Upload failed (${response.status})`;
    throw new Error(detail);
  }
  return (await response.json()) as {
    version_id: number;
    filename: string;
    file_sha256: string;
    status: string;
  };
}

export async function extractKnowledgeVersion(versionId: number): Promise<{
  version_id: number;
  extraction_status: string;
  character_count: number;
  page_count: number;
}> {
  return coreJson(`/api/v1/knowledge/versions/${versionId}/extract`, { method: "POST" });
}

export async function verifyKnowledgeVersion(
  versionId: number,
  body: {
    effective_from?: string | null;
    effective_to?: string | null;
    publication_date?: string | null;
    verified_by?: string | null;
    verification_notes?: string | null;
  },
): Promise<KnowledgeVersionItem> {
  return coreJson<KnowledgeVersionItem>(`/api/v1/knowledge/versions/${versionId}/verify`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function ingestKnowledgeVersion(versionId: number): Promise<{
  version_id: number;
  status: string;
  unique_processed: number;
}> {
  return coreJson(`/api/v1/knowledge/versions/${versionId}/ingest`, { method: "POST" });
}

export async function transitionKnowledgeVersionStatus(
  versionId: number,
  status: "rejected" | "superseded",
): Promise<KnowledgeVersionItem> {
  return coreJson<KnowledgeVersionItem>(
    `/api/v1/knowledge/versions/${versionId}/status?status=${status}`,
    { method: "POST" },
  );
}

export async function registerAndIngestStatutoryMarkdown(body: {
  source_name: string;
  act_name: string;
  markdown_text: string;
  official_url?: string;
  effective_from?: string;
  verified_by?: string;
}) {
  const existingSources = await listKnowledgeSources();
  let source = existingSources.find(
    (s) => s.title.toLowerCase() === body.act_name.trim().toLowerCase(),
  );
  if (!source) {
    source = await createKnowledgeSource({
      title: body.act_name.trim(),
      category: "legislation",
      jurisdiction: "central",
      issuing_authority: "Government of India",
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const effectiveFrom = body.effective_from?.trim() || today;
  const versionLabel = `${body.source_name.trim().slice(0, 80)}-${Date.now()}`;
  const version = await createKnowledgeVersion({
    source_id: source.id,
    version_label: versionLabel,
    publication_date: today,
    effective_from: effectiveFrom,
    official_url: body.official_url?.trim() || "https://www.incometax.gov.in/",
  });

  await verifyKnowledgeVersion(version.id, {
    publication_date: today,
    effective_from: effectiveFrom,
    verified_by: body.verified_by?.trim() || "ca-reviewer",
  });

  return ingestStatutoryMarkdown({
    source_name: body.source_name,
    act_name: body.act_name,
    markdown_text: body.markdown_text,
    knowledge_document_version_id: version.id,
  });
}

export async function listVouchers(clientId: number, status?: string): Promise<VoucherResponse[]> {
  return unwrapApi(
    coreApi.GET("/api/v1/accounting/vouchers", {
      params: { query: { client_id: clientId, ...(status ? { status } : {}) } },
    }),
  );
}

export async function approveVouchers(
  clientId: number,
  voucherIds: number[],
  learn?: {
    token: string;
    ledger: string;
    gstTreatment?: string;
    tdsSection?: string;
  },
) {
  return unwrapApi(
    coreApi.POST("/api/v1/accounting/vouchers/approve", {
      body: {
        client_id: clientId,
        voucher_ids: voucherIds,
        learn_token: learn?.token ?? null,
        learned_counterparty_ledger: learn?.ledger ?? null,
        ...(learn?.gstTreatment ? { learned_gst_treatment: learn.gstTreatment } : {}),
        ...(learn?.tdsSection ? { learned_tds_section: learn.tdsSection } : {}),
      } as ApiSchemas["schemas"]["ApproveVouchersRequest"],
    }),
  );
}

export async function ingestBankCsv(
  body: ApiSchemas["schemas"]["IngestBankCSVRequest"],
): Promise<IngestBankCSVResponse> {
  return unwrapApi(coreApi.POST("/api/v1/ingestion/bank-csv", { body }));
}

export async function draftVoucherFromBankRow(
  body: ApiSchemas["schemas"]["DraftFromBankRowRequest"],
): Promise<VoucherResponse> {
  return unwrapApi(coreApi.POST("/api/v1/accounting/vouchers/draft-from-bank-row", { body }));
}

export async function reconcileGstr2b(
  body: GSTR2BReconcileRequest,
): Promise<GSTReconciliationReport> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/gstr2b", { body }));
}

export async function previewGstr3b(body: GSTR3BRequest): Promise<GSTR3BSummary> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/gstr-3b", { body }));
}

export async function previewTds26q(body: TDS26QRequest): Promise<TDS26QSummary> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/tds-26q", { body }));
}

export async function previewChallan281(body: Challan281Input): Promise<Challan281Summary> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/challan-281", { body }));
}

export async function evaluateTaxAudit(body: TaxAuditRequest): Promise<Form3CDClauseSummary> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/tax-audit", { body }));
}

export async function parseAisJson(rawJson: string): Promise<AISData> {
  return unwrapApi(
    coreApi.POST("/api/v1/reconcile/parse-ais-json", { body: { raw_json: rawJson } }),
  );
}

export async function searchCopilotRag(
  query: string,
  clientId?: number | null,
): Promise<RagSearchResult> {
  return unwrapApi(
    aiApi.POST("/api/v1/rag/search", {
      body: {
        query,
        client_id: clientId ?? null,
        scopes: clientId ? ["client_memory", "statutory_law"] : ["statutory_law"],
        top_k: 5,
        candidate_pool: 20,
      },
    }),
  );
}

export async function askCopilotRag(
  query: string,
  clientId?: number | null,
  options?: {
    scopes?: ("client_memory" | "statutory_law")[];
    asOfDate?: string;
  },
): Promise<RagAskResponse> {
  const scopes: ("client_memory" | "statutory_law")[] =
    options?.scopes && options.scopes.length > 0
      ? options.scopes
      : clientId
        ? ["client_memory", "statutory_law"]
        : ["statutory_law"];
  const effectiveScopes: ("client_memory" | "statutory_law")[] = clientId
    ? scopes
    : scopes.filter((s): s is "statutory_law" => s === "statutory_law");
  return unwrapApi(
    aiApi.POST("/api/v1/rag/ask", {
      body: {
        query,
        client_id: effectiveScopes.includes("client_memory") ? (clientId ?? null) : null,
        scopes: effectiveScopes.length > 0 ? [...effectiveScopes] : ["statutory_law"],
        top_k: 5,
        candidate_pool: 20,
        ...(options?.asOfDate ? { as_of_date: options.asOfDate } : {}),
      },
    }),
  );
}

export async function listMappingRules(clientId: number): Promise<MappingRuleResponse[]> {
  return unwrapApi(
    coreApi.GET("/api/v1/clients/{client_id}/rules", {
      params: { path: { client_id: clientId } },
    }),
  );
}

export async function upsertMappingRule(
  clientId: number,
  body: MappingRuleDTO,
): Promise<MappingRuleResponse> {
  return unwrapApi(
    coreApi.POST("/api/v1/clients/{client_id}/rules", {
      params: { path: { client_id: clientId } },
      body,
    }),
  );
}

export async function getPendingTallyBatch(
  clientId: number,
): Promise<PendingTallyBatchResponse> {
  return unwrapApi(
    coreApi.GET("/api/v1/connectors/tally/pending", {
      params: { query: { client_id: clientId } },
    }),
  );
}

export async function reconcileBrs(
  body: ApiSchemas["schemas"]["BankReconRequest"],
): Promise<BankReconciliationReport> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/brs", { body }));
}

export async function previewTds24q(
  body: ApiSchemas["schemas"]["TDS24QRequest"],
): Promise<TDS24QPreview> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/tds-24q", { body }));
}

export async function reconcileAisForm16(
  body: ApiSchemas["schemas"]["AISForm16ReconcileRequest"],
): Promise<ReconciliationReport> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/ais-form16", { body }));
}

export async function generateItrDraft(
  body: ApiSchemas["schemas"]["ITRDraftRequest"],
): Promise<ITRDraftDocument> {
  return unwrapApi(coreApi.POST("/api/v1/reconcile/itr-draft", { body }));
}

export async function listTallyLedgers(clientId: number): Promise<TallyLedgerResponse[]> {
  return unwrapApi(
    coreApi.GET("/api/v1/clients/{client_id}/ledgers", {
      params: { path: { client_id: clientId } },
    }),
  );
}

export async function syncTallyLedgers(
  body: SyncTallyLedgersRequest,
): Promise<Record<string, number>> {
  return unwrapApi(coreApi.POST("/api/v1/connectors/tally/ledgers/sync", { body }));
}

export async function createManualVoucher(
  body: CreateDraftVoucherRequest,
): Promise<VoucherResponse> {
  return unwrapApi(coreApi.POST("/api/v1/accounting/vouchers/draft", { body }));
}

export async function draftPurchaseFromInvoice(
  body: PurchaseFromInvoiceRequest,
): Promise<VoucherResponse> {
  return unwrapApi(coreApi.POST("/api/v1/accounting/vouchers/purchase-from-invoice", { body }));
}

export async function listDocuments(
  clientId: number,
  docType?: string,
): Promise<DocumentSummaryResponse[]> {
  return unwrapApi(
    coreApi.GET("/api/v1/ingestion/documents", {
      params: { query: { client_id: clientId, ...(docType ? { doc_type: docType } : {}) } },
    }),
  );
}

export async function extractPdfText(file: File, password?: string): Promise<ExtractPdfResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (password) formData.append("password", password);
  const response = await fetch("/api/core/api/v1/ingestion/extract-pdf", {
    method: "POST",
    credentials: "same-origin",
    body: formData,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body && typeof body.detail === "string" ? body.detail : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return (await response.json()) as ExtractPdfResponse;
}

export async function ingestInvoiceText(
  body: ApiSchemas["schemas"]["IngestInvoiceTextRequest"],
): Promise<IngestInvoiceTextResponse> {
  return unwrapApi(coreApi.POST("/api/v1/ingestion/invoice-text", { body }));
}

export async function ingestGstr2bJson(
  body: ApiSchemas["schemas"]["IngestGSTR2BRequest"],
): Promise<IngestGSTR2BResponse> {
  return unwrapApi(coreApi.POST("/api/v1/ingestion/gstr2b-json", { body }));
}

export async function updateDraftVoucher(
  voucherId: number,
  body: ApiSchemas["schemas"]["UpdateDraftVoucherRequest"],
): Promise<VoucherResponse> {
  return unwrapApi(
    coreApi.PATCH("/api/v1/accounting/vouchers/{voucher_id}", {
      params: { path: { voucher_id: voucherId } },
      body,
    }),
  );
}

export async function rejectVouchers(clientId: number, voucherIds: number[]) {
  return unwrapApi(
    coreApi.POST("/api/v1/accounting/vouchers/reject", {
      body: { client_id: clientId, voucher_ids: voucherIds },
    }),
  );
}

export async function reconcileClientGstr2b(
  clientId: number,
  returnPeriod: string,
): Promise<GSTReconciliationReport> {
  return unwrapApi(
    coreApi.POST("/api/v1/reconcile/gstr2b/from-client", {
      body: { client_id: clientId, return_period: returnPeriod, tolerance: "1.00" },
    }),
  );
}

export async function evaluateClientTaxAudit(
  clientId: number,
  financialYear: string,
): Promise<Form3CDClauseSummary> {
  return unwrapApi(
    coreApi.POST("/api/v1/reconcile/tax-audit/from-client", {
      body: { client_id: clientId, financial_year: financialYear },
    }),
  );
}

export async function getAuthProviders(): Promise<AuthProvidersResponse> {
  return unwrapApi(coreApi.GET("/api/v1/auth/providers"));
}

export async function getSessionState(): Promise<{ authenticated: boolean }> {
  return unwrapApi(coreApi.GET("/api/v1/auth/session-state"));
}

export async function getAuthMe(): Promise<AuthMeResponse> {
  return unwrapApi(coreApi.GET("/api/v1/auth/me"));
}

export async function switchAuthOrg(orgId: number): Promise<AuthMeResponse> {
  return unwrapApi(coreApi.POST("/api/v1/auth/switch-org", { body: { org_id: orgId } }));
}

export async function devSignIn(email: string, name?: string): Promise<AuthMeResponse> {
  return unwrapApi(coreApi.POST("/api/v1/auth/dev-login", { body: { email, name } }));
}

export async function logoutAuth(): Promise<void> {
  await coreApi.POST("/api/v1/auth/logout");
}

export async function downloadCoreArtifact(
  apiPath:
    | "/api/v1/reconcile/gstr2b/workbook"
    | "/api/v1/reconcile/gstr2b/from-client/workbook"
    | "/api/v1/reconcile/brs/workbook"
    | "/api/v1/reconcile/form16-pdf",
  payload: unknown,
  filename: string,
): Promise<void> {
  const response = await fetch(`/api/core${apiPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

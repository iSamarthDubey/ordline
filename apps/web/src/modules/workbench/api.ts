import { getByokHeaders } from "@/lib/api/byok";
import { aiApi, coreApi, unwrapApi } from "@/lib/api/typed-client";
import type { components as AiSchemas } from "@/types/generated/ai-api";
import type { components as ApiSchemas } from "@/types/generated/api";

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
export type KnowledgePackStatusResponse = AiSchemas["schemas"]["KnowledgePackStatusResponse"];
export type RagIngestSummary = AiSchemas["schemas"]["RagIngestSummary"];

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
  max_chars?: number;
}) {
  return unwrapApi(
    aiApi.POST("/api/v1/rag/ingest/markdown", {
      body: { max_chars: 1200, ...body },
    }),
  );
}

export async function getKnowledgePackStatus(): Promise<KnowledgePackStatusResponse> {
  return unwrapApi(aiApi.GET("/api/v1/rag/packs/status"));
}

export async function syncKnowledgePack(releaseUrl?: string): Promise<RagIngestSummary> {
  const trimmed = releaseUrl?.trim();
  return unwrapApi(
    aiApi.POST("/api/v1/rag/packs/sync", {
      body: trimmed ? { release_url: trimmed } : {},
    }),
  );
}

export async function fetchProviderModels(
  baseUrl: string,
  apiKey: string,
): Promise<{ base_url: string; models: string[] }> {
  const headers: Record<string, string> = {};
  if (baseUrl.trim()) headers["X-LLM-Base-URL"] = baseUrl.trim();
  if (apiKey.trim()) headers["X-LLM-API-Key"] = apiKey.trim();
  return unwrapApi(aiApi.GET("/api/v1/agents/models", { headers }));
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
  learn?: { token: string; ledger: string },
) {
  return unwrapApi(
    coreApi.POST("/api/v1/accounting/vouchers/approve", {
      body: {
        client_id: clientId,
        voucher_ids: voucherIds,
        learn_token: learn?.token ?? null,
        learned_counterparty_ledger: learn?.ledger ?? null,
      },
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
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
): Promise<RagAskResponse> {
  return unwrapApi(
    aiApi.POST("/api/v1/rag/ask", {
      body: {
        query,
        client_id: clientId ?? null,
        scopes: clientId ? ["client_memory", "statutory_law"] : ["statutory_law"],
        top_k: 5,
        candidate_pool: 20,
        history: history.slice(-6),
      },
    }),
  );
}

export type RagCandidate = RagSearchResult["candidates"][number];

export async function streamCopilotRag(
  query: string,
  clientId: number | null | undefined,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  callbacks: {
    onEvidence: (search: RagSearchResult) => void;
    onDelta: (token: string) => void;
    onDone: (groundedViaLlm: boolean) => void;
  },
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch("/api/ai/api/v1/rag/ask/stream", {
    method: "POST",
    credentials: "same-origin",
    signal,
    headers: {
      "Content-Type": "application/json",
      ...getByokHeaders(),
    },
    body: JSON.stringify({
      query,
      client_id: clientId ?? null,
      scopes: clientId ? ["client_memory", "statutory_law"] : ["statutory_law"],
      top_k: 5,
      candidate_pool: 20,
      history: history.slice(-6),
    }),
  });
  if (!response.ok || !response.body) {
    const errBody = await response.json().catch(() => null);
    const detail =
      errBody && typeof errBody.detail === "string" ? errBody.detail : `HTTP ${response.status}`;
    throw new Error(detail);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const dispatchBlock = (block: string) => {
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    const payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
    if (eventName === "evidence") {
      callbacks.onEvidence(payload as unknown as RagSearchResult);
    } else if (eventName === "delta" && typeof payload.token === "string") {
      callbacks.onDelta(payload.token);
    } else if (eventName === "done") {
      callbacks.onDone(Boolean(payload.grounded_via_llm));
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary).trim();
      buffer = buffer.slice(boundary + 2);
      if (block) dispatchBlock(block);
      boundary = buffer.indexOf("\n\n");
    }
  }
  if (buffer.trim()) dispatchBlock(buffer.trim());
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
    headers: getByokHeaders(),
    body: formData,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body && typeof body.detail === "string" ? body.detail : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return (await response.json()) as ExtractPdfResponse;
}

export type BankPdfToCsvResponse = {
  filename: string;
  masked_text: string;
  csv_text: string;
  opening_balance: string;
  row_count: number;
};

export async function extractBankPdfToCsv(
  file: File,
  password?: string,
): Promise<BankPdfToCsvResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (password) formData.append("password", password);
  const response = await fetch("/api/core/api/v1/ingestion/bank-pdf-to-csv", {
    method: "POST",
    credentials: "same-origin",
    headers: getByokHeaders(),
    body: formData,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body && typeof body.detail === "string" ? body.detail : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return (await response.json()) as BankPdfToCsvResponse;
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

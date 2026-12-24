/**
 * Generated from apps/ai OpenAPI. Do not edit manually.
 */

export interface paths {
    "/api/v1/rag/ingest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Chunks */
        post: operations["ingest_chunks_api_v1_rag_ingest_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/ingest/markdown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Statutory Markdown */
        post: operations["ingest_statutory_markdown_api_v1_rag_ingest_markdown_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/feedback/mapping": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record Mapping Feedback */
        post: operations["record_mapping_feedback_api_v1_rag_feedback_mapping_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Search Rag */
        post: operations["search_rag_api_v1_rag_search_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/ask": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ask Rag
         * @description Answer an accounting/statutory query with Hybrid RAG evidence + conversational LLM.
         */
        post: operations["ask_rag_api_v1_rag_ask_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/ask/stream": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ask Rag Stream
         * @description Stream Hybrid RAG evidence followed by token-by-token SSE deltas.
         */
        post: operations["ask_rag_stream_api_v1_rag_ask_stream_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/packs/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Knowledge Pack Status
         * @description Report active statutory knowledge chunks and installed pack versions.
         */
        get: operations["get_knowledge_pack_status_api_v1_rag_packs_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rag/packs/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sync Knowledge Pack
         * @description Download, verify, and idempotently sync pre-embedded Knowledge Pack releases.
         */
        post: operations["sync_knowledge_pack_api_v1_rag_packs_sync_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/agents/classify-bank-row": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Classify Bank Row */
        post: operations["classify_bank_row_api_v1_agents_classify_bank_row_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/agents/models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Llm Models
         * @description Fetch live available model IDs from the configured OpenAI-compatible provider.
         */
        get: operations["list_llm_models_api_v1_agents_models_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/agents/ocr-images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ocr Images
         * @description Transcribe text from scanned PDF pages or invoice images using a Vision LLM.
         */
        post: operations["ocr_images_api_v1_agents_ocr_images_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/agents/parse-bank-text": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Parse Bank Text
         * @description Normalize extracted bank statement PDF text into verified-ready CSV rows.
         */
        post: operations["parse_bank_text_api_v1_agents_parse_bank_text_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Health
         * @description Liveness check.
         */
        get: operations["health_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** ChatTurnDTO */
        ChatTurnDTO: {
            /** Role */
            role: string;
            /** Content */
            content: string;
        };
        /** ClassificationDecision */
        ClassificationDecision: {
            /** Tally Ledger */
            tally_ledger: string;
            /**
             * Voucher Type
             * @enum {string}
             */
            voucher_type: "Payment" | "Receipt";
            /** Gst Treatment */
            gst_treatment: string;
            /** Tds Section */
            tds_section: string;
            /** Confidence */
            confidence: number;
            /**
             * Source Tier
             * @enum {string}
             */
            source_tier: "exact_rule" | "hybrid_rag" | "llm_fallback" | "human_fallback";
            /** Needs Human Review */
            needs_human_review: boolean;
            /** Reason */
            reason: string;
            /**
             * Rag Evidence Ids
             * @default []
             */
            rag_evidence_ids?: number[];
        };
        /** ClassificationRequest */
        ClassificationRequest: {
            /** Client Id */
            client_id: number;
            /** Narration */
            narration: string;
            /** Amount */
            amount: number | string;
            /** Is Debit */
            is_debit: boolean;
            /**
             * Available Ledgers
             * @default []
             */
            available_ledgers?: string[];
            /**
             * Tier1 Rules
             * @default []
             */
            tier1_rules?: components["schemas"]["Tier1RuleInput"][];
            /**
             * Fallback Ledger
             * @default Suspense Account
             */
            fallback_ledger?: string;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** IngestChunksRequest */
        IngestChunksRequest: {
            /** Chunks */
            chunks: components["schemas"]["RagChunkInput"][];
        };
        /** IngestMarkdownRequest */
        IngestMarkdownRequest: {
            /** Source Name */
            source_name: string;
            /** Act Name */
            act_name: string;
            /** Markdown Text */
            markdown_text: string;
            /**
             * Max Chars
             * @default 1200
             */
            max_chars?: number;
        };
        /** KnowledgePackStatusResponse */
        KnowledgePackStatusResponse: {
            /** Active Chunks */
            active_chunks: number;
            /** Pack Versions */
            pack_versions: string[];
            /** Pack Repo */
            pack_repo: string;
            /** Auto Sync Enabled */
            auto_sync_enabled: boolean;
        };
        /** KnowledgePackSyncRequest */
        KnowledgePackSyncRequest: {
            /** Release Url */
            release_url?: string | null;
        };
        /** LlmModelsResponse */
        LlmModelsResponse: {
            /** Base Url */
            base_url: string;
            /** Models */
            models: string[];
        };
        /** MappingFeedbackRequest */
        MappingFeedbackRequest: {
            /** Client Id */
            client_id: number;
            /** Vendor Name */
            vendor_name: string;
            /** Narration Pattern */
            narration_pattern: string;
            /** Tally Ledger */
            tally_ledger: string;
            /** Gst Treatment */
            gst_treatment: string;
            /**
             * Tds Section
             * @default None
             */
            tds_section?: string;
            /** Notes */
            notes?: string | null;
        };
        /** OcrImagesRequest */
        OcrImagesRequest: {
            /** Images */
            images: string[];
            /**
             * Document Hint
             * @default invoice
             */
            document_hint?: string;
        };
        /** OcrImagesResponse */
        OcrImagesResponse: {
            /** Extracted Text */
            extracted_text: string;
            /** Pages Processed */
            pages_processed: number;
        };
        /** ParseBankTextRequest */
        ParseBankTextRequest: {
            /** Masked Text */
            masked_text: string;
        };
        /** ParseBankTextResponse */
        ParseBankTextResponse: {
            /** Csv Text */
            csv_text: string;
            /** Opening Balance */
            opening_balance: string;
            /** Row Count */
            row_count: number;
        };
        /** RagAskRequest */
        RagAskRequest: {
            /** Query */
            query: string;
            /** Client Id */
            client_id?: number | null;
            /** Scopes */
            scopes?: ("client_memory" | "statutory_law")[];
            /**
             * Top K
             * @default 5
             */
            top_k?: number;
            /**
             * Candidate Pool
             * @default 25
             */
            candidate_pool?: number;
            /** History */
            history?: components["schemas"]["ChatTurnDTO"][];
        };
        /** RagAskResponse */
        RagAskResponse: {
            /** Answer */
            answer: string;
            /** Grounded Via Llm */
            grounded_via_llm: boolean;
            search: components["schemas"]["RagSearchResult"];
        };
        /**
         * RagCandidate
         * @description Retrieved candidate chunk with RRF and optional cross-encoder rerank scores.
         */
        RagCandidate: {
            /** Chunk Id */
            chunk_id: number;
            /**
             * Scope
             * @enum {string}
             */
            scope: "client_memory" | "statutory_law";
            /** Source Name */
            source_name: string;
            /** Content */
            content: string;
            /** Rrf Score */
            rrf_score: number;
            /** Rerank Score */
            rerank_score?: number | null;
            /** Metadata */
            metadata?: {
                [key: string]: string | number | boolean | null;
            };
        };
        /**
         * RagChunkInput
         * @description Structured document or client mapping unit ready for contextual ingestion.
         */
        RagChunkInput: {
            /**
             * Scope
             * @enum {string}
             */
            scope: "client_memory" | "statutory_law";
            /** Client Id */
            client_id?: number | null;
            /** Source Name */
            source_name: string;
            /** Context Header */
            context_header: string;
            /** Content */
            content: string;
            /** Metadata */
            metadata?: {
                [key: string]: string | number | boolean | null;
            };
        };
        /**
         * RagIngestSummary
         * @description Summary returned after idempotent batch ingestion.
         */
        RagIngestSummary: {
            /** Submitted */
            submitted: number;
            /** Unique Processed */
            unique_processed: number;
            /** Scope Keys */
            scope_keys: string[];
            /**
             * Deactivated
             * @default 0
             */
            deactivated?: number;
        };
        /** RagSearchRequest */
        RagSearchRequest: {
            /** Query */
            query: string;
            /** Client Id */
            client_id?: number | null;
            /** Scopes */
            scopes?: ("client_memory" | "statutory_law")[];
            /**
             * Top K
             * @default 5
             */
            top_k?: number;
            /**
             * Candidate Pool
             * @default 25
             */
            candidate_pool?: number;
        };
        /**
         * RagSearchResult
         * @description Confidence-gated RAG output consumed by specialist agents.
         */
        RagSearchResult: {
            /** Normalized Query */
            normalized_query: string;
            /** Candidates */
            candidates: components["schemas"]["RagCandidate"][];
            /** Needs Human Review */
            needs_human_review: boolean;
            /** Max Score */
            max_score: number;
        };
        /** Tier1RuleInput */
        Tier1RuleInput: {
            /** Match Token */
            match_token: string;
            /** Ledger Name */
            ledger_name: string;
            /**
             * Gst Treatment
             * @default None
             */
            gst_treatment?: string;
            /**
             * Tds Section
             * @default None
             */
            tds_section?: string;
        };
        /** ValidationError */
        ValidationError: {
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
            /** Input */
            input?: unknown;
            /** Context */
            ctx?: Record<string, never>;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    ingest_chunks_api_v1_rag_ingest_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IngestChunksRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagIngestSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ingest_statutory_markdown_api_v1_rag_ingest_markdown_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IngestMarkdownRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagIngestSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_mapping_feedback_api_v1_rag_feedback_mapping_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MappingFeedbackRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagIngestSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    search_rag_api_v1_rag_search_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RagSearchRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagSearchResult"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ask_rag_api_v1_rag_ask_post: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
                "x-llm-model"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RagAskRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagAskResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ask_rag_stream_api_v1_rag_ask_stream_post: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
                "x-llm-model"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RagAskRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_knowledge_pack_status_api_v1_rag_packs_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgePackStatusResponse"];
                };
            };
        };
    };
    sync_knowledge_pack_api_v1_rag_packs_sync_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["KnowledgePackSyncRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RagIngestSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    classify_bank_row_api_v1_agents_classify_bank_row_post: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
                "x-llm-model"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassificationRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassificationDecision"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_llm_models_api_v1_agents_models_get: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LlmModelsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ocr_images_api_v1_agents_ocr_images_post: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
                "x-llm-model"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OcrImagesRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OcrImagesResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    parse_bank_text_api_v1_agents_parse_bank_text_post: {
        parameters: {
            query?: never;
            header?: {
                "x-llm-api-key"?: string | null;
                "x-llm-base-url"?: string | null;
                "x-llm-model"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ParseBankTextRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ParseBankTextResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    health_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
}

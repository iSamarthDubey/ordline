/**
 * Generated from apps/api OpenAPI. Do not edit manually.
 */

export interface paths {
    "/api/v1/auth/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Providers */
        get: operations["list_providers_api_v1_auth_providers_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/session-state": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Session State
         * @description Public check used by auth pages to avoid 401 noise for signed-out visitors.
         */
        get: operations["session_state_api_v1_auth_session_state_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/dev-login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Dev Login
         * @description Development-only local sign-in for E2E without external OIDC credentials.
         */
        post: operations["dev_login_api_v1_auth_dev_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Begin Login */
        get: operations["begin_login_api_v1_auth_login__provider__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/callback/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Complete Login */
        get: operations["complete_login_api_v1_auth_callback__provider__get"];
        put?: never;
        /**
         * Complete Form Post Login
         * @description Apple returns authorization_code responses as a cross-site form_post.
         */
        post: operations["complete_form_post_login_api_v1_auth_callback__provider__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Me */
        get: operations["get_me_api_v1_auth_me_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Refresh Session */
        post: operations["refresh_session_api_v1_auth_refresh_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout_api_v1_auth_logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/switch-org": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Switch Organization */
        post: operations["switch_organization_api_v1_auth_switch_org_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/organizations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Organization */
        post: operations["create_organization_api_v1_auth_organizations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Members */
        get: operations["list_members_api_v1_auth_members_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Invite Member */
        post: operations["invite_member_api_v1_auth_invitations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/members/{membership_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove Member */
        delete: operations["remove_member_api_v1_auth_members__membership_id__delete"];
        options?: never;
        head?: never;
        /** Change Member Role */
        patch: operations["change_member_role_api_v1_auth_members__membership_id__patch"];
        trace?: never;
    };
    "/api/v1/clients": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Clients */
        get: operations["list_clients_api_v1_clients_get"];
        put?: never;
        /** Create Client */
        post: operations["create_client_api_v1_clients_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Client Summaries */
        get: operations["list_client_summaries_api_v1_clients_summary_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{client_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Client */
        patch: operations["update_client_api_v1_clients__client_id__patch"];
        trace?: never;
    };
    "/api/v1/clients/{client_id}/rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Mapping Rules */
        get: operations["list_mapping_rules_api_v1_clients__client_id__rules_get"];
        put?: never;
        /** Upsert Mapping Rule */
        post: operations["upsert_mapping_rule_api_v1_clients__client_id__rules_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{client_id}/ledgers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Tally Ledgers */
        get: operations["list_tally_ledgers_api_v1_clients__client_id__ledgers_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ingestion/bank-csv": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Bank Csv */
        post: operations["ingest_bank_csv_api_v1_ingestion_bank_csv_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ingestion/invoice-text": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Invoice Text */
        post: operations["ingest_invoice_text_api_v1_ingestion_invoice_text_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ingestion/gstr2b-json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Gstr2B Json */
        post: operations["ingest_gstr2b_json_api_v1_ingestion_gstr2b_json_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ingestion/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Documents */
        get: operations["list_documents_api_v1_ingestion_documents_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ingestion/extract-pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extract Pdf Text
         * @description Extract text from digital PDFs, or fall back to Vision OCR for scanned PDFs/images.
         */
        post: operations["extract_pdf_text_api_v1_ingestion_extract_pdf_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Knowledge Sources */
        get: operations["list_knowledge_sources_api_v1_knowledge_sources_get"];
        put?: never;
        /** Create Knowledge Source */
        post: operations["create_knowledge_source_api_v1_knowledge_sources_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Knowledge Versions */
        get: operations["list_knowledge_versions_api_v1_knowledge_versions_get"];
        put?: never;
        /** Create Knowledge Version */
        post: operations["create_knowledge_version_api_v1_knowledge_versions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions/{version_id}/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verify Knowledge Version */
        post: operations["verify_knowledge_version_api_v1_knowledge_versions__version_id__verify_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions/{version_id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Transition Knowledge Version Status */
        post: operations["transition_knowledge_version_status_api_v1_knowledge_versions__version_id__status_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions/{version_id}/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload Knowledge Document */
        post: operations["upload_knowledge_document_api_v1_knowledge_versions__version_id__upload_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions/{version_id}/extract": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Extract Uploaded Knowledge Document */
        post: operations["extract_uploaded_knowledge_document_api_v1_knowledge_versions__version_id__extract_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/knowledge/versions/{version_id}/ingest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ingest Verified Knowledge Document */
        post: operations["ingest_verified_knowledge_document_api_v1_knowledge_versions__version_id__ingest_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Draft Voucher */
        post: operations["create_draft_voucher_api_v1_accounting_vouchers_draft_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers/purchase-from-invoice": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Draft Purchase From Invoice */
        post: operations["draft_purchase_from_invoice_api_v1_accounting_vouchers_purchase_from_invoice_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers/draft-from-bank-row": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Draft Voucher From Bank Row */
        post: operations["draft_voucher_from_bank_row_api_v1_accounting_vouchers_draft_from_bank_row_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Vouchers */
        get: operations["list_vouchers_api_v1_accounting_vouchers_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve Vouchers */
        post: operations["approve_vouchers_api_v1_accounting_vouchers_approve_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/accounting/vouchers/{voucher_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Draft Voucher */
        patch: operations["update_draft_voucher_api_v1_accounting_vouchers__voucher_id__patch"];
        trace?: never;
    };
    "/api/v1/accounting/vouchers/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reject Vouchers */
        post: operations["reject_vouchers_api_v1_accounting_vouchers_reject_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/gstr2b": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Gstr2B Reconcile */
        post: operations["run_gstr2b_reconcile_api_v1_reconcile_gstr2b_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/brs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Bank Reconcile */
        post: operations["run_bank_reconcile_api_v1_reconcile_brs_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/gstr2b/workbook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Download Gstr2B Workbook */
        post: operations["download_gstr2b_workbook_api_v1_reconcile_gstr2b_workbook_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/brs/workbook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Download Brs Workbook */
        post: operations["download_brs_workbook_api_v1_reconcile_brs_workbook_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/tds-26q": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview Tds 26Q */
        post: operations["preview_tds_26q_api_v1_reconcile_tds_26q_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/gstr-3b": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview Gstr3B */
        post: operations["preview_gstr3b_api_v1_reconcile_gstr_3b_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/tds-24q": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview Tds 24Q */
        post: operations["preview_tds_24q_api_v1_reconcile_tds_24q_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/challan-281": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview Challan 281 */
        post: operations["preview_challan_281_api_v1_reconcile_challan_281_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/tax-audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Evaluate Tax Audit */
        post: operations["evaluate_tax_audit_api_v1_reconcile_tax_audit_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/parse-ais-json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Parse Ais Json Endpoint */
        post: operations["parse_ais_json_endpoint_api_v1_reconcile_parse_ais_json_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/ais-form16": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reconcile Ais Form16 */
        post: operations["reconcile_ais_form16_api_v1_reconcile_ais_form16_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/itr-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate Itr Draft */
        post: operations["generate_itr_draft_api_v1_reconcile_itr_draft_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/form16-pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Download Form16 Part B Pdf */
        post: operations["download_form16_part_b_pdf_api_v1_reconcile_form16_pdf_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/gstr2b/from-client": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Client Gstr2B Reconcile */
        post: operations["run_client_gstr2b_reconcile_api_v1_reconcile_gstr2b_from_client_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/gstr2b/from-client/workbook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Download Client Gstr2B Workbook */
        post: operations["download_client_gstr2b_workbook_api_v1_reconcile_gstr2b_from_client_workbook_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reconcile/tax-audit/from-client": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Evaluate Client Tax Audit */
        post: operations["evaluate_client_tax_audit_api_v1_reconcile_tax_audit_from_client_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/connectors/tally/ledgers/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sync Tally Ledgers
         * @description Receive synced Ledger Masters from the client's local TallyPrime bridge.
         */
        post: operations["sync_tally_ledgers_api_v1_connectors_tally_ledgers_sync_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/connectors/tally/pending": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Pull Pending Vouchers
         * @description Pull queued_for_tally vouchers as a ready-to-import TallyPrime XML envelope.
         */
        get: operations["pull_pending_vouchers_api_v1_connectors_tally_pending_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/connectors/tally/ack": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Acknowledge Tally Push
         * @description Mark queued vouchers as synced_to_tally or sync_failed using GUID receipts.
         */
        post: operations["acknowledge_tally_push_api_v1_connectors_tally_ack_post"];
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
        /**
         * AISData
         * @description Normalized Annual Information Statement (AIS) / Form 26AS summary.
         */
        "AISData-Input": {
            /** Financial Year */
            financial_year: string;
            /** Taxpayer Pan Masked */
            taxpayer_pan_masked: string;
            /** Subject Pan */
            subject_pan?: string | null;
            /** Salary Reported */
            salary_reported?: number | string | null;
            /** Salary Tds Reported */
            salary_tds_reported?: number | string | null;
            /** Savings Interest */
            savings_interest?: number | string | null;
            /** Fd Interest */
            fd_interest?: number | string | null;
            /** Interest Tds Reported */
            interest_tds_reported?: number | string | null;
            /** Dividend Income */
            dividend_income?: number | string | null;
        };
        /**
         * AISData
         * @description Normalized Annual Information Statement (AIS) / Form 26AS summary.
         */
        "AISData-Output": {
            /** Financial Year */
            financial_year: string;
            /** Taxpayer Pan Masked */
            taxpayer_pan_masked: string;
            /** Salary Reported */
            salary_reported?: string | null;
            /** Salary Tds Reported */
            salary_tds_reported?: string | null;
            /** Savings Interest */
            savings_interest?: string | null;
            /** Fd Interest */
            fd_interest?: string | null;
            /** Interest Tds Reported */
            interest_tds_reported?: string | null;
            /** Dividend Income */
            dividend_income?: string | null;
        };
        /** AISForm16ReconcileRequest */
        AISForm16ReconcileRequest: {
            /** Financial Year */
            financial_year: string;
            /** Client Label */
            client_label: string;
            form16?: components["schemas"]["Form16Data"] | null;
            ais?: components["schemas"]["AISData-Input"] | null;
            /** Bank Summaries */
            bank_summaries?: components["schemas"]["BankInterestSummary"][];
            /**
             * Tolerance
             * @default 1.00
             */
            tolerance?: number | string;
        };
        /** AISJsonRequest */
        AISJsonRequest: {
            /** Raw Json */
            raw_json: string;
        };
        /** ApprovalResult */
        ApprovalResult: {
            /** Approved Count */
            approved_count: number;
            /** Queued Guids */
            queued_guids: string[];
        };
        /** ApproveVouchersRequest */
        ApproveVouchersRequest: {
            /** Client Id */
            client_id: number;
            /** Voucher Ids */
            voucher_ids: number[];
            /** Learn Token */
            learn_token?: string | null;
            /** Learned Counterparty Ledger */
            learned_counterparty_ledger?: string | null;
        };
        /**
         * BankInterestSummary
         * @description Bank interest certificate or annual summary for AIS reconciliation.
         */
        BankInterestSummary: {
            /** Financial Year */
            financial_year: string;
            /** Bank Name */
            bank_name: string;
            /** Account Masked */
            account_masked: string;
            /** Subject Pan */
            subject_pan?: string | null;
            /** Savings Interest */
            savings_interest?: number | string | null;
            /** Fd Interest */
            fd_interest?: number | string | null;
            /** Tds Deducted */
            tds_deducted?: number | string | null;
        };
        /** BankReconFinding */
        BankReconFinding: {
            /** Reference */
            reference: string;
            status: components["schemas"]["BankTxMatchStatus"];
            /** Bank Amount */
            bank_amount: string;
            /** Ledger Amount */
            ledger_amount: string;
            /** Delta */
            delta: string;
            /** Detail */
            detail: string;
        };
        /** BankReconRequest */
        BankReconRequest: {
            /** Account Masked */
            account_masked: string;
            /** Period Label */
            period_label: string;
            /** Bank Lines */
            bank_lines: components["schemas"]["BankTxnForRecon"][];
            /** Ledger Payments */
            ledger_payments?: components["schemas"]["BookPaymentRecord"][];
            /**
             * Tolerance
             * @default 1.00
             */
            tolerance?: number | string;
        };
        /** BankReconciliationReport */
        BankReconciliationReport: {
            /** Account Masked */
            account_masked: string;
            /** Period Label */
            period_label: string;
            /** Matched Count */
            matched_count: number;
            /** Mismatch Count */
            mismatch_count: number;
            /** Unmatched Bank Count */
            unmatched_bank_count: number;
            /** Unmatched Ledger Count */
            unmatched_ledger_count: number;
            /** Total Bank Debit */
            total_bank_debit: string;
            /** Total Ledger Amount */
            total_ledger_amount: string;
            /** Unreconciled Amount */
            unreconciled_amount: string;
            /** Basis Digest */
            basis_digest: string;
            /** Findings */
            findings: components["schemas"]["BankReconFinding"][];
        };
        /**
         * BankRowFailure
         * @description Row whose arithmetic does not reconcile with the running balance.
         */
        BankRowFailure: {
            /** Row No */
            row_no: number;
            /** Expected Balance */
            expected_balance: string;
            /** Actual Balance */
            actual_balance: string;
            /** Delta */
            delta: string;
        };
        /**
         * BankStatementRow
         * @description Single extracted row from a bank statement PDF or CSV.
         */
        BankStatementRow: {
            /** Row No */
            row_no: number;
            /**
             * Txn Date
             * Format: date
             */
            txn_date: string;
            /** Narration */
            narration: string;
            /** Reference */
            reference?: string | null;
            /**
             * Debit
             * @default 0.00
             */
            debit?: number | string;
            /**
             * Credit
             * @default 0.00
             */
            credit?: number | string;
            /** Balance */
            balance: number | string;
        };
        /**
         * BankStatementVerification
         * @description Deterministic verification outcome for an entire bank statement.
         */
        BankStatementVerification: {
            /** Verified */
            verified: boolean;
            /** Row Count */
            row_count: number;
            /** Opening Balance */
            opening_balance: string;
            /** Closing Balance */
            closing_balance: string;
            /** Total Debits */
            total_debits: string;
            /** Total Credits */
            total_credits: string;
            /** Failures */
            failures: components["schemas"]["BankRowFailure"][];
            /** Basis Digest */
            basis_digest: string;
        };
        /**
         * BankTxMatchStatus
         * @enum {string}
         */
        BankTxMatchStatus: "matched" | "amount_mismatch" | "unmatched_bank" | "unmatched_ledger";
        /** BankTxnForRecon */
        BankTxnForRecon: {
            /** Reference */
            reference: string;
            /**
             * Debit
             * @default 0.00
             */
            debit?: number | string;
        };
        /** Body_extract_pdf_text_api_v1_ingestion_extract_pdf_post */
        Body_extract_pdf_text_api_v1_ingestion_extract_pdf_post: {
            /**
             * File
             * Format: binary
             */
            file: Blob;
            /** Password */
            password?: string | null;
        };
        /** Body_upload_knowledge_document_api_v1_knowledge_versions__version_id__upload_post */
        Body_upload_knowledge_document_api_v1_knowledge_versions__version_id__upload_post: {
            /**
             * File
             * Format: binary
             */
            file: Blob;
        };
        /** BookPaymentRecord */
        BookPaymentRecord: {
            /** Reference */
            reference: string;
            /** Party Name */
            party_name: string;
            /** Amount */
            amount: number | string;
        };
        /** Challan281Input */
        Challan281Input: {
            /** Deductor Tan */
            deductor_tan: string;
            /** Assessment Year */
            assessment_year: string;
            /**
             * Major Head
             * @enum {string}
             */
            major_head: "0020" | "0021";
            /**
             * Minor Head
             * @default 200
             * @enum {string}
             */
            minor_head?: "200" | "400";
            /** Section Code */
            section_code: string;
            /** Tds Amount */
            tds_amount: number | string;
            /**
             * Surcharge
             * @default 0.00
             */
            surcharge?: number | string;
            /**
             * Education Cess
             * @default 0.00
             */
            education_cess?: number | string;
            /**
             * Interest
             * @default 0.00
             */
            interest?: number | string;
            /**
             * Fee 234E
             * @default 0.00
             */
            fee_234e?: number | string;
        };
        /** Challan281Summary */
        Challan281Summary: {
            /** Deductor Tan */
            deductor_tan: string;
            /** Assessment Year */
            assessment_year: string;
            /**
             * Major Head
             * @enum {string}
             */
            major_head: "0020" | "0021";
            /**
             * Minor Head
             * @enum {string}
             */
            minor_head: "200" | "400";
            /** Section Code */
            section_code: string;
            /** Tds Amount */
            tds_amount: string;
            /** Surcharge */
            surcharge: string;
            /** Education Cess */
            education_cess: string;
            /** Interest */
            interest: string;
            /** Fee 234E */
            fee_234e: string;
            /** Raw Total */
            raw_total: string;
            /** Total Payable 288B */
            total_payable_288b: string;
            /** Basis Digest */
            basis_digest: string;
        };
        /** ClientGSTR2BRequest */
        ClientGSTR2BRequest: {
            /** Client Id */
            client_id: number;
            /** Return Period */
            return_period: string;
            /**
             * Tolerance
             * @default 1.00
             */
            tolerance?: number | string;
        };
        /** ClientResponse */
        ClientResponse: {
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Tally Company Name */
            tally_company_name: string;
            /** Pan */
            pan: string | null;
            /** Gstin */
            gstin: string | null;
            /** Tan */
            tan: string | null;
        };
        /** ClientSummaryResponse */
        ClientSummaryResponse: {
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Tally Company Name */
            tally_company_name: string;
            /** Pan */
            pan: string | null;
            /** Gstin */
            gstin: string | null;
            /** Tan */
            tan: string | null;
            /** Document Count */
            document_count: number;
            /** Draft Count */
            draft_count: number;
            /** Queued Count */
            queued_count: number;
            /** Synced Count */
            synced_count: number;
            /** Failed Count */
            failed_count: number;
            /** Ledger Count */
            ledger_count: number;
            /** Rule Count */
            rule_count: number;
        };
        /** ClientTaxAuditRequest */
        ClientTaxAuditRequest: {
            /** Client Id */
            client_id: number;
            /** Financial Year */
            financial_year: string;
        };
        /** CreateClientRequest */
        CreateClientRequest: {
            /** Name */
            name: string;
            /** Tally Company Name */
            tally_company_name: string;
            /** Pan */
            pan?: string | null;
            /** Gstin */
            gstin?: string | null;
            /** Tan */
            tan?: string | null;
        };
        /** CreateDraftVoucherRequest */
        CreateDraftVoucherRequest: {
            /** Client Id */
            client_id: number;
            /** Document Id */
            document_id?: number | null;
            /** Guid */
            guid?: string | null;
            /** Voucher Date */
            voucher_date: string;
            /**
             * Voucher Type
             * @enum {string}
             */
            voucher_type: "Payment" | "Receipt" | "Contra" | "Journal" | "Purchase" | "Sales";
            /** Reference */
            reference: string;
            /** Narration */
            narration: string;
            /** Lines */
            lines: components["schemas"]["TallyVoucherLine"][];
            /**
             * Confidence
             * @default 1
             */
            confidence?: number;
            /**
             * Source Tier
             * @default manual
             * @enum {string}
             */
            source_tier?: "exact_rule" | "hybrid_rag" | "llm_fallback" | "human_fallback" | "manual";
        };
        /** CreateKnowledgeSourceRequest */
        CreateKnowledgeSourceRequest: {
            /** Title */
            title: string;
            /** Category */
            category: string;
            /** Jurisdiction */
            jurisdiction: string;
            /** Issuing Authority */
            issuing_authority: string;
            /** Description */
            description?: string | null;
        };
        /** CreateKnowledgeVersionRequest */
        CreateKnowledgeVersionRequest: {
            /** Source Id */
            source_id: number;
            /** Version Label */
            version_label: string;
            /** Publication Date */
            publication_date?: string | null;
            /** Effective From */
            effective_from?: string | null;
            /** Effective To */
            effective_to?: string | null;
            /**
             * Official Url
             * Format: uri
             */
            official_url: string;
        };
        /** CreateOrgRequest */
        CreateOrgRequest: {
            /** Name */
            name: string;
            /** Slug */
            slug: string;
        };
        /** DevLoginRequest */
        DevLoginRequest: {
            /** Email */
            email: string;
            /** Name */
            name?: string | null;
        };
        /** DocumentSummaryResponse */
        DocumentSummaryResponse: {
            /** Id */
            id: number;
            /** Client Id */
            client_id: number;
            /** Doc Type */
            doc_type: string;
            /** Filename */
            filename: string;
            /** Math Verified */
            math_verified: boolean;
            /** Basis Digest */
            basis_digest: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** DraftFromBankRowRequest */
        DraftFromBankRowRequest: {
            /** Client Id */
            client_id: number;
            /** Document Id */
            document_id?: number | null;
            /** Bank Ledger */
            bank_ledger: string;
            /**
             * Fallback Ledger
             * @default Suspense Account
             */
            fallback_ledger?: string;
            row: components["schemas"]["BankStatementRow"];
        };
        /** ExpenseAuditEntry */
        ExpenseAuditEntry: {
            /** Voucher Ref */
            voucher_ref: string;
            /** Vendor Name */
            vendor_name: string;
            /** Amount */
            amount: number | string;
            /**
             * Payment Mode
             * @default bank
             * @enum {string}
             */
            payment_mode?: "bank" | "cash" | "upi" | "cheque";
            /**
             * Is Transport Operator
             * @default false
             */
            is_transport_operator?: boolean;
            /**
             * Is Msme Micro Or Small
             * @default false
             */
            is_msme_micro_or_small?: boolean;
            /**
             * Has Written Msme Agreement
             * @default true
             */
            has_written_msme_agreement?: boolean;
            /**
             * Days Outstanding
             * @default 0
             */
            days_outstanding?: number;
            /**
             * Gst Itc Claimed
             * @default 0.00
             */
            gst_itc_claimed?: number | string;
            /**
             * Blocked Itc Category
             * @default none
             * @enum {string}
             */
            blocked_itc_category?: "none" | "motor_vehicle" | "food_and_beverage" | "club_membership" | "personal_consumption" | "works_contract_immovable";
        };
        /** ExtractPdfResponse */
        ExtractPdfResponse: {
            /** Filename */
            filename: string;
            /** Masked Text */
            masked_text: string;
        };
        /**
         * FindingSeverity
         * @enum {string}
         */
        FindingSeverity: "match" | "mismatch" | "missing_source" | "not_comparable";
        /**
         * Form16Data
         * @description Extracted Form 16 Part A/B summary for one salaried taxpayer.
         */
        Form16Data: {
            /** Financial Year */
            financial_year: string;
            /** Assessment Year */
            assessment_year: string;
            /** Employer Name */
            employer_name: string;
            /** Employer Tan */
            employer_tan: string;
            /** Employee Pan Masked */
            employee_pan_masked: string;
            /** Subject Pan */
            subject_pan?: string | null;
            /** Gross Salary */
            gross_salary: number | string;
            /**
             * Standard Deduction
             * @default 0.00
             */
            standard_deduction?: number | string;
            /**
             * Chapter Via Deductions
             * @default 0.00
             */
            chapter_via_deductions?: number | string;
            /** Declared Other Income */
            declared_other_income?: number | string | null;
            /** Tds Deducted */
            tds_deducted: number | string;
        };
        /** Form16PDFRequest */
        Form16PDFRequest: {
            form16: components["schemas"]["Form16Data"];
            /** Employee Name */
            employee_name: string;
            /** Computed Tax */
            computed_tax?: number | string | null;
        };
        /** Form3CDClauseSummary */
        Form3CDClauseSummary: {
            /** Financial Year */
            financial_year: string;
            /** Client Label */
            client_label: string;
            /** Flag Count */
            flag_count: number;
            /** Disallowed 40A3 Total */
            disallowed_40a3_total: string;
            /** Disallowed 43Bh Total */
            disallowed_43bh_total: string;
            /** Blocked Itc 17 5 Total */
            blocked_itc_17_5_total: string;
            /** Basis Digest */
            basis_digest: string;
            /** Flags */
            flags: components["schemas"]["TaxAuditFlag"][];
        };
        /**
         * GSTFindingStatus
         * @enum {string}
         */
        GSTFindingStatus: "matched" | "amount_mismatch" | "missing_in_2b" | "missing_in_books";
        /** GSTInvoiceRecord */
        "GSTInvoiceRecord-Input": {
            /** Supplier Gstin */
            supplier_gstin: string;
            /** Recipient Gstin */
            recipient_gstin: string;
            /** Return Period */
            return_period: string;
            /** Invoice Number */
            invoice_number: string;
            /** Taxable Value */
            taxable_value: number | string;
            /**
             * Igst
             * @default 0.00
             */
            igst?: number | string;
            /**
             * Cgst
             * @default 0.00
             */
            cgst?: number | string;
            /**
             * Sgst
             * @default 0.00
             */
            sgst?: number | string;
        };
        /** GSTInvoiceRecord */
        "GSTInvoiceRecord-Output": {
            /** Supplier Gstin */
            supplier_gstin: string;
            /** Recipient Gstin */
            recipient_gstin: string;
            /** Return Period */
            return_period: string;
            /** Invoice Number */
            invoice_number: string;
            /** Taxable Value */
            taxable_value: string;
            /**
             * Igst
             * @default 0.00
             */
            igst?: string;
            /**
             * Cgst
             * @default 0.00
             */
            cgst?: string;
            /**
             * Sgst
             * @default 0.00
             */
            sgst?: string;
        };
        /** GSTR2BReconcileRequest */
        GSTR2BReconcileRequest: {
            /** Return Period */
            return_period: string;
            /** Recipient Gstin */
            recipient_gstin: string;
            /** Purchase Register */
            purchase_register?: components["schemas"]["GSTInvoiceRecord-Input"][];
            /** Gstr2B Entries */
            gstr2b_entries?: components["schemas"]["GSTInvoiceRecord-Input"][];
            /**
             * Tolerance
             * @default 1.00
             */
            tolerance?: number | string;
        };
        /** GSTR3BRequest */
        GSTR3BRequest: {
            /** Gstin */
            gstin: string;
            /** Return Period */
            return_period: string;
            /** Outward Supplies */
            outward_supplies?: components["schemas"]["OutwardSupplyRecord"][];
            /** Eligible Itc Invoices */
            eligible_itc_invoices?: components["schemas"]["GSTInvoiceRecord-Input"][];
        };
        /** GSTR3BSummary */
        GSTR3BSummary: {
            /** Gstin */
            gstin: string;
            /** Return Period */
            return_period: string;
            /** Outward Invoice Count */
            outward_invoice_count: number;
            /** Outward Taxable Value */
            outward_taxable_value: string;
            /** Outward Igst */
            outward_igst: string;
            /** Outward Cgst */
            outward_cgst: string;
            /** Outward Sgst */
            outward_sgst: string;
            /** Eligible Itc Igst */
            eligible_itc_igst: string;
            /** Eligible Itc Cgst */
            eligible_itc_cgst: string;
            /** Eligible Itc Sgst */
            eligible_itc_sgst: string;
            /** Net Cash Igst */
            net_cash_igst: string;
            /** Net Cash Cgst */
            net_cash_cgst: string;
            /** Net Cash Sgst */
            net_cash_sgst: string;
            /** Total Net Cash Payable */
            total_net_cash_payable: string;
            /** Basis Digest */
            basis_digest: string;
        };
        /** GSTReconciliationFinding */
        GSTReconciliationFinding: {
            /** Supplier Gstin */
            supplier_gstin: string;
            /** Invoice Number */
            invoice_number: string;
            status: components["schemas"]["GSTFindingStatus"];
            /** Books Tax */
            books_tax: string;
            /** Gstr2B Tax */
            gstr2b_tax: string;
            /** Tax Delta */
            tax_delta: string;
            /** Detail */
            detail: string;
        };
        /** GSTReconciliationReport */
        GSTReconciliationReport: {
            /** Return Period */
            return_period: string;
            /** Recipient Gstin */
            recipient_gstin: string;
            /**
             * Release Status
             * @default draft
             * @constant
             */
            release_status?: "draft";
            /** Matched Count */
            matched_count: number;
            /** Mismatch Count */
            mismatch_count: number;
            /** Missing In 2B Count */
            missing_in_2b_count: number;
            /** Missing In Books Count */
            missing_in_books_count: number;
            /** Total Books Tax */
            total_books_tax: string;
            /** Total Statement Tax */
            total_statement_tax: string;
            /** Sum Absolute Tax Deltas */
            sum_absolute_tax_deltas: string;
            /** Basis Digest */
            basis_digest: string;
            /** Findings */
            findings: components["schemas"]["GSTReconciliationFinding"][];
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** ITRDraftDocument */
        ITRDraftDocument: {
            /**
             * Schema Version
             * @default itr1_draft_v1
             */
            schema_version?: string;
            /**
             * Draft For Ca Review
             * @default true
             */
            draft_for_ca_review?: boolean;
            /**
             * Itr Form
             * @default ITR-1
             * @enum {string}
             */
            itr_form?: "ITR-1" | "ITR-4";
            /**
             * Regime
             * @enum {string}
             */
            regime: "new" | "old";
            /** Financial Year */
            financial_year: string;
            /** Assessment Year */
            assessment_year: string;
            /** Taxpayer Pan Masked */
            taxpayer_pan_masked: string;
            /** Gross Salary */
            gross_salary: string;
            /** Standard Deduction */
            standard_deduction: string;
            /** Income From Other Sources */
            income_from_other_sources: string;
            /** Chapter Via Deductions */
            chapter_via_deductions: string;
            /** Total Taxable Income */
            total_taxable_income: string;
            /** Total Tds Credit */
            total_tds_credit: string;
            /** Basis Digest */
            basis_digest: string;
        };
        /** ITRDraftRequest */
        ITRDraftRequest: {
            form16: components["schemas"]["Form16Data"];
            ais?: components["schemas"]["AISData-Input"] | null;
            /**
             * Regime
             * @default new
             * @enum {string}
             */
            regime?: "new" | "old";
            /**
             * Itr Form
             * @default ITR-1
             * @enum {string}
             */
            itr_form?: "ITR-1" | "ITR-4";
        };
        /** IngestBankCSVRequest */
        IngestBankCSVRequest: {
            /** Client Id */
            client_id: number;
            /** Filename */
            filename: string;
            /** Opening Balance */
            opening_balance: number | string;
            /** Csv Text */
            csv_text: string;
        };
        /** IngestBankCSVResponse */
        IngestBankCSVResponse: {
            /** Document Id */
            document_id: number;
            /** Deduplicated */
            deduplicated: boolean;
            verification: components["schemas"]["BankStatementVerification"];
        };
        /** IngestGSTR2BRequest */
        IngestGSTR2BRequest: {
            /** Client Id */
            client_id: number;
            /** Filename */
            filename: string;
            /** Raw Json */
            raw_json: string;
            /** Recipient Gstin */
            recipient_gstin?: string | null;
            /** Return Period */
            return_period?: string | null;
        };
        /** IngestGSTR2BResponse */
        IngestGSTR2BResponse: {
            /** Document Id */
            document_id: number;
            /** Deduplicated */
            deduplicated: boolean;
            /** Invoice Count */
            invoice_count: number;
            /** Invoices */
            invoices: components["schemas"]["GSTInvoiceRecord-Output"][];
        };
        /** IngestInvoiceTextRequest */
        IngestInvoiceTextRequest: {
            /** Client Id */
            client_id: number;
            /** Filename */
            filename: string;
            /** Recipient Gstin */
            recipient_gstin: string;
            /** Return Period */
            return_period: string;
            /** Invoice Text */
            invoice_text: string;
        };
        /** IngestInvoiceTextResponse */
        IngestInvoiceTextResponse: {
            /** Document Id */
            document_id: number;
            /** Deduplicated */
            deduplicated: boolean;
            invoice: components["schemas"]["GSTInvoiceRecord-Output"];
        };
        /** InvitationDTO */
        InvitationDTO: {
            /** Id */
            id: number;
            /** Org Id */
            org_id: number;
            /** Email */
            email: string;
            /** Role */
            role: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** Accepted At */
            accepted_at?: string | null;
        };
        /** InviteMemberRequest */
        InviteMemberRequest: {
            /** Email */
            email: string;
            /** Role */
            role: string;
        };
        /** KnowledgeExtractionResponse */
        KnowledgeExtractionResponse: {
            /** Version Id */
            version_id: number;
            /** Extraction Status */
            extraction_status: string;
            /** Extracted Sha256 */
            extracted_sha256: string;
            /** Extracted Storage Key */
            extracted_storage_key: string;
            /** Character Count */
            character_count: number;
            /** Page Count */
            page_count: number;
        };
        /** KnowledgeSourceResponse */
        KnowledgeSourceResponse: {
            /** Id */
            id: number;
            /** Title */
            title: string;
            /** Category */
            category: string;
            /** Jurisdiction */
            jurisdiction: string;
            /** Issuing Authority */
            issuing_authority: string;
            /** Description */
            description: string | null;
        };
        /** KnowledgeUploadResponse */
        KnowledgeUploadResponse: {
            /** Version Id */
            version_id: number;
            /** Source Id */
            source_id: number;
            /** Filename */
            filename: string;
            /** File Sha256 */
            file_sha256: string;
            /** Storage Key */
            storage_key: string;
            /** Status */
            status: string;
        };
        /** KnowledgeVersionResponse */
        KnowledgeVersionResponse: {
            /** Id */
            id: number;
            /** Source Id */
            source_id: number;
            /** Version Label */
            version_label: string;
            /** Publication Date */
            publication_date: string | null;
            /** Effective From */
            effective_from: string | null;
            /** Effective To */
            effective_to: string | null;
            /** Official Url */
            official_url: string | null;
            /** File Sha256 */
            file_sha256: string | null;
            /** Storage Key */
            storage_key: string | null;
            /** Original Filename */
            original_filename?: string | null;
            /** Extracted Sha256 */
            extracted_sha256?: string | null;
            /** Extracted Storage Key */
            extracted_storage_key?: string | null;
            /**
             * Extraction Status
             * @default not_started
             */
            extraction_status?: string;
            /** Extraction Error */
            extraction_error?: string | null;
            /** Status */
            status: string;
            /** Verified By */
            verified_by?: string | null;
            /** Verified At */
            verified_at?: string | null;
            /** Verification Notes */
            verification_notes?: string | null;
        };
        /** MappingRuleDTO */
        MappingRuleDTO: {
            /** Match Token */
            match_token: string;
            /** Ledger Name */
            ledger_name: string;
            /**
             * Voucher Type
             * @default Payment
             */
            voucher_type?: string;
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
        /** MappingRuleResponse */
        MappingRuleResponse: {
            /** Id */
            id: number;
            /** Client Id */
            client_id: number;
            /** Match Token */
            match_token: string;
            /** Ledger Name */
            ledger_name: string;
            /** Voucher Type */
            voucher_type: string;
            /** Gst Treatment */
            gst_treatment: string;
            /** Tds Section */
            tds_section: string;
            /** Hit Count */
            hit_count: number;
        };
        /** MeResponse */
        MeResponse: {
            user: components["schemas"]["UserDTO"];
            /** Active Org Id */
            active_org_id: number | null;
            /** Memberships */
            memberships: components["schemas"]["MembershipDTO"][];
        };
        /** MemberDTO */
        MemberDTO: {
            /** Membership Id */
            membership_id: number;
            /** User Id */
            user_id: number;
            /** Email */
            email: string;
            /** Name */
            name: string;
            /** Role */
            role: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** MembershipDTO */
        MembershipDTO: {
            /** Org Id */
            org_id: number;
            /** Org Name */
            org_name: string;
            /** Org Slug */
            org_slug: string;
            /** Role */
            role: string;
        };
        /** OutwardSupplyRecord */
        OutwardSupplyRecord: {
            /** Invoice Number */
            invoice_number: string;
            /** Taxable Value */
            taxable_value: number | string;
            /**
             * Igst
             * @default 0.00
             */
            igst?: number | string;
            /**
             * Cgst
             * @default 0.00
             */
            cgst?: number | string;
            /**
             * Sgst
             * @default 0.00
             */
            sgst?: number | string;
        };
        /** PendingTallyBatchResponse */
        PendingTallyBatchResponse: {
            /** Client Id */
            client_id: number;
            /** Company Name */
            company_name: string;
            /** Voucher Count */
            voucher_count: number;
            /** Guids */
            guids: string[];
            /** Tally Xml */
            tally_xml: string | null;
        };
        /** ProviderInfo */
        ProviderInfo: {
            /** Id */
            id: string;
            /** Label */
            label: string;
            /** Configured */
            configured: boolean;
        };
        /** ProvidersResponse */
        ProvidersResponse: {
            /** Providers */
            providers: components["schemas"]["ProviderInfo"][];
            /**
             * Dev Login Enabled
             * @default false
             */
            dev_login_enabled?: boolean;
        };
        /** PurchaseFromInvoiceRequest */
        PurchaseFromInvoiceRequest: {
            /** Client Id */
            client_id: number;
            /** Document Id */
            document_id?: number | null;
            /** Voucher Date */
            voucher_date: string;
            /** Supplier Ledger */
            supplier_ledger: string;
            /** Expense Ledger */
            expense_ledger: string;
            invoice: components["schemas"]["GSTInvoiceRecord-Input"];
            /**
             * Is Msme Vendor
             * @default false
             */
            is_msme_vendor?: boolean;
            /**
             * Days Unpaid
             * @default 0
             */
            days_unpaid?: number;
            /**
             * Blocked Itc Category
             * @default false
             */
            blocked_itc_category?: boolean;
        };
        /**
         * ReconciliationFinding
         * @description Single deterministic check between two statutory or financial sources.
         */
        ReconciliationFinding: {
            /** Code */
            code: string;
            /** Label */
            label: string;
            severity: components["schemas"]["FindingSeverity"];
            /** Source A Name */
            source_a_name: string;
            /** Source A Amount */
            source_a_amount: string | null;
            /** Source B Name */
            source_b_name: string;
            /** Source B Amount */
            source_b_amount: string | null;
            /** Delta */
            delta: string | null;
            /** Detail */
            detail: string;
        };
        /**
         * ReconciliationReport
         * @description Deterministic Form 16 / AIS / Bank interest reconciliation report.
         */
        ReconciliationReport: {
            /** Financial Year */
            financial_year: string;
            /**
             * Release Status
             * @default draft
             * @constant
             */
            release_status?: "draft";
            /** Client Label */
            client_label: string;
            /** Findings */
            findings: components["schemas"]["ReconciliationFinding"][];
            /** Mismatch Count */
            mismatch_count: number;
            /** Missing Source Count */
            missing_source_count: number;
            /**
             * Not Comparable Count
             * @default 0
             */
            not_comparable_count?: number;
            /** Total Unreconciled Amount */
            total_unreconciled_amount: string;
        };
        /** RejectResult */
        RejectResult: {
            /** Rejected Count */
            rejected_count: number;
        };
        /** RejectVouchersRequest */
        RejectVouchersRequest: {
            /** Client Id */
            client_id: number;
            /** Voucher Ids */
            voucher_ids: number[];
        };
        /**
         * SalaryTdsRow
         * @description Normalized salary TDS row used by Form 24Q and Form 16 cross-checks.
         */
        SalaryTdsRow: {
            /** Employee Code */
            employee_code: string;
            /** Employee Name */
            employee_name: string;
            /** Gross Salary */
            gross_salary: number | string;
            /** Tds Deducted */
            tds_deducted: number | string;
            /** Financial Year */
            financial_year?: string | null;
            /** Quarter */
            quarter?: ("Q1" | "Q2" | "Q3" | "Q4") | null;
            /** Employer Tan */
            employer_tan?: string | null;
            /** Subject Pan */
            subject_pan?: string | null;
        };
        /** SessionStateResponse */
        SessionStateResponse: {
            /** Authenticated */
            authenticated: boolean;
        };
        /** SwitchOrgRequest */
        SwitchOrgRequest: {
            /** Org Id */
            org_id: number;
        };
        /** SyncTallyLedgersRequest */
        SyncTallyLedgersRequest: {
            /** Client Id */
            client_id: number;
            /** Ledgers */
            ledgers: components["schemas"]["SyncedLedgerItem"][];
        };
        /** SyncedLedgerItem */
        SyncedLedgerItem: {
            /** Ledger Name */
            ledger_name: string;
            /** Parent Group */
            parent_group: string;
            /** Gstin */
            gstin?: string | null;
            /** Tds Section */
            tds_section?: string | null;
        };
        /** TDS24QDeducteeSummary */
        TDS24QDeducteeSummary: {
            /** Employee Code */
            employee_code: string;
            /** Employee Name */
            employee_name: string;
            /** Gross Salary */
            gross_salary: string;
            /** Tds Deducted */
            tds_deducted: string;
        };
        /** TDS24QPreview */
        TDS24QPreview: {
            /** Financial Year */
            financial_year: string;
            /**
             * Quarter
             * @enum {string}
             */
            quarter: "Q1" | "Q2" | "Q3" | "Q4";
            /** Employer Tan */
            employer_tan: string;
            /** Due Date */
            due_date?: string | null;
            /**
             * Release Status
             * @default draft
             * @constant
             */
            release_status?: "draft";
            /** Deductee Count */
            deductee_count: number;
            /** Total Gross Salary */
            total_gross_salary: string;
            /** Total Tds Deducted */
            total_tds_deducted: string;
            /** Basis Digest */
            basis_digest: string;
            /** Deductees */
            deductees: components["schemas"]["TDS24QDeducteeSummary"][];
        };
        /** TDS24QRequest */
        TDS24QRequest: {
            /** Financial Year */
            financial_year: string;
            /**
             * Quarter
             * @enum {string}
             */
            quarter: "Q1" | "Q2" | "Q3" | "Q4";
            /** Employer Tan */
            employer_tan: string;
            /** Salary Rows */
            salary_rows: components["schemas"]["SalaryTdsRow"][];
        };
        /** TDS26QDeducteeLine */
        TDS26QDeducteeLine: {
            /** Vendor Name */
            vendor_name: string;
            /** Vendor Pan Masked */
            vendor_pan_masked: string;
            /**
             * Section
             * @enum {string}
             */
            section: "194C_IND" | "194C_CORP" | "194J_TECH" | "194J_PROF" | "194I_PLANT" | "194I_LAND" | "194H";
            /** Gross Amount */
            gross_amount: string;
            /** Applicable Rate */
            applicable_rate: string;
            /** Expected Tds */
            expected_tds: string;
            /** Tds Already Deducted */
            tds_already_deducted: string;
            /** Short Deduction */
            short_deduction: string;
        };
        /** TDS26QRequest */
        TDS26QRequest: {
            /** Financial Year */
            financial_year: string;
            /**
             * Quarter
             * @enum {string}
             */
            quarter: "Q1" | "Q2" | "Q3" | "Q4";
            /** Deductor Tan */
            deductor_tan: string;
            /** Payments */
            payments: components["schemas"]["VendorPaymentForTDS"][];
        };
        /** TDS26QSummary */
        TDS26QSummary: {
            /** Financial Year */
            financial_year: string;
            /**
             * Quarter
             * @enum {string}
             */
            quarter: "Q1" | "Q2" | "Q3" | "Q4";
            /** Deductor Tan */
            deductor_tan: string;
            /** Deductee Count */
            deductee_count: number;
            /** Total Gross Amount */
            total_gross_amount: string;
            /** Total Expected Tds */
            total_expected_tds: string;
            /** Total Deducted Tds */
            total_deducted_tds: string;
            /** Total Shortfall */
            total_shortfall: string;
            /** Basis Digest */
            basis_digest: string;
            /** Lines */
            lines: components["schemas"]["TDS26QDeducteeLine"][];
        };
        /** TallyAckItem */
        TallyAckItem: {
            /**
             * Guid
             * Format: uuid
             */
            guid: string;
            /**
             * Status
             * @enum {string}
             */
            status: "synced" | "failed";
            /** Tally Master Id */
            tally_master_id?: string | null;
            /** Error */
            error?: string | null;
        };
        /** TallyAckRequest */
        TallyAckRequest: {
            /** Client Id */
            client_id: number;
            /** Results */
            results: components["schemas"]["TallyAckItem"][];
        };
        /** TallyAckSummary */
        TallyAckSummary: {
            /** Synced */
            synced: number;
            /** Failed */
            failed: number;
        };
        /** TallyLedgerResponse */
        TallyLedgerResponse: {
            /** Id */
            id: number;
            /** Client Id */
            client_id: number;
            /** Ledger Name */
            ledger_name: string;
            /** Parent Group */
            parent_group: string;
            /** Gstin */
            gstin: string | null;
            /** Tds Section */
            tds_section: string | null;
            /**
             * Synced At
             * Format: date-time
             */
            synced_at: string;
        };
        /**
         * TallyVoucherLine
         * @description Single debit or credit ledger line within a Tally voucher.
         */
        TallyVoucherLine: {
            /** Ledger Name */
            ledger_name: string;
            /** Is Debit */
            is_debit: boolean;
            /** Amount */
            amount: number | string;
        };
        /** TaxAuditFlag */
        TaxAuditFlag: {
            /**
             * Clause
             * @enum {string}
             */
            clause: "3CD-21(d)-40A(3)" | "3CD-26-43B(h)" | "CGST-17(5)";
            /** Voucher Ref */
            voucher_ref: string;
            /** Vendor Name */
            vendor_name: string;
            /** Flagged Amount */
            flagged_amount: string;
            /** Reason */
            reason: string;
        };
        /** TaxAuditRequest */
        TaxAuditRequest: {
            /** Financial Year */
            financial_year: string;
            /** Client Label */
            client_label: string;
            /** Entries */
            entries?: components["schemas"]["ExpenseAuditEntry"][];
        };
        /** UpdateClientRequest */
        UpdateClientRequest: {
            /** Name */
            name?: string | null;
            /** Tally Company Name */
            tally_company_name?: string | null;
            /** Pan */
            pan?: string | null;
            /** Gstin */
            gstin?: string | null;
            /** Tan */
            tan?: string | null;
        };
        /** UpdateDraftVoucherRequest */
        UpdateDraftVoucherRequest: {
            /** Client Id */
            client_id: number;
            /** Narration */
            narration?: string | null;
            /** Lines */
            lines: components["schemas"]["TallyVoucherLine"][];
        };
        /** UpdateMemberRoleRequest */
        UpdateMemberRoleRequest: {
            /** Role */
            role: string;
        };
        /** UserDTO */
        UserDTO: {
            /** Id */
            id: number;
            /** Email */
            email: string;
            /** Name */
            name: string;
            /** Is Active */
            is_active: boolean;
            /** Last Login At */
            last_login_at?: string | null;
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
        /**
         * VendorPaymentForTDS
         * @description Single vendor payment subject to Form 26Q TDS computation.
         */
        VendorPaymentForTDS: {
            /** Vendor Name */
            vendor_name: string;
            /** Vendor Pan */
            vendor_pan?: string | null;
            /**
             * Section
             * @enum {string}
             */
            section: "194C_IND" | "194C_CORP" | "194J_TECH" | "194J_PROF" | "194I_PLANT" | "194I_LAND" | "194H";
            /** Gross Amount */
            gross_amount: number | string;
            /**
             * Tds Already Deducted
             * @default 0.00
             */
            tds_already_deducted?: number | string;
        };
        /** VerifyKnowledgeVersionRequest */
        VerifyKnowledgeVersionRequest: {
            /** Effective From */
            effective_from?: string | null;
            /** Effective To */
            effective_to?: string | null;
            /** Publication Date */
            publication_date?: string | null;
            /** Verified By */
            verified_by?: string | null;
            /** Verification Notes */
            verification_notes?: string | null;
        };
        /** VoucherResponse */
        VoucherResponse: {
            /** Id */
            id: number;
            /** Client Id */
            client_id: number;
            /** Document Id */
            document_id: number | null;
            /**
             * Guid
             * Format: uuid
             */
            guid: string;
            /** Voucher Date */
            voucher_date: string;
            /** Voucher Type */
            voucher_type: string;
            /** Reference */
            reference: string;
            /** Narration */
            narration: string;
            /** Lines Json */
            lines_json: {
                [key: string]: unknown;
            }[];
            /** Confidence */
            confidence: number;
            /** Source Tier */
            source_tier: string;
            /** Status */
            status: string;
            /** Audit Flags Json */
            audit_flags_json: {
                [key: string]: unknown;
            }[];
            /** Tally Master Id */
            tally_master_id: string | null;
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
    list_providers_api_v1_auth_providers_get: {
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
                    "application/json": components["schemas"]["ProvidersResponse"];
                };
            };
        };
    };
    session_state_api_v1_auth_session_state_get: {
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
                    "application/json": components["schemas"]["SessionStateResponse"];
                };
            };
        };
    };
    dev_login_api_v1_auth_dev_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DevLoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeResponse"];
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
    begin_login_api_v1_auth_login__provider__get: {
        parameters: {
            query?: {
                login_hint?: string | null;
            };
            header?: never;
            path: {
                provider: string;
            };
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
    complete_login_api_v1_auth_callback__provider__get: {
        parameters: {
            query?: {
                code?: string | null;
                state?: string | null;
                error?: string | null;
            };
            header?: never;
            path: {
                provider: string;
            };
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
    complete_form_post_login_api_v1_auth_callback__provider__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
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
    get_me_api_v1_auth_me_get: {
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
                    "application/json": components["schemas"]["MeResponse"];
                };
            };
        };
    };
    refresh_session_api_v1_auth_refresh_post: {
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
    logout_api_v1_auth_logout_post: {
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
                    "application/json": unknown;
                };
            };
        };
    };
    switch_organization_api_v1_auth_switch_org_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SwitchOrgRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeResponse"];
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
    create_organization_api_v1_auth_organizations_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateOrgRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeResponse"];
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
    list_members_api_v1_auth_members_get: {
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
                    "application/json": components["schemas"]["MemberDTO"][];
                };
            };
        };
    };
    invite_member_api_v1_auth_invitations_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InviteMemberRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InvitationDTO"];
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
    remove_member_api_v1_auth_members__membership_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                membership_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    change_member_role_api_v1_auth_members__membership_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                membership_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateMemberRoleRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberDTO"];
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
    list_clients_api_v1_clients_get: {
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
                    "application/json": components["schemas"]["ClientResponse"][];
                };
            };
        };
    };
    create_client_api_v1_clients_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateClientRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientResponse"];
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
    list_client_summaries_api_v1_clients_summary_get: {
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
                    "application/json": components["schemas"]["ClientSummaryResponse"][];
                };
            };
        };
    };
    update_client_api_v1_clients__client_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                client_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateClientRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientResponse"];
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
    list_mapping_rules_api_v1_clients__client_id__rules_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                client_id: number;
            };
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
                    "application/json": components["schemas"]["MappingRuleResponse"][];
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
    upsert_mapping_rule_api_v1_clients__client_id__rules_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                client_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MappingRuleDTO"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MappingRuleResponse"];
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
    list_tally_ledgers_api_v1_clients__client_id__ledgers_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                client_id: number;
            };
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
                    "application/json": components["schemas"]["TallyLedgerResponse"][];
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
    ingest_bank_csv_api_v1_ingestion_bank_csv_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IngestBankCSVRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IngestBankCSVResponse"];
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
    ingest_invoice_text_api_v1_ingestion_invoice_text_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IngestInvoiceTextRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IngestInvoiceTextResponse"];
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
    ingest_gstr2b_json_api_v1_ingestion_gstr2b_json_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IngestGSTR2BRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IngestGSTR2BResponse"];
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
    list_documents_api_v1_ingestion_documents_get: {
        parameters: {
            query: {
                client_id: number;
                doc_type?: string | null;
            };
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
                    "application/json": components["schemas"]["DocumentSummaryResponse"][];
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
    extract_pdf_text_api_v1_ingestion_extract_pdf_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_extract_pdf_text_api_v1_ingestion_extract_pdf_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExtractPdfResponse"];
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
    list_knowledge_sources_api_v1_knowledge_sources_get: {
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
                    "application/json": components["schemas"]["KnowledgeSourceResponse"][];
                };
            };
        };
    };
    create_knowledge_source_api_v1_knowledge_sources_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateKnowledgeSourceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgeSourceResponse"];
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
    list_knowledge_versions_api_v1_knowledge_versions_get: {
        parameters: {
            query?: {
                source_id?: number | null;
            };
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
                    "application/json": components["schemas"]["KnowledgeVersionResponse"][];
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
    create_knowledge_version_api_v1_knowledge_versions_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateKnowledgeVersionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgeVersionResponse"];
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
    verify_knowledge_version_api_v1_knowledge_versions__version_id__verify_post: {
        parameters: {
            query?: never;
            header?: {
                "x-reviewer-id"?: string | null;
            };
            path: {
                version_id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["VerifyKnowledgeVersionRequest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgeVersionResponse"];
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
    transition_knowledge_version_status_api_v1_knowledge_versions__version_id__status_post: {
        parameters: {
            query: {
                status: "rejected" | "superseded";
            };
            header?: never;
            path: {
                version_id: number;
            };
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
                    "application/json": components["schemas"]["KnowledgeVersionResponse"];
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
    upload_knowledge_document_api_v1_knowledge_versions__version_id__upload_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_upload_knowledge_document_api_v1_knowledge_versions__version_id__upload_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgeUploadResponse"];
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
    extract_uploaded_knowledge_document_api_v1_knowledge_versions__version_id__extract_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version_id: number;
            };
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
                    "application/json": components["schemas"]["KnowledgeExtractionResponse"];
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
    ingest_verified_knowledge_document_api_v1_knowledge_versions__version_id__ingest_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version_id: number;
            };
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
                        [key: string]: number | string;
                    };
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
    create_draft_voucher_api_v1_accounting_vouchers_draft_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDraftVoucherRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VoucherResponse"];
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
    draft_purchase_from_invoice_api_v1_accounting_vouchers_purchase_from_invoice_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PurchaseFromInvoiceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VoucherResponse"];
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
    draft_voucher_from_bank_row_api_v1_accounting_vouchers_draft_from_bank_row_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DraftFromBankRowRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VoucherResponse"];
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
    list_vouchers_api_v1_accounting_vouchers_get: {
        parameters: {
            query: {
                client_id: number;
                status?: string | null;
            };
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
                    "application/json": components["schemas"]["VoucherResponse"][];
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
    approve_vouchers_api_v1_accounting_vouchers_approve_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApproveVouchersRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApprovalResult"];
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
    update_draft_voucher_api_v1_accounting_vouchers__voucher_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                voucher_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateDraftVoucherRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VoucherResponse"];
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
    reject_vouchers_api_v1_accounting_vouchers_reject_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RejectVouchersRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RejectResult"];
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
    run_gstr2b_reconcile_api_v1_reconcile_gstr2b_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GSTR2BReconcileRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GSTReconciliationReport"];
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
    run_bank_reconcile_api_v1_reconcile_brs_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BankReconRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BankReconciliationReport"];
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
    download_gstr2b_workbook_api_v1_reconcile_gstr2b_workbook_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GSTR2BReconcileRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    download_brs_workbook_api_v1_reconcile_brs_workbook_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BankReconRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    preview_tds_26q_api_v1_reconcile_tds_26q_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TDS26QRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TDS26QSummary"];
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
    preview_gstr3b_api_v1_reconcile_gstr_3b_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GSTR3BRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GSTR3BSummary"];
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
    preview_tds_24q_api_v1_reconcile_tds_24q_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TDS24QRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TDS24QPreview"];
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
    preview_challan_281_api_v1_reconcile_challan_281_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Challan281Input"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Challan281Summary"];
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
    evaluate_tax_audit_api_v1_reconcile_tax_audit_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxAuditRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Form3CDClauseSummary"];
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
    parse_ais_json_endpoint_api_v1_reconcile_parse_ais_json_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AISJsonRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AISData-Output"];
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
    reconcile_ais_form16_api_v1_reconcile_ais_form16_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AISForm16ReconcileRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReconciliationReport"];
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
    generate_itr_draft_api_v1_reconcile_itr_draft_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ITRDraftRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ITRDraftDocument"];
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
    download_form16_part_b_pdf_api_v1_reconcile_form16_pdf_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Form16PDFRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    run_client_gstr2b_reconcile_api_v1_reconcile_gstr2b_from_client_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClientGSTR2BRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GSTReconciliationReport"];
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
    download_client_gstr2b_workbook_api_v1_reconcile_gstr2b_from_client_workbook_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClientGSTR2BRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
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
    evaluate_client_tax_audit_api_v1_reconcile_tax_audit_from_client_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClientTaxAuditRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Form3CDClauseSummary"];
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
    sync_tally_ledgers_api_v1_connectors_tally_ledgers_sync_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SyncTallyLedgersRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: number;
                    };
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
    pull_pending_vouchers_api_v1_connectors_tally_pending_get: {
        parameters: {
            query: {
                client_id: number;
                limit?: number;
            };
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
                    "application/json": components["schemas"]["PendingTallyBatchResponse"];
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
    acknowledge_tally_push_api_v1_connectors_tally_ack_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TallyAckRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TallyAckSummary"];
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

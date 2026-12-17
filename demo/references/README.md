# Official Statutory Sources & Open Datasets

Real downloaded reference documents and open-source Indian datasets for Ordline testing, schema verification, and RAG knowledge-pack authoring.

## Downloaded in This Directory

| Path | Source | What It Contains |
| --- | --- | --- |
| `gstn-matching-tool-manual.pdf` | `tutorial.gst.gov.in/downloads/matchingtool.pdf` | Official GSTN Matching Offline Tool manual (Purchase Register vs GSTR-2B workflow, match buckets, and Excel templates). |
| `gstn-gstr2b-manual.html` | `tutorial.gst.gov.in/userguide/returns/Manual_gstr2b.htm` | Official GSTN Form GSTR-2B user guide (JSON/Excel export structure & fields). |
| `../gst-invoices/indian-gst-invoices-synthetic.json` | HuggingFace `Divya52/indian-gst-invoices` (`synthetic` split) | Sample Indian GST invoice records (GSTIN, HSN/SAC, CGST/SGST/IGST). |
| `../bank-statement/indian-bank-statement-00001.pdf` & `.json` | HuggingFace `AgamiAI/Indian-Bank-Statements` (`Digital_Type1`) | Real-format Indian bank statement PDF + ground-truth JSON labels for OCR/parser testing. |

## Official Portal Packages (Interactive Browser Download)

The following official utilities & JSON schemas are hosted behind session-routed CMS downloads on the Government portals:
1. **GST Offline Tools (`gst.gov.in` -> Downloads -> Offline Tools):** Returns Offline Tool (GSTR-1 Excel + JSON), GSTR-3B Offline Utility, Matching Offline Tool.
2. **ITR 1–7 JSON Schemas (`incometax.gov.in` -> Downloads -> Income Tax Returns):** Official JSON Schema `.zip` and validation rules PDFs.
3. **Form 3CA-3CD / 3CB-3CD Schema (`incometax.gov.in` -> Downloads -> Income Tax Forms):** Official Tax Audit JSON schema & offline utility.
4. **Tally Sample Excel Workbooks (`help.tallysolutions.com`):** Vendor-published sample Excel import files.

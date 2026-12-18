# April 2026 purchase register review

Demo Deccan Supplies is a fictional company with one registration (`27ZZZCD0000Z1ZN`). Its CA firm has the April purchase register and a GSTR-2B statement. The preparer compares the two, investigates the differences with the client, and gives a reviewer the exception workpaper.

All names, identifiers, and transactions in this folder are fabricated for public use. The GSTINs pass Ordline's format and checksum checks. Reference links below document the workflow and file shape. The cases and expected decisions are authored for this demo and await review by a practising CA.

## Documents

| File | Purpose |
| --- | --- |
| [purchase-register.xlsx](purchase-register.xlsx) | Formatted Excel copy of the fictional books register, with original and corrected tabs. Open in Excel to inspect the dates, vouchers, and amounts. |
| [purchase-register.csv](purchase-register.csv) | Books extract normalized to Ordline's CSV columns. Includes invoice dates and voucher references for the reviewer. |
| [gstr-2b.json](gstr-2b.json) | Fabricated GSTR-2B B2B extract in the shape currently supported by Ordline. Includes one multi-line invoice. |
| [MP-452.pdf](MP-452.pdf) | Sample supplier invoice supporting a correction to books voucher `PUR-005`. |
| [purchase-register-revised.csv](purchase-register-revised.csv) | Revised books extract with the `MP-452` correction. |
| [expected-workpaper.csv](expected-workpaper.csv) | Per-invoice expected results and example reviewer follow-ups. Tax amounts are in INR. Zero represents the missing side when a record is absent. |
| [ordline-reconciliation.xlsx](ordline-reconciliation.xlsx) | Ordline's actual Excel export from the original fictional inputs. Includes the summary and invoice findings. |

For uploads in the current GST workbench, use the purchase register CSV and the GSTR-2B JSON. The Excel register is a viewable copy of the fixture. See GSTN's template in the Matching Offline Tool for the official workbook layout.

## Run the demo

1. Start the local workbench as described in the [project README](../../README.md). Create and select a client named **Demo Deccan Supplies** with GSTIN `27ZZZCD0000Z1ZN`. If prompted for a Tally company name, use the same name. Choose **April 2026**.
2. Open **GST**. Upload `purchase-register.csv` and `gstr-2b.json`, then choose **Reconcile Uploaded Files**. Review the findings and download the uploaded-files Excel workbook.
3. Open `MP-452.pdf` and compare the invoice with `PUR-005` on the original purchase register. The books tax is INR 180 lower than the supplier invoice and statement. Review the two unmatched invoices against the workpaper. Both still need follow-up.
4. Replace the purchase register with `purchase-register-revised.csv` and rerun the comparison. Download the second workbook under a distinct local filename. Use the workpaper to compare the two runs.

| Expected result | Initial | Revised |
| --- | ---: | ---: |
| Matched | 4 | 5 |
| Amount mismatch | 1 | 0 |
| Missing from GSTR-2B | 1 | 1 |
| Missing from books | 1 | 1 |
| Books tax total | 12,960.00 | 13,140.00 |
| Statement tax total | 13,320.00 | 13,320.00 |

The workbench currently shows the comparison and exports the workbook. Use the workpaper to record dispositions during the walkthrough. The product milestone this demo is designed to drive is saving each review, linking findings to the source rows, recording reviewer decisions, and reopening the exact prior result after a corrected import.

## Validate with a practitioner

Ask a CA firm preparer to walk through one client-month with their reviewer. Collect the column headers and arrangement of an untouched books export, a sanitized GSTR-2B extract, one supporting invoice, and their completed exception workpaper. Ask how they handle differences in dates or document numbers, which cases they carry forward, and who signs off. Keep the firm's original files private. If the firm permits publication, reproduce representative cases with newly fabricated values in this folder.

This case covers ordinary B2B invoice matching. Verify the actual books export format before designing that importer. Amendments, credit notes, IMS, eligibility decisions, and filing are outside this case.

## Format and workflow references

- [GST Portal GSTR-2B guide](https://tutorial.gst.gov.in/userguide/returns/Manual_gstr2b.htm) documents JSON and Excel downloads. The taxpayer's actual export is behind their portal login.
- [GSTN Matching Offline Tool manual](https://tutorial.gst.gov.in/downloads/matchingtool.pdf) documents the separate purchase register import, match categories, and export.
- [Tally sample workbooks](https://help.tallysolutions.com/tally-prime/download-sample-excel-files-with-data-for-import/) are vendor-published examples for importing transactions into Tally. The [Tally purchase register export guide](https://help.tallysolutions.com/tally-prime/extract-share-data/extracting-data-through-pivot-table-tally/) describes exporting a company's existing register.
- [TallyPrime reconciliation workflow](https://help.tallysolutions.com/gstr-2b-reconciliation/) shows how a practitioner investigates books-only, portal-only, and mismatched documents.
- [Sandbox GSTR-2B document API example](https://developer.sandbox.co.in/api-reference/gst/compliance/endpoints/taxpayer/gstr-2b/document) is a public schema reference for the B2B structure. Ordline's fixture exercises the fields its importer reads.

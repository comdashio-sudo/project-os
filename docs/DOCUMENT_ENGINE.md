# Document engine (DASHIO) — contract for the Autopilot

One engine reads every construction document, whether a person uploads it on `/zero-data-entry/try` or the Autopilot receives it by mail.

## Call

`POST /api/engine/documents/read`

- Header: `Authorization: Bearer <DOCUMENT_ENGINE_SECRET>` (the same secret is set in Vercel and in the Apps Script project's properties; never in code).
- Body (JSON): `{ "fileName": "…", "fileBase64": "…", "history": [ { "kind": "invoice", "ref": "register row 12", "fields": { "invoiceNo": "…", "seller": "…" } } ] }`
  - Word (`.docx`) or text PDF, at most 3 MB. A scanned PDF is answered `read: false`.
  - `history` is optional (at most 500 rows): what the register already holds for the same project, same `fields` shape as the answer.
- The file is read in memory. Nothing is stored and the file's name and content are never logged.

## Answer (200)

```json
{ "code": "PROJECT_OS_ENGINE_READ", "engine": "1.0.0", "kind": "invoice", "read": true,
  "fields": { "invoiceNo": "INV-2026-0417", "total": 11500 },
  "document": { "fields": [ { "key": "total", "value": "11,500.00", "number": 11500, "confidence": "high", "review": [], "required": true } ],
                "checks": [ { "code": "INVOICE_TOTAL", "ok": true, "detail": "…" } ], "needsReview": 0 },
  "preview": null,
  "history": [ { "code": "DUPLICATE_INVOICE", "detail": "INV-2026-0417", "earlier": "register row 12", "fields": ["invoiceNo", "seller"] } ] }
```

`needsReview` counts the fields and lines to review. A payment claim also carries `document.lines`: `{ lineNo, code, description, unit, location, boqQty, previousQty, qty, toDateQty, rate, amount, review }` (review: LINE_AMOUNT, LINE_TO_DATE, NO_QUANTITY, NO_RATE), and the check ARITHMETIC_VARIANCE (the lines against the claim's this-period figure, Money's own code). The review against the bill of quantities is TASLEEM Money's; the trial page exports the claim in Money's import template. For a daily site report `document` is null and `preview` holds the report (header, manpower, equipment, work, checks); `fields` holds `date`.

Refusals: 403 `PROJECT_OS_ENGINE_UNAUTHORIZED`, 400 `PROJECT_OS_ENGINE_BAD_REQUEST` / `PROJECT_OS_ZDE_FILE_EMPTY`, 413 `PROJECT_OS_ZDE_FILE_TOO_LARGE`, 500 `PROJECT_OS_ENGINE_FAILED`.

## Kinds and field keys (sheet columns)

| kind | fields |
|---|---|
| `invoice` | invoiceNo, date, seller, vatNumber, subtotal, vat, total |
| `paymentClaim` | claimNo, period, contractValue, toDate, previous, thisPeriod, retentionPct, retention, net |
| `inspectionRequest` | requestNo, date, project, contractor, location, activity, inspectionDate, result |
| `dailyReport` | date (the report itself in `preview`) |
| `unknown` | none (file it for a person) |

## Confidence

- `high`: the label as written and a value of the right type that passes its check.
- `medium`: label read loosely (letters out of order, as in Arabic PDFs) or a check touching it differs.
- `low`: missing, or a value of the wrong type.

Review reasons: MISSING, LABEL_LOOSE, NOT_A_NUMBER, NOT_A_DATE, BAD_VAT_NUMBER, CHECK_FAILED.

Checks: INVOICE_TOTAL, VAT_15, CLAIM_THIS_PERIOD, CLAIM_RETENTION, CLAIM_NET, CLAIM_OVER_CONTRACT.

Against earlier documents (`history`): DUPLICATE_INVOICE, DUPLICATE_REQUEST_NO, DUPLICATE_REPORT_DATE, CLAIM_PREVIOUS_DIFFERS, CLAIM_NUMBER_GAP, CLAIM_CONTRACT_VALUE_CHANGED.

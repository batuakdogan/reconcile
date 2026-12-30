# Reconcile

Reconcile compares supplier invoices with purchase orders and goods receipts to flag potential overcharges and missing documentation before payment.

![Reconcile Dashboard](screenshots/1440.png)

## Overview

Three-way matching compares what a buyer ordered, what arrived, and what the supplier billed. If 90 of 100 units arrive and the supplier bills for 90 at the agreed price, the invoice is fully supported. The outstanding delivery still needs follow-up.

## Features

- Search by product or SKU, filter by discrepancy type, and sort by potential overcharge.
- Inspect source documents for each line.
- Edit quantities and prices or add and remove rows, then recalculate totals.
- Download CSV templates, preview validated imports, and export a reconciliation report.
- Select disputed lines and edit, copy, or download a supplier email draft.

## How It Works

Reconcile matches SKUs after trimming whitespace and normalizing case. It preserves punctuation, sums receipts per SKU, and authorizes the smaller of the ordered and received quantities.

Invoice lines consume authorized units in source order, so each unit supports only one charge. Sorting the table leaves allocation unchanged.

A buyer orders 100 units at $12, receives 90, and gets billed for 100 at $13.

| Calculation | Basis | Amount |
| --- | --- | ---: |
| Invoice total | 100 × $13 | $1,300 |
| Supported amount | 90 × $12 | $1,080 |
| Unsupported quantity | 10 × $13 | $130 |
| Price difference on supported units | 90 × ($13 − $12) | $90 |
| **Potential overcharge** | **$130 + $90** | **$220** |

Applying the price difference only to supported units prevents double counting. A lower price on another line cannot offset the discrepancy.

If the order line or receipt is missing, the entire charge is **unverified**. A receipt recording zero units is evidence that no units arrived.

Reconcile flags repeated lines with identical invoice IDs, line IDs, SKUs, quantities, and prices. Distinct line IDs allow split billing. Duplicate flags add no extra charge.

## Sample Scenarios

All four datasets are synthetic.

| Scenario | Invoice total | Supported | Potential overcharge | Unverified |
| --- | ---: | ---: | ---: | ---: |
| Mixed discrepancies | $156,525 | $132,785 | $6,840 | $16,900 |
| Partial shipment | $21,780 | $21,660 | $120 | $0 |
| Duplicate billing | $39,950 | $26,075 | $13,875 | $0 |
| Clean invoice | $152,865 | $152,865 | $0 | $0 |

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Next.js App Router, React, TypeScript | Workspace and typed reconciliation engine |
| Tailwind CSS, Lucide | Layout and icons |
| PapaParse, Zod | CSV processing and input validation |
| Vitest, Playwright | Unit and browser tests |

## Getting Started

Use Node.js 22 LTS and npm. Tested with Node.js 22.21.1 and npm 10.9.4.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No credentials or database are required.

## Testing

Vitest covers allocation, monetary precision, missing evidence, duplicate detection, CSV handling, and dispute totals. Stop the development server before building.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

In a second terminal, run the Chromium smoke test against the production server. It checks responsive layouts, scenarios, filters, evidence, edits, CSV workflows, and dispute drafts. It also refreshes screenshots.

```sh
npx playwright install chromium --only-shell
npm run smoke
```

## Design Decisions

- Integer cents keep decimal currency calculations exact.
- Deterministic rules make each result reproducible without LLM inference.
- The reconciliation engine runs independently of React, so tests can exercise it directly.
- Files stay in browser memory. Refreshing the page clears edits and imports.
- Separate unverified totals keep missing documentation from inflating potential overcharges.

## Limitations

Each session covers one purchase order, one invoice, and their receipts. The engine supports whole units, USD, and one order line per normalized SKU. Source order can affect exposure when rates differ across split lines. Reused or changed line IDs can cause false positives or missed duplicates, so reviewers must confirm suspected repeats.

## Author

Built by [Batu Akdoğan](https://github.com/batuakdogan).

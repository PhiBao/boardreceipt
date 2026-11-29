export {};

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const directory = path.join(process.cwd(), "fixtures", "demo");
await mkdir(directory, { recursive: true });

const association = {
  id: "cedar-trace-hoa",
  name: "Cedar Trace HOA",
  jurisdiction: "FL",
  parcelCount: 120,
  annualBudgetCents: 24_000_000,
  status: "active",
  fictional: true,
};
await writeFile(path.join(directory, "association.json"), `${JSON.stringify(association, null, 2)}\n`);
await writeFile(path.join(directory, "budget.csv"), [
  "category,annual_budget_cents",
  "Landscaping,240000",
  "Emergency tree removal,0",
  "Total,24000000",
  "",
].join("\n"));

const documents = {
  "invoice-a.pdf": {
    title: "Invoice INV-1042",
    body: "Vendor: Cedar Trace Landscape Co. (fictional)<br>Invoice No: INV-1042<br>Issued: November 1, 2026<br>Due: December 1, 2026<br><br>Monthly landscaping $200.00<br><br>Total: $200.00",
  },
  "invoice-b.pdf": {
    title: "Invoice INV-1043",
    body: "Vendor: Cedar Trace Landscape Co. (fictional)<br>Invoice No: INV-1043<br>Issued: November 2, 2026<br>Due: December 1, 2026<br><br>Monthly landscaping $200.00<br>Emergency tree removal $800.00<br><br>Total: $1,000.00",
  },
  "invoice-c.pdf": {
    title: "Invoice INV-1042 (duplicate copy)",
    body: "Vendor: Cedar Trace Landscape Co. (fictional)<br>Invoice No: INV-1042<br>Issued: November 1, 2026<br>Due: December 1, 2026<br><br>Monthly landscaping $200.00<br><br>Total: $200.00",
  },
  "contract.pdf": {
    title: "Landscaping Agreement 2026",
    body: "Cedar Trace HOA and Cedar Trace Landscape Co. (both fictional)<br>Effective: January 1, 2026<br><br>Monthly landscaping is included in the signed scope.<br>Emergency tree removal requires prior board approval.<br>Competitive bids are exempt for this agreement under the documented emergency-service exception.<br>Annual value: $2,400.00.",
  },
  "bids.pdf": {
    title: "Accepted Bid Record",
    body: "Project: 2026 Landscaping<br>Vendor: Cedar Trace Landscape Co. (fictional)<br>Accepted bid: $2,400.00<br>Status: accepted<br>Received: January 1, 2026<br>Source: board packet, January 2026.",
  },
  "minutes.pdf": {
    title: "Board Minutes — November 2026",
    body: "Cedar Trace HOA (fictional)<br>Meeting date: November 1, 2026<br><br>The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00.<br>No motion approving emergency tree removal was recorded.",
  },
};

const browser = await chromium.launch({ headless: true });
try {
  for (const [fileName, document] of Object.entries(documents)) {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: Letter; margin: 0.75in; }
      body { font-family: Arial, sans-serif; color: #17212b; font-size: 14px; line-height: 1.6; }
      header { border-bottom: 3px solid #a6323c; padding-bottom: 12px; margin-bottom: 24px; }
      h1 { font-size: 24px; margin: 0 0 8px; }
      small { font-size: 10px; letter-spacing: 0.12em; }
      .label { margin-top: 24px; font-size: 10px; color: #46525c; }
    </style></head><body><header><small>FICTIONAL DEMO FIXTURE · CEDAR TRACE HOA</small><h1>${document.title}</h1></header><p>${document.body}</p><p class="label">BoardReceipt demo record. No real person, vendor, account, or payment is represented.</p></body></html>`);
    await page.pdf({ path: path.join(directory, fileName), format: "Letter", printBackground: true });
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ generated: Object.keys(documents).length + 2, directory }));

import { z } from "zod";
export const headers = {
  po: ["po_id", "sku", "product", "quantity", "unit_price"],
  receipt: ["receipt_id", "sku", "quantity"],
  invoice: [
    "invoice_id",
    "line_id",
    "sku",
    "product",
    "quantity",
    "unit_price",
  ],
};
export type Kind = keyof typeof headers;
export const kinds = Object.keys(headers) as Kind[];
export const names = {
  po: "Purchase order",
  receipt: "Goods receipts",
  invoice: "Supplier invoice",
};
export type Row = Record<string, string>;
export type Docs = Record<Kind, Row[]>;
export const normalize = (s: string) => s.trim().toUpperCase();
function check(n: number) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw Error("Value exceeds safe integer limit");
  return n;
}
export function cents(s: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw Error("Enter USD like 12.50");
  const [whole, fraction = ""] = s.split(".");
  return check(Number(whole + fraction.padEnd(2, "0")));
}
export const decimal = (n: number) =>
  Math.floor(n / 100) + "." + String(n % 100).padStart(2, "0");
export const usd = (n: number) =>
  "$" + decimal(n).replace(/\B(?=(\d{3})+\.)/g, ",");
const field = z.string().trim().min(1).max(200);
export function validate(k: Kind, rows: Row[]) {
  if (rows.length > 1000) throw Error("Maximum 1,000 rows per document");
  const seen = new Set<string>();
  return rows.map((r, i) => {
    try {
      for (const key of headers[k])
        if (!field.safeParse(r[key]).success)
          throw Error(key + " requires 1–200 characters");
      if (!/^\d+$/.test(r.quantity))
        throw Error("quantity must be a non-negative whole number");
      const q = check(Number(r.quantity)),
        p = k === "receipt" ? 0 : cents(r.unit_price),
        sku = normalize(r.sku);
      const ref = headers[k][0];
      if (k !== "receipt" && r[ref] !== rows[0][ref])
        throw Error("Inconsistent " + ref);
      if (k === "po" && seen.has(sku)) throw Error("Duplicate PO SKU " + sku);
      seen.add(sku);
      check(q * p);
      return { r, q, p, sku, index: i };
    } catch (e) {
      throw Error(
        names[k] + " · line " + (i + 2) + " · " + (e as Error).message,
      );
    }
  });
}
export const actions = {
  "Potential duplicate": "Check whether the repeated line should be reversed.",
  "Unknown SKU": "Request a valid purchase order for this SKU.",
  "Missing receipt": "Confirm delivery with the warehouse before approval.",
  "Quantity overcharge": "Verify billed units and request a correction.",
  "Price variance": "Confirm the agreed rate with purchasing.",
  "Partial shipment": "Check the delivery schedule for outstanding units.",
  "Over-delivery": "Confirm acceptance of excess goods.",
  Underbilling: "Check for a pending invoice or negotiated discount.",
};
export type Flag = keyof typeof actions;
export function reconcile(d: Docs) {
  const orders = new Map(validate("po", d.po).map((l) => [l.sku, l]));
  const receipts = validate("receipt", d.receipt);
  const grouped = new Map<string, typeof receipts>();
  for (const l of receipts) {
    if (!grouped.has(l.sku)) grouped.set(l.sku, []);
    grouped.get(l.sku)!.push(l);
  }
  const totals = new Map(
    [...grouped].map(([s, ls]) => [s, ls.reduce((a, l) => check(a + l.q), 0)]),
  );
  const invoices = validate("invoice", d.invoice);
  const billed = new Map<string, number>();
  for (const l of invoices)
    billed.set(l.sku, check((billed.get(l.sku) ?? 0) + l.q));
  const used = new Map<string, number>(),
    seen = new Set<string>();
  const rows = invoices.map((line) => {
    const { r, q, p, sku } = line,
      po = orders.get(sku),
      received = totals.get(sku),
      prior = used.get(sku) ?? 0;
    const flags: Flag[] = [],
      notes: string[] = [];
    function flag(f: Flag, n: string) {
      flags.push(f);
      notes.push(n);
    }
    const id = JSON.stringify([r.invoice_id, r.line_id.trim(), sku, q, p]);
    if (seen.has(id))
      flag(
        "Potential duplicate",
        "Line ID, SKU, quantity and price repeat on this invoice. This may be a duplicate.",
      );
    seen.add(id);
    const amount = q * p;
    let units = 0,
      quantity = 0,
      price = 0,
      unverified = 0;
    if (!po || received === undefined) {
      unverified = amount;
      if (!po)
        flag(
          "Unknown SKU",
          "No matching purchase order line. The charge is unverified.",
        );
      if (received === undefined)
        flag(
          "Missing receipt",
          "No receipt on file. Delivery cannot be verified.",
        );
    } else {
      const authorized = Math.min(po.q, received);
      units = Math.min(q, authorized - prior);
      used.set(sku, prior + units);
      quantity = (q - units) * p;
      price = units * Math.max(0, p - po.p);
      if (q > units)
        flag(
          "Quantity overcharge",
          q - units + " billed units exceed the remaining authorized quantity.",
        );
      if (p > po.p)
        flag(
          "Price variance",
          "The billed rate exceeds the PO by " + usd(p - po.p) + " per unit.",
        );
      if (received < po.q)
        flag(
          "Partial shipment",
          po.q - received + " ordered units remain outstanding.",
        );
      if (received > po.q)
        flag(
          "Over-delivery",
          received - po.q + " units received above the order.",
        );
      if (p < po.p || billed.get(sku)! < authorized)
        flag(
          "Underbilling",
          [
            p < po.p ? "Unit price is below the PO rate." : "",
            billed.get(sku)! < authorized
              ? "Fewer units billed than authorized across this SKU."
              : "",
          ]
            .join(" ")
            .trim(),
        );
    }
    const exposure = quantity + price,
      supported = amount - exposure - unverified;
    return {
      ...line,
      po,
      received,
      receipts: grouped.get(sku) ?? [],
      prior,
      units,
      quantity,
      price,
      amount,
      exposure,
      unverified,
      supported,
      flags,
      explanation:
        notes.join(" ") ||
        "Billed units and rate agree with the order and delivery.",
    };
  });
  const sum = (
    key:
      "amount" | "exposure" | "supported" | "unverified" | "quantity" | "price",
  ) => rows.reduce((a, r) => check(a + r[key]), 0);
  return {
    rows,
    total: sum("amount"),
    supported: sum("supported"),
    exposure: sum("exposure"),
    unverified: sum("unverified"),
    quantity: sum("quantity"),
    price: sum("price"),
    review: rows.filter((l) => l.flags.length),
  };
}
export type Result = ReturnType<typeof reconcile>;
export type Item = Result["rows"][number];

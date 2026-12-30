import type { Docs } from "./engine";
export const scenarios = [
  "Mixed discrepancies",
  "Partial shipment",
  "Duplicate billing",
  "Clean invoice",
];
export const supplier = "Evergreen Foods Co.";
type Entry = [
  string,
  string,
  number,
  number[] | null,
  string,
  number,
  string?,
  string?,
];
const mixed: Entry[] = [
  ["OAT-012", "Organic Oat Milk · 12 pack", 1200, [1080], "24.00", 1200],
  ["ALM-006", "Almond Butter · 6 pack", 480, [480], "38.50", 480, "42.00"],
  ["GRN-012", "Honey Granola · 12 pack", 650, [650], "32.00", 650],
  ["COC-024", "Coconut Water · 24 pack", 800, [740], "18.00", 800, "19.50"],
  ["BAR-048", "Protein Bars · 48 count", 320, null, "46.25", 320],
  ["MCH-006", "Matcha Powder · 6 pack", 240, [240], "54.00", 240],
  ["CHP-012", "Sea Salt Chips · 12 pack", 500, [420], "16.50", 420],
  ["CFE-012", "Cold Brew Coffee · 12 pack", 600, [600], "28.00", 600],
  ["TEA-024", "Peach Iced Tea · 24 pack", -1, [100], "21.00", 100],
  ["CAS-008", "Roasted Cashews · 8 pack", 360, [360], "29.75", 360],
  ["HNY-006", "Wildflower Honey · 6 pack", 90, [90], "36.00", 90],
  ["RCE-012", "Brown Rice Cakes · 12 pack", 250, [250], "14.50", 250],
];
export function sample(i: number) {
  const entries: Entry[] =
    i === 0
      ? mixed
      : i === 1
        ? [
            ["OAT-012", "Organic Oat Milk", 100, [60, 30], "12.00", 100],
            ["ALM-006", "Almond Butter", 500, [200, 180], "38.50", 380],
            ["CAS-008", "Roasted Cashews", 200, [80, 120], "29.75", 200],
          ]
        : i === 2
          ? [
              [
                "BAR-048",
                "Protein Bars",
                300,
                [300],
                "46.25",
                300,
                undefined,
                "A",
              ],
              [
                "BAR-048",
                "Protein Bars",
                300,
                [300],
                "46.25",
                300,
                undefined,
                "A",
              ],
              ["BAR-024", "Protein Bars", 400, [400], "24.00", 200],
              ["BAR-024", "Protein Bars", 400, [400], "24.00", 200],
              [
                "BAR-012",
                "Protein Bars",
                200,
                [200],
                "13.00",
                100,
                undefined,
                "B",
              ],
              [
                "BAR-012",
                "Protein Bars",
                200,
                [200],
                "13.00",
                100,
                undefined,
                "B",
              ],
            ]
          : mixed
              .filter((e) => e[2] > 0)
              .map(([s, n, q, , p]) => [s, n, q, [q], p, q]);
  const docs: Docs = { po: [], invoice: [], receipt: [] };
  entries.forEach(
    ([
      sku,
      product,
      q,
      rs,
      p,
      b,
      rate = p,
      line_id = String(docs.invoice.length + 1),
    ]) => {
      if (q >= 0 && !docs.po.some((l) => l.sku === sku)) {
        docs.po.push({
          po_id: "PO-" + (4821 + i),
          sku,
          product,
          quantity: String(q),
          unit_price: p,
        });
      }
      if (!docs.invoice.some((l) => l.sku === sku))
        rs?.forEach((v, j) =>
          docs.receipt.push({
            receipt_id: "GR-" + (9320 + i * 10 + j),
            sku,
            quantity: String(v),
          }),
        );
      docs.invoice.push({
        invoice_id: "INV-" + (20847 + i),
        line_id,
        sku,
        product,
        quantity: String(b),
        unit_price: rate,
      });
    },
  );
  return docs;
}

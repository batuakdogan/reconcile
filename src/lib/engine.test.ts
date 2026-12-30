import { test, expect } from "vitest";
import { reconcile, cents, usd, type Docs } from "./engine";
import { sample } from "./samples";
import { parse, report, draft } from "./files";
import Papa from "papaparse";
function fixture(received = 100, price = "12.00", qty = 100): Docs {
  return {
    po: [
      {
        po_id: "P",
        sku: "abc-1",
        product: "Coffee",
        quantity: "100",
        unit_price: "12",
      },
    ],
    receipt: [{ receipt_id: "R", sku: "abc-1", quantity: String(received) }],
    invoice: [
      {
        invoice_id: "I",
        line_id: "1",
        sku: "abc-1",
        product: "Coffee",
        quantity: String(qty),
        unit_price: price,
      },
    ],
  };
}
test("match", () =>
  expect(reconcile(fixture())).toMatchObject({
    total: 120000,
    supported: 120000,
    review: [],
  }));
test("quantity", () => expect(reconcile(fixture(75)).exposure).toBe(30000));
test("price", () => expect(reconcile(fixture(100, "12.30")).price).toBe(3000));
test("combined without overlap", () =>
  expect(reconcile(fixture(80, "14"))).toMatchObject({
    quantity: 28000,
    price: 16000,
    exposure: 44000,
  }));
test("$220", () =>
  expect(reconcile(fixture(90, "13"))).toMatchObject({
    quantity: 13000,
    price: 9000,
    total: 130000,
    supported: 108000,
    exposure: 22000,
  }));
test("missing", () =>
  expect(reconcile({ ...fixture(), receipt: [] })).toMatchObject({
    unverified: 120000,
    exposure: 0,
    review: [{ flags: ["Missing receipt"] }],
  }));
test("explicit zero", () =>
  expect(reconcile(fixture(0))).toMatchObject({
    exposure: 120000,
    unverified: 0,
  }));
test("unknown", () =>
  expect(reconcile({ ...fixture(), po: [] })).toMatchObject({
    unverified: 120000,
    review: [{ flags: ["Unknown SKU"] }],
  }));
test("aggregate", () => expect(reconcile(sample(1)).rows[0].received).toBe(90));
test("stable allocation", () => {
  const d = fixture(100, "12", 70);
  d.invoice.push({ ...d.invoice[0], unit_price: "13" });
  expect(reconcile(d).rows[1]).toMatchObject({
    units: 30,
    quantity: 52000,
    price: 3000,
  });
});
test("duplicate only consumes once per occurrence", () =>
  expect(reconcile(sample(2)).rows[1]).toMatchObject({
    flags: ["Potential duplicate", "Quantity overcharge"],
    exposure: 1387500,
  }));
test("split", () =>
  expect(
    reconcile(sample(2))
      .rows.slice(2, 4)
      .map((r) => r.flags),
  ).toEqual([[], []]));
test("duplicate within capacity", () =>
  expect(reconcile(sample(2)).rows[5]).toMatchObject({
    flags: ["Potential duplicate"],
    exposure: 0,
  }));
test("discount", () =>
  expect(reconcile(fixture(100, "11"))).toMatchObject({
    supported: 110000,
    exposure: 0,
    review: [{ flags: ["Underbilling"] }],
  }));
test("partial", () =>
  expect(reconcile(fixture(50, "12", 50))).toMatchObject({
    exposure: 0,
    review: [{ flags: ["Partial shipment"] }],
  }));
test("over-delivery", () =>
  expect(reconcile(fixture(120))).toMatchObject({
    exposure: 0,
    review: [{ flags: ["Over-delivery"] }],
  }));
test("normalized SKU retains original", () => {
  const d = fixture();
  d.invoice[0].sku = " ABC-1 ";
  expect(reconcile(d).rows[0]).toMatchObject({
    flags: [],
    r: { sku: " ABC-1 " },
  });
});
test("empty", () =>
  expect(reconcile({ invoice: [], receipt: [], po: [] })).toMatchObject({
    total: 0,
    review: [],
  }));
test("negative", () =>
  expect(() => reconcile(fixture(-1))).toThrow(/quantity/));
test.each(["1e5", "-1", "1.257", "NaN", ""])("bad price %s", (s) =>
  expect(() => cents(s)).toThrow(),
);
test("precision", () => expect(usd(cents("1.15") * 1000)).toBe("$1,150.00"));
const head = "receipt_id,sku,quantity\n";
test("CSV quoted", () =>
  expect(parse("receipt", head + 'R,"A,B",3')[0].sku).toBe("A,B"));
test("headers", () =>
  expect(() => parse("receipt", "a,b\na,b")).toThrow(/headers/));
test("invalid row", () =>
  expect(() => parse("receipt", head + "R,S,3\nR,T,x")).toThrow(/line 3/));
test("mixed references", () =>
  expect(() =>
    parse("po", "po_id,sku,product,quantity,unit_price\nA,X,T,1,1\nB,Y,U,2,2"),
  ).toThrow(/Inconsistent/));
test("escaping", () => {
  const d = fixture();
  d.invoice[0].product = 'Tea, "mint"';
  expect(
    Papa.parse<{ product: string }>(report(reconcile(d).rows), { header: true })
      .data[0].product,
  ).toBe('Tea, "mint"');
});
test("formula protection", () => {
  const d = fixture();
  d.invoice[0].product = " =SUM(A1)";
  expect(report(reconcile(d).rows)).toContain("' =SUM");
});
test("draft separates evidence", () => {
  const { body } = draft(reconcile(sample(0)).review, "Supplier", "I", "P");
  expect(body).toContain("selected lines: $6,840.00");
  expect(body).toContain("Unverified $14,800.00");
});
test.each([0, 1, 2, 3])("invariant %i", (i) => {
  const r = reconcile(sample(i));
  expect(r.total).toBe(r.supported + r.exposure + r.unverified);
});
test("zero price", () => expect(reconcile(fixture(0, "0")).exposure).toBe(0));
test("duplicate PO", () => {
  const d = fixture();
  d.po.push({ ...d.po[0], sku: " ABC-1" });
  expect(() => reconcile(d)).toThrow(/Duplicate PO/);
});
test("overflow", () =>
  expect(() => reconcile(fixture(100, "90071992547409.91"))).toThrow(
    /safe integer/,
  ));

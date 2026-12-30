import Papa from "papaparse";
import {
  headers,
  validate,
  decimal,
  usd,
  type Item,
  type Kind,
  type Row,
} from "./engine";
export function parse(k: Kind, s: string): Row[] {
  if (!s.trim()) throw Error("Empty file");
  const { data, errors } = Papa.parse<string[]>(s, {
    delimiter: ",",
    skipEmptyLines: "greedy",
  });
  if (errors.length)
    throw Error(
      "Line " + ((errors[0].row ?? 0) + 1) + " · " + errors[0].message,
    );
  const h = data.shift()!.map((v) => v.trim());
  if (
    new Set(h).size !== h.length ||
    !headers[k].every((key) => h.includes(key))
  )
    throw Error("Expected unique headers including " + headers[k].join(", "));
  if (!data.length) throw Error("No data rows");
  const rows = data.map((a, i) => {
    if (a.length !== h.length)
      throw Error("Wrong field count on line " + (i + 2));
    return Object.fromEntries(
      headers[k].map((key) => [key, a[h.indexOf(key)]]),
    );
  });
  validate(k, rows);
  return rows;
}
export function csv(rows: Row[]) {
  return Papa.unparse(rows, {
    escapeFormulae: /^[\s\u0000-\u001f]*[=+@\-]|^[\t\r\n]/,
  });
}
export function report(rows: Item[]) {
  return csv(
    rows.map((l) => ({
      ...l.r,
      ordered: l.po?.r.quantity ?? "",
      received: l.received?.toString() ?? "",
      po_unit_price: l.po?.r.unit_price ?? "",
      supported: decimal(l.supported),
      potential_overcharge: decimal(l.exposure),
      unverified: decimal(l.unverified),
      categories: l.flags.join(" | ") || "Matched",
      explanation: l.explanation,
    })),
  );
}
export function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: name.endsWith("csv") ? "text/csv;charset=utf-8" : "text/plain",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function draft(
  rows: Item[],
  supplier: string,
  invoice: string,
  po: string,
) {
  const sections = [
    "Potential overcharges",
    "Missing evidence",
    "Other review items",
  ]
    .map((title, i) => {
      const lines = rows.filter(
        (l) =>
          (!l.po || l.received === undefined ? 1 : l.exposure ? 0 : 2) === i,
      );
      return lines.length
        ? title +
            "\n" +
            lines
              .map(
                (l) =>
                  `• ${l.r.product} (${l.r.sku}, line ${l.r.line_id}) — ordered ${l.po?.q ?? "unknown"} at ${l.po ? usd(l.po.p) : "unknown"}, received ${l.received ?? "unknown"}, billed ${l.q} at ${usd(l.p)}. ${l.explanation} ${i === 1 ? "Unverified " + usd(l.unverified) : i === 0 ? "Potential overcharge " + usd(l.exposure) : ""}`,
              )
              .join("\n")
        : "";
    })
    .filter(Boolean);
  return {
    subject: "Review requested for " + invoice + " / " + po,
    body: [
      `Dear ${supplier} team,`,
      `While reviewing ${invoice} against ${po}, we identified the following items for clarification.`,
      ...sections,
      "Total potential overcharge for selected lines: " +
        usd(rows.reduce((s, l) => s + l.exposure, 0)) +
        ".",
      "Could you provide supporting records or a corrected invoice where appropriate?",
      "Thank you,\nAccounts Payable",
    ].join("\n\n"),
  };
}

"use client";
import { useState, useMemo } from "react";
import {
  Upload,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  FileText,
  ClipboardList,
  CalendarDays,
  ShieldCheck,
  Mail,
  SquarePen,
  Search,
  ListFilter,
  ArrowDownUp,
  ArrowDown,
  ArrowUp,
  Layers,
  CheckCircle2,
  CircleDollarSign,
  TriangleAlert,
  Flag,
  Info,
} from "lucide-react";
import { sample, scenarios, supplier } from "../lib/samples";
import {
  reconcile,
  actions,
  usd,
  type Item,
  type Docs,
  type Flag as Category,
} from "../lib/engine";
import { download, report } from "../lib/files";
import {
  Modal,
  Evidence,
  Documents,
  Dispute,
  Breakdown,
} from "../components/panels";
function Status({ line }: { line: Item }) {
  const f = line.flags;
  const label =
    f.length > 1 && !(f.length === 2 && f.includes("Partial shipment"))
      ? "Multiple discrepancies"
      : f[0] || "Matched";
  return (
    <span
      title={f.join(", ")}
      className={
        "badge " +
        (!f.length
          ? "good"
          : line.exposure
            ? "bad"
            : label === "Partial shipment"
              ? "neutral"
              : "warn")
      }
    >
      <i />
      {label}
      {label !== "Multiple discrepancies" && f.length > 1 ? " +1" : ""}
    </span>
  );
}
export default function Page() {
  const [scenario, setScenario] = useState(0),
    [docs, setDocs] = useState(() => sample(0)),
    [modified, setModified] = useState(false),
    [supplierName, setName] = useState(supplier);
  const [panel, open] = useState(""),
    [query, search] = useState(""),
    [filter, setFilter] = useState(""),
    [only, toggle] = useState(false),
    [sort, order] = useState(0),
    [index, select] = useState(-1);
  const result = useMemo(() => reconcile(docs), [docs]);
  const { rows, total, review, supported, exposure, unverified } = result;
  const invoice = docs.invoice[0]?.invoice_id || "No invoice",
    po = docs.po[0]?.po_id || "No PO";
  function clear() {
    search("");
    setFilter("");
    toggle(false);
    order(0);
  }
  function update(data: Docs, name: string, changed = true) {
    setDocs(data);
    setName(name);
    setModified(changed);
    clear();
    select(-1);
    open("");
  }
  function load(i: number) {
    setScenario(i);
    update(sample(i), supplier, false);
  }
  const visible = rows
    .filter(
      (l) =>
        (!only || l.flags.length) &&
        (!filter ||
          (filter === "Matched"
            ? !l.flags.length
            : filter === "Multiple discrepancies"
              ? l.flags.length > 1
              : l.flags.includes(filter as Category))) &&
        (l.r.product + " " + l.sku)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => sort * (b.exposure - a.exposure));
  const metrics = [
    ["Invoice total", usd(total), FileText],
    ["Supported amount", usd(supported), CheckCircle2],
    ["Potential overcharge", usd(exposure), TriangleAlert],
    ["Items requiring review", review.length, Flag],
  ] as const;
  return (
    <>
      <header>
        <div className="wrap flex items-center gap-2">
          <div className="brand">
            <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden>
              <path d="M2 10 18 1l16 9-16 9zM2 15l16 9 16-9v6l-16 9L2 21z" />
              <path d="m2 25 16 9 16-9v3l-16 9L2 28z" />
            </svg>
            Reconcile
          </div>
          <span className="demo">Engineering demo</span>
          <div className="flex-1" />
          <button onClick={() => open("Import CSV")}>
            <Upload />
            Import CSV
          </button>
          <button
            disabled={!rows.length}
            onClick={() => download("reconciliation.csv", report(rows))}
          >
            <Download />
            Export report
          </button>
          <button className="plain" onClick={() => load(0)}>
            <RotateCcw />
            Reset demo
          </button>
        </div>
      </header>
      <main className="wrap">
        <section className="intro flex flex-wrap justify-between items-center gap-4">
          <div className="min-w-0">
            <h1>
              {supplierName} {modified && <small>Modified</small>}
            </h1>
            <div className="meta">
              <span>
                <FileText />
                {invoice}
              </span>
              <span>
                <ClipboardList />
                {po}
              </span>
              {invoice === "INV-" + (20847 + scenario) && (
                <span>
                  <CalendarDays />
                  Dec {14 + scenario}, 2026
                </span>
              )}
              <span>
                <CircleDollarSign />
                USD
              </span>
            </div>
          </div>
          <label className="scenario">
            Scenario
            <div className="select">
              <Layers />
              <select
                aria-label="Scenario"
                value={scenario}
                onChange={(e) => load(+e.target.value)}
              >
                {scenarios.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
          </label>
        </section>
        <div className="metrics box">
          {metrics.map(([label, value, Icon], i) => {
            const content = (
              <>
                <div>
                  <Icon />
                  {label}
                  {i === 2 && <Info className="info" />}
                </div>
                <strong>
                  {value}
                  {i === 3 && <em> / {rows.length}</em>}
                </strong>
              </>
            );
            return i === 2 ? (
              <button
                key={label}
                className="risk"
                onClick={() => open("Overcharge breakdown")}
              >
                {content}
              </button>
            ) : (
              <section key={label}>{content}</section>
            );
          })}
        </div>
        <section className="box ledger">
          <div className="bar">
            <h2>
              Invoice lines <small>{rows.length}</small>
            </h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => open("Edit documents")}>
                <SquarePen />
                Edit documents
              </button>
              <button
                className="primary"
                disabled={!review.length}
                onClick={() => open("Draft dispute")}
              >
                <Mail />
                Draft dispute
              </button>
            </div>
          </div>
          <div className="tools">
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search products"
                placeholder="Search product or SKU..."
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div className="select">
              <ListFilter />
              <select
                aria-label="Discrepancy type"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                {[
                  "Matched",
                  ...Object.keys(actions),
                  "Multiple discrepancies",
                ].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <ChevronDown />
            </div>
            <label className="flex gap-2 items-center cursor-pointer">
              <input
                type="checkbox"
                className="switch"
                checked={only}
                onChange={() => toggle(!only)}
              />
              Flagged only
            </label>
            {(query || filter || only || sort !== 0) && (
              <button className="plain" onClick={clear}>
                Clear filters
              </button>
            )}
            <div className="ml-auto">
              {unverified > 0 ? (
                <button
                  className="unverified"
                  onClick={() => open("Overcharge breakdown")}
                >
                  <Info />
                  {usd(unverified)} unverified
                </button>
              ) : !!rows.length && !review.length ? (
                <span className="text-green-800">
                  All invoice lines matched
                </span>
              ) : null}
            </div>
          </div>
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Product / SKU</th>
                  <th>Ordered</th>
                  <th>Received</th>
                  <th>Invoiced</th>
                  <th>PO price</th>
                  <th>Invoice price</th>
                  <th>
                    <button
                      className="sort"
                      onClick={() => order(sort === 1 ? -1 : 1)}
                    >
                      Overcharge{" "}
                      {sort === 1 ? (
                        <ArrowDown />
                      ) : sort ? (
                        <ArrowUp />
                      ) : (
                        <ArrowDownUp />
                      )}
                    </button>
                  </th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((l) => {
                  const inspect = () => {
                    select(l.index);
                    open("Line evidence");
                  };
                  return (
                    <tr
                      key={l.index}
                      className={index === l.index ? "active" : ""}
                      onClick={inspect}
                    >
                      <td>
                        <button className="product" onClick={inspect}>
                          {l.r.product}
                          <span>{l.r.sku}</span>
                        </button>
                      </td>
                      <td>{l.po?.q ?? "—"}</td>
                      <td>{l.received ?? "—"}</td>
                      <td
                        className={
                          l.q > l.units && l.po && l.received !== undefined
                            ? "red"
                            : ""
                        }
                      >
                        {l.q}
                      </td>
                      <td>{l.po ? usd(l.po.p) : "—"}</td>
                      <td className={l.po && l.p > l.po.p ? "red" : ""}>
                        {usd(l.p)}
                      </td>
                      <td className={l.exposure ? "red" : "muted"}>
                        {l.exposure ? usd(l.exposure) : "—"}
                      </td>
                      <td>
                        <Status line={l} />
                      </td>
                      <td>
                        <ChevronRight />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!visible.length && (
            <p className="p-8 text-center">
              {!rows.length
                ? "Add invoice lines in Edit documents."
                : only && !review.length
                  ? "All lines matched. Nothing to review."
                  : "No matching lines. Try clearing filters."}
            </p>
          )}
        </section>
        <footer>
          <span>
            <ShieldCheck />
            {modified ? "Modified data" : "Synthetic data"} · Processed locally
            in your browser
          </span>
          <span>
            Built by <a href="https://github.com/batuakdogan">Batu Akdoğan</a> ·
            Independent engineering demo
          </span>
        </footer>
      </main>
      {panel && (
        <Modal title={panel} close={() => open("")}>
          {panel === "Line evidence" ? (
            <Evidence l={rows[index]} />
          ) : panel === "Overcharge breakdown" ? (
            <Breakdown result={result} />
          ) : panel === "Draft dispute" ? (
            <Dispute {...{ review, invoice, po, supplierName }} />
          ) : (
            <Documents
              {...{ docs, supplierName, update }}
              importing={panel === "Import CSV"}
              close={() => open("")}
            />
          )}
        </Modal>
      )}
    </>
  );
}

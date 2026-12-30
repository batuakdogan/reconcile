import { useRef, useState, useEffect } from "react";
import { X, Trash2, Plus, Download, Copy } from "lucide-react";
import {
  names,
  kinds,
  headers,
  actions,
  reconcile,
  usd,
  type Docs,
  type Item,
  type Result,
  type Kind,
  type Row,
} from "../lib/engine";
import { csv, parse, download, draft } from "../lib/files";
import { sample } from "../lib/samples";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className={
        title === "Line evidence"
          ? "drawer"
          : title === "Edit documents" || title === "Import CSV"
            ? "wide"
            : ""
      }
    >
      <article>
        <div className="bar">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
function pair(label: string, value: number) {
  return (
    <div className="pair">
      <span>{label}</span>
      <b>{usd(value)}</b>
    </div>
  );
}
export function Breakdown({ result: r }: { result: Result }) {
  return (
    <>
      {pair("Unsupported units", r.quantity)}
      {pair("Excess price on supported units", r.price)}
      {pair("Potential overcharge", r.exposure)}
      <h3>Invoice reconciliation</h3>
      {pair("Supported", r.supported)}
      {pair("Potential overcharge", r.exposure)}
      {pair("Unverified", r.unverified)}
      {pair("Invoice total", r.total)}
      <p>
        Unverified amounts lack a matching order or receipt and are excluded
        from potential overcharges.
      </p>
    </>
  );
}
export function Evidence({ l }: { l: Item }) {
  const { po, q, p, r, received, units } = l;
  return (
    <>
      <h2>{r.product}</h2>
      <p>
        {r.sku} · Invoice line {r.line_id}
      </p>
      <h3>{l.flags.join(" · ") || "Matched"}</h3>
      <p>{l.explanation}</p>
      <h3>Source documents</h3>
      {[po, ...(l.receipts.length ? l.receipts : [undefined]), l].map(
        (v, i) => (
          <div key={i} className="source">
            <b>{!i ? "Purchase order" : v === l ? "Invoice" : "Receipt"}</b>{" "}
            {v
              ? [
                  v.r.po_id || v.r.receipt_id || v.r.invoice_id,
                  v.r.line_id,
                  v.r.sku,
                  v.r.product,
                  v.r.quantity + " units",
                  v.r.unit_price && "at " + usd(v.p),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Unavailable"}
          </div>
        ),
      )}
      <h3>Calculation</h3>
      {pair(q + " × " + usd(p) + " invoiced", l.amount)}
      {po && received !== undefined ? (
        <>
          <p>
            {Math.min(po.q, received)} authorized − {l.prior} previously
            allocated. {units} of {q} billed units supported.
          </p>
          {pair(q - units + " unsupported × " + usd(p), l.quantity)}
          {pair(
            units +
              " supported × " +
              usd(Math.max(0, p - po.p)) +
              " rate excess",
            l.price,
          )}
        </>
      ) : (
        pair("Unverified", l.unverified)
      )}
      {pair("Supported amount", l.supported)}
      {pair("Potential overcharge", l.exposure)}
      <h3>Suggested action</h3>
      <p>{l.flags.map((f) => actions[f]).join(" ") || "Ready for approval."}</p>
    </>
  );
}
export function Documents({
  docs,
  supplierName,
  update,
  importing,
  close,
}: {
  docs: Docs;
  supplierName: string;
  update: (d: Docs, n: string) => void;
  importing: boolean;
  close: () => void;
}) {
  const [data, set] = useState(docs),
    [name, rename] = useState(supplierName),
    [k, tab] = useState<Kind>("po"),
    [errors, fail] = useState<Record<string, string>>({}),
    [loaded, mark] = useState<string[]>([]);
  const rows = data[k];
  let error = "",
    preview: Result | undefined;
  try {
    preview = reconcile(data);
  } catch (e) {
    error = (e as Error).message;
  }
  function change(rows: Row[]) {
    set({ ...data, [k]: rows });
  }
  async function read(file: File, key: Kind) {
    tab(key);
    fail((prev) => ({ ...prev, [key]: "Reading…" }));
    try {
      if (!/\.csv$/i.test(file.name) || file.size > 1000000)
        throw Error("Choose a .csv file up to 1 MB");
      const values = parse(key, await file.text());
      set((prev) => ({ ...prev, [key]: values }));
      mark((prev) => [...prev, key]);
      fail((prev) => ({ ...prev, [key]: "" }));
    } catch (e) {
      fail((prev) => ({ ...prev, [key]: (e as Error).message }));
    }
  }
  return (
    <>
      <label>
        Supplier{" "}
        <input
          value={name}
          maxLength={150}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      {importing && (
        <>
          <p>
            Replace one or more documents. Unselected documents stay unchanged.
            Preview the results before applying.
          </p>
          {kinds.map((key) => (
            <div className="upload" key={key}>
              <label>
                {names[key]}
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void read(f, key);
                  }}
                />
              </label>
              <button
                onClick={() => download(key + ".csv", csv(sample(0)[key]))}
              >
                <Download />
                Template
              </button>
              <div role="alert" className="red">
                {errors[key]}
              </div>
            </div>
          ))}
        </>
      )}
      <div className="tabs">
        {kinds.map((key) => (
          <button key={key} aria-pressed={k === key} onClick={() => tab(key)}>
            {names[key]} ({data[key].length})
          </button>
        ))}
      </div>
      <div className="gridOverflow">
        <table>
          <thead>
            <tr>
              <th>#</th>
              {headers[k].map((h) => (
                <th key={h}>{h}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{i + 2}</td>
                {headers[k].map((h) => (
                  <td key={h}>
                    {importing ? (
                      r[h]
                    ) : (
                      <input
                        aria-label={h + " " + (i + 2)}
                        value={r[h]}
                        onChange={(e) =>
                          change(
                            rows.map((v, j) =>
                              i === j ? { ...v, [h]: e.target.value } : v,
                            ),
                          )
                        }
                      />
                    )}
                  </td>
                ))}
                <td>
                  {!importing && (
                    <button
                      aria-label={"Remove line " + (i + 2)}
                      onClick={() => change(rows.filter((_, j) => j !== i))}
                    >
                      <Trash2 />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!importing && (
        <button
          onClick={() =>
            change([
              ...rows,
              Object.fromEntries(
                headers[k].map((h, i) => [
                  h,
                  !i
                    ? (rows[0]?.[h] ?? "")
                    : h === "quantity" || h === "unit_price"
                      ? "0"
                      : "",
                ]),
              ),
            ])
          }
        >
          <Plus />
          Add row
        </button>
      )}
      {error && (
        <p role="alert" className="red">
          {error}
        </p>
      )}
      {preview && (
        <p>
          Preview · {usd(preview.total)} invoiced · {usd(preview.exposure)}{" "}
          potential overcharge · {usd(preview.unverified)} unverified
        </p>
      )}
      <div className="tabs justify-end">
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          disabled={
            !name.trim() ||
            !!error ||
            Object.values(errors).some(Boolean) ||
            (importing && !loaded.length)
          }
          onClick={() => update(data, name.trim())}
        >
          {importing ? "Apply import" : "Apply changes"}
        </button>
      </div>
    </>
  );
}
export function Dispute({
  review,
  supplierName,
  invoice,
  po,
}: {
  review: Item[];
  supplierName: string;
  invoice: string;
  po: string;
}) {
  const generate = (ls: Item[]) => draft(ls, supplierName, invoice, po);
  const [selected, set] = useState(review),
    [email, edit] = useState(() => generate(review)),
    [message, status] = useState("");
  async function copy(key: "subject" | "body") {
    try {
      await navigator.clipboard.writeText(email[key]);
      status("Copied " + key);
    } catch {
      status("Clipboard unavailable. Select the text and copy manually.");
    }
  }
  return (
    <>
      <p>Changing the selection regenerates the draft and replaces edits.</p>
      <div className="max-h-40 overflow-auto">
        {review.map((l) => (
          <label key={l.index} className="flex gap-2 py-1">
            <input
              type="checkbox"
              checked={selected.includes(l)}
              onChange={(e) => {
                const next = review.filter((x) =>
                  x === l ? e.target.checked : selected.includes(x),
                );
                set(next);
                edit(generate(next));
                status("");
              }}
            />
            {l.r.sku} · {l.flags.join(", ")} · {usd(l.exposure || l.unverified)}
          </label>
        ))}
      </div>
      {selected.length ? (
        <>
          <h3>Subject</h3>
          <input
            aria-label="Subject"
            className="w-full"
            value={email.subject}
            onChange={(e) => edit({ ...email, subject: e.target.value })}
          />
          <h3>Email body</h3>
          <textarea
            aria-label="Email body"
            rows={12}
            value={email.body}
            onChange={(e) => edit({ ...email, body: e.target.value })}
          />
          <div className="tabs">
            <button onClick={() => copy("subject")}>
              <Copy />
              Copy subject
            </button>
            <button onClick={() => copy("body")}>
              <Copy />
              Copy body
            </button>
            <button
              className="primary"
              onClick={() =>
                download("dispute.txt", email.subject + "\n\n" + email.body)
              }
            >
              <Download />
              Download .txt
            </button>
          </div>
          <p role="status">{message}</p>
        </>
      ) : (
        <p>Select a line to draft a dispute.</p>
      )}
    </>
  );
}

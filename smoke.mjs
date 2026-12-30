import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.setDefaultTimeout(4000);
  await p.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  await mkdir("screenshots", { recursive: true });
  const button = (name) => p.getByRole("button", { name, exact: true }),
    click = (name) => button(name).click(),
    label = (name) => p.getByLabel(name, { exact: true }),
    rows = p.locator(".ledger tbody tr"),
    metrics = () => p.locator(".metrics strong").allTextContents();
  for (const width of [1440, 1280, 768, 390]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 390 || width === 1440)
      await p.screenshot({ path: "screenshots/" + width + ".png" });
  }
  assert.equal(await rows.count(), 12);
  await rows.first().click();
  await p.getByText("120 unsupported × $24.00").waitFor();
  await click("Close");
  await p.setViewportSize({ width: 1440, height: 900 });
  await label("Search products").fill("alm");
  assert.equal(await rows.count(), 1);
  await click("Clear filters");
  await label("Discrepancy type").selectOption("Price variance");
  assert.equal(await rows.count(), 2);
  await click("Clear filters");
  await p.getByText("Flagged only").click();
  assert.equal(await rows.count(), 6);
  await click("Clear filters");
  await click("Overcharge");
  assert.match(await rows.first().innerText(), /2,880/);
  await click("Overcharge");
  assert.match(await rows.first().innerText(), /Honey Granola/);
  await p.locator(".risk").click();
  await p.getByText("$4,050.00").waitFor();
  await click("Close");
  for (const [i, value] of ["6,840", "120", "13,875", "0"].entries()) {
    await label("Scenario").selectOption(String(i));
    assert.equal((await metrics())[2], "$" + value + ".00");
  }
  assert(await button("Draft dispute").isDisabled());
  await label("Scenario").selectOption("1");
  await click("Edit documents");
  await click("Goods receipts (6)");
  await label("quantity 3").fill("40");
  await click("Apply changes");
  assert.equal((await metrics())[2], "$0.00");
  await click("Reset demo");
  assert.equal((await metrics())[2], "$6,840.00");
  async function get(b) {
    const [d] = await Promise.all([p.waitForEvent("download"), b.click()]);
    assert(!(await d.failure()));
    return await d.path();
  }
  await get(button("Export report"));
  await click("Import CSV");
  for (let i = 0; i < 3; i++) {
    const input = p.locator("input[type=file]").nth(i),
      path = await get(button("Template").nth(i));
    if (!i) {
      await input.setInputFiles({
        name: "bad.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("x,y\n1,2"),
      });
      await p.getByText(/Expected unique/).waitFor();
      assert(await button("Apply import").isDisabled());
    }
    await input.setInputFiles({
      name: "data.csv",
      mimeType: "text/csv",
      buffer: await (await import("node:fs/promises")).readFile(path),
    });
  }
  await click("Apply import");
  await click("Draft dispute");
  assert.match(await label("Email body").inputValue(), /6,840/);
  await p.locator("dialog input[type=checkbox]").first().uncheck();
  assert.match(await label("Email body").inputValue(), /3,960/);
  for (const key of ["subject", "body"]) {
    await click("Copy " + key);
    await p.getByText("Copied " + key).waitFor();
  }
  await get(button("Download .txt"));
  assert.deepEqual(errors, []);
  console.log("Browser smoke passed");
} finally {
  await browser.close();
}

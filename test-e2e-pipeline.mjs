// End-to-end Playwright test for the BriefReady pipeline (live Cloudflare AI provider).
// Usage: npm run test:e2e
// Requires a running dev server (default http://127.0.0.1:3000), Playwright Chromium
// (`npx playwright install chromium`), and a .env.local with:
//   AI_PROVIDER=cloudflare
//   CLOUDFLARE_ACCOUNT_ID=...
//   CLOUDFLARE_API_TOKEN=...
import { chromium } from "playwright";
import fs from "node:fs";

const TEST_REQUEST = `Build me a modern e-commerce website quickly with payment functionality.
It should look professional and have everything a customer needs.`;
const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

function failEarly(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(".env.local")) {
  failEarly(
    ".env.local not found. Create it with AI_PROVIDER=cloudflare plus CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN."
  );
}
const envLocal = fs.readFileSync(".env.local", "utf8");
if (!/^\s*AI_PROVIDER\s*=\s*cloudflare\s*$/m.test(envLocal)) {
  failEarly(".env.local does not have AI_PROVIDER=cloudflare");
}
console.log("OK: .env.local configured with AI_PROVIDER=cloudflare");

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
const consoleErrors = [];
const failures = [];

function check(condition, message) {
  if (condition) {
    console.log(`OK: ${message}`);
  } else {
    console.error(`FAIL: ${message}`);
    failures.push(message);
  }
}

page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (error) => {
  consoleErrors.push(`pageerror: ${error.message}`);
});

try {
  console.log(`Navigating to ${BASE_URL} ...`);
  await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30000 });

  const title = await page.title();
  console.log(`Page title: ${title}`);

  const textarea = page.locator("#client-request-input");
  await textarea.waitFor({ timeout: 10000 });
  await textarea.fill(TEST_REQUEST);
  console.log("OK: Request text entered");

  await page
    .getByRole("button", { name: /Analyze request/i })
    .first()
    .click();
  console.log("OK: Analyze button clicked");

  // The loading skeleton is role="status"; live requests may finish very quickly.
  await page
    .waitForSelector('[role="status"]', { state: "visible", timeout: 5000 })
    .then(() => console.log("OK: Loading indicator appeared"))
    .catch(() =>
      console.log("NOTE: Loading indicator finished before it could be observed")
    );

  try {
    await page
      .getByText("Requirement analysis", { exact: false })
      .first()
      .waitFor({ state: "visible", timeout: 120000 });
  } catch (error) {
    const bodyText = await page
      .locator("body")
      .innerText()
      .catch(() => "(could not read page text)");
    console.error("Page text at failure:\n" + bodyText.slice(0, 1500));
    throw error;
  }
  console.log("OK: Analysis results loaded");

  await page.waitForSelector('h2:has-text("Confirmed")', { timeout: 5000 });
  console.log("OK: Confirmed column visible");
  await page.waitForSelector('h2:has-text("Unclear")', { timeout: 5000 });
  console.log("OK: Unclear column visible");
  await page.waitForSelector('h2:has-text("Missing")', { timeout: 5000 });
  console.log("OK: Missing column visible");

  const confirmedCount = await page
    .locator('[aria-label="Original-source confirmed requirements"] button.rounded-xl')
    .count();
  const unclearCount = await page
    .locator('[aria-label="Original-source unclear statements"] div.rounded-xl')
    .count();
  const missingCount = await page
    .locator('[aria-label="Missing decisions"] div.rounded-xl')
    .count();
  console.log(`Confirmed items: ${confirmedCount}`);
  console.log(`Unclear items: ${unclearCount}`);
  console.log(`Missing items: ${missingCount}`);

  const blockedVisible = await page
    .getByText(/unverified AI quote/i)
    .first()
    .isVisible()
    .catch(() => false);
  if (blockedVisible) {
    console.log("WARNING: Unverified AI findings banner is visible");
  } else {
    console.log("OK: No blocked unverified findings (all quotes verified)");
  }

  await page
    .getByRole("button", { name: /Open editable brief/i })
    .first()
    .click();
  console.log("OK: Navigating to Brief view");

  await page
    .getByText("Generated project brief", { exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 10000 });
  console.log("OK: Brief view loaded");

  // Current BriefView labels (Draft mode is the default view).
  await page
    .getByText("Original-source confirmed", { exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 5000 });
  console.log("OK: Original-source confirmed group visible");

  await page
    .getByText("User clarification", { exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 5000 });
  console.log("OK: User clarifications group visible");

  await page
    .getByText("Still unresolved", { exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 5000 });
  console.log("OK: Still unresolved group visible");

  const evidenceDrawerBtn = page
    .getByRole("button", { name: /Original client request \(unchanged source\)/i })
    .first();
  if (await evidenceDrawerBtn.isVisible().catch(() => false)) {
    await evidenceDrawerBtn.click();
    await page
      .getByText("Unchanged source", { exact: false })
      .first()
      .waitFor({ state: "visible", timeout: 5000 });
    console.log("OK: Evidence rail / original client request visible");
  } else {
    check(false, "Evidence drawer toggle is visible in Draft view");
  }
} catch (error) {
  console.error("FAIL: E2E run threw an error:", error?.message ?? error);
  failures.push(error?.message ?? String(error));
} finally {
  if (consoleErrors.length > 0) {
    console.error(`FAIL: ${consoleErrors.length} console/page errors detected:`);
    consoleErrors.forEach((entry) => console.error(`  - ${entry.slice(0, 300)}`));
    failures.push(`${consoleErrors.length} console/page errors`);
  } else {
    console.log("OK: No console errors");
  }
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n=== E2E PIPELINE TEST FAILED (${failures.length} issue(s)) ===`);
  process.exit(1);
}

console.log("\n=== E2E PIPELINE TEST PASSED ===");

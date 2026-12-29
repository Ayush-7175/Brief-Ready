// End-to-end Playwright test for BriefReady pipeline
import { chromium } from 'playwright';

const TEST_REQUEST = `Build me a modern e-commerce website quickly with payment functionality.
It should look professional and have everything a customer needs.`;

// Verify .env.local exists and AI_PROVIDER=cloudflare
import fs from 'fs';
const envLocal = fs.readFileSync('.env.local', 'utf8');
if (!envLocal.includes('AI_PROVIDER=cloudflare')) {
  console.error('FAIL: .env.local does not have AI_PROVIDER=cloudflare');
  process.exit(1);
}
console.log('OK: .env.local configured with AI_PROVIDER=cloudflare');

const browser = await chromium.launch({ 
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage();

// Capture console errors
const consoleErrors = [];
page.on('console', msg => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

console.log('Navigating to http://127.0.0.1:3000 ...');
await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle', timeout: 30000 });

// Check page loaded
const title = await page.title();
console.log(`Page title: ${title}`);

// Fill in the request text
const textarea = page.locator('#client-request-input');
await textarea.waitFor({ timeout: 10000 });
await textarea.fill('');
await textarea.type(TEST_REQUEST);
console.log('OK: Request text entered');

// Click Analyze button
const analyzeBtn = page.locator('button:has-text("Analyze request")');
await analyzeBtn.click();
console.log('OK: Analyze button clicked');

// Wait for loading overlay
await page.waitForSelector('.AnalysisLoadingOverlay, [role="status"]', { state: 'visible', timeout: 5000 });
console.log('OK: Loading overlay appeared');

// Wait for analysis results (Step 2 view)
await page.waitForSelector('text="Requirement analysis"', { timeout: 120000 });
console.log('OK: Analysis results loaded');

// Check for Confirmed column
const confirmedHeading = page.locator('h2:has-text("Confirmed")');
await confirmedHeading.waitFor({ timeout: 5000 });
console.log('OK: Confirmed column visible');

// Check for Unclear column
const unclearHeading = page.locator('h2:has-text("Unclear")');
await unclearHeading.waitFor({ timeout: 5000 });
console.log('OK: Unclear column visible');

// Check for Missing column
const missingHeading = page.locator('h2:has-text("Missing")');
await missingHeading.waitFor({ timeout: 5000 });
console.log('OK: Missing column visible');

// Get confirmed items count
const confirmedItems = page.locator('[aria-label="Original-source confirmed requirements"] button');
const confirmedCount = await confirmedItems.count();
console.log(`Confirmed items: ${confirmedCount}`);

// Get unclear items count
const unclearItems = page.locator('[aria-label="Original-source unclear statements"] button');
const unclearCount = await unclearItems.count();
console.log(`Unclear items: ${unclearCount}`);

// Get missing items count
const missingItems = page.locator('[aria-label="Missing decisions"] .rounded-xl.border');
const missingCount = await missingItems.count();
console.log(`Missing items: ${missingCount}`);

// Verify no "Blocked unverified AI findings" showing (all quotes verified)
const blockedNotice = page.locator('text="Blocked unverified AI findings"');
const blockedVisible = await blockedNotice.isVisible().catch(() => false);
if (blockedVisible) {
  console.log('WARNING: Blocked unverified AI findings notice is visible');
} else {
  console.log('OK: No blocked unverified findings (all quotes verified)');
}

// Navigate to Brief view
const openBriefBtn = page.locator('button:has-text("Open editable brief")');
await openBriefBtn.click();
console.log('OK: Navigating to Brief view');

await page.waitForSelector('text="Generated project brief"', { timeout: 10000 });
console.log('OK: Brief view loaded');

// Check for deliverables groups
const confirmedGroup = page.locator('text="Original-source confirmed"');
await confirmedGroup.waitFor({ timeout: 5000 });
console.log('OK: Original-source confirmed group visible');

const userGroup = page.locator('text="User clarifications"');
await userGroup.waitFor({ timeout: 5000 });
console.log('OK: User clarifications group visible');

const unresolvedGroup = page.locator('text="Still unresolved — To be confirmed"');
await unresolvedGroup.waitFor({ timeout: 5000 });
console.log('OK: Still unresolved group visible');

// Check for Evidence Rail / original client request
const evidenceDrawerBtn = page.locator('text="Original client request (unchanged source)"');
if (await evidenceDrawerBtn.isVisible().catch(() => false)) {
  await evidenceDrawerBtn.click();
  await page.waitForSelector('text="Unchanged source"', { timeout: 5000 });
  console.log('OK: Evidence rail / original client request visible');
}

// Check console errors
if (consoleErrors.length > 0) {
  console.log(`WARNING: ${consoleErrors.length} console errors detected:`);
  consoleErrors.forEach(e => console.log(`  - ${e.substring(0, 200)}`));
} else {
  console.log('OK: No console errors');
}

console.log('\n=== E2E PIPELINE TEST PASSED ===');
await browser.close();

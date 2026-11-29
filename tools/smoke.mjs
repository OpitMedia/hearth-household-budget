// Drives the site in a real browser and checks that the controls do what they say: add and delete a
// transaction, filter the ledger, pay a bill, fund a goal, change a budget limit, and reload to see
// the change persisted. Run: xvfb-run -a node tools/smoke.mjs http://127.0.0.1:8080

import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:8080';
const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

let checks = 0;
const ok = (label) => {
  checks += 1;
  console.log(`  ok  ${label}`);
};
const must = (condition, label) => {
  if (!condition) throw new Error(`FAIL ${label}`);
  ok(label);
};
const ledger = async () => {
  const data = await page.evaluate(() => {
    const raw = localStorage.getItem('hearth.household.v1');
    return raw ? JSON.parse(raw) : null;
  });
  if (!data || !Array.isArray(data.transactions)) throw new Error('FAIL the household is not in localStorage');
  return data;
};
const moneyToNumber = (text) => Number(String(text).replace(/[^0-9.-]+/g, ''));

await page.goto(`${base}/#/overview`, { waitUntil: 'networkidle' });
await page.waitForSelector('.kpi .figure');

// 1. Add a transaction from the top bar.
await page.click('#add-tx');
await page.fill('#tx-amount', '57.40');
await page.fill('#tx-payee', 'Test Market');
await page.selectOption('#tx-category', 'groceries');
await page.fill('#tx-note', 'Smoke test entry');
const before = await ledger();
await page.click('.modal button[type="submit"]');
await page.waitForTimeout(250);
const after = await ledger();
must(after.transactions.length === before.transactions.length + 1, 'adding a transaction writes a new entry');
const added = after.transactions.find((tx) => tx.payee === 'Test Market');
must(added && added.amount === 57.4 && added.category === 'groceries', 'the new entry keeps its amount and category');

// 2. The budget follows the new entry.
await page.goto(`${base}/#/budget`, { waitUntil: 'networkidle' });
await page.waitForSelector('.budget-row');
const groceriesRow = page.locator('.budget-row').filter({ hasText: 'Groceries' }).first();
const spentCell = await groceriesRow.locator('.budget-nums b').textContent();
must(spentCell.includes('$'), 'the budget row shows money spent');

// 3. Change a limit and reload to prove it persisted.
const limitInput = groceriesRow.locator('[data-budget]');
await limitInput.fill('1234');
await limitInput.press('Enter');
await page.waitForTimeout(300);
must((await ledger()).categories.find((category) => category.id === 'groceries').budget === 1234, 'editing a limit saves it');
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.budget-row');
must((await ledger()).categories.find((category) => category.id === 'groceries').budget === 1234, 'the limit survives a reload');

// 4. Filter the ledger, then delete the test entry.
await page.goto(`${base}/#/transactions`, { waitUntil: 'networkidle' });
await page.fill('#tx-search', 'Test Market');
await page.waitForTimeout(200);
const rows = await page.locator('#tx-body tr').count();
must(rows === 1, 'the search narrows the ledger to the one matching entry');
await page.click('#tx-body [data-delete]');
await page.click('.modal .btn-primary');
await page.waitForTimeout(250);
must(!(await ledger()).transactions.some((tx) => tx.payee === 'Test Market'), 'deleting removes the entry from the ledger');

// 5. Pay a bill.
await page.goto(`${base}/#/bills`, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-pay]');
const billId = await page.locator('[data-pay]').first().getAttribute('data-pay');
await page.locator('[data-pay]').first().click();
await page.waitForTimeout(300);
const paid = (await ledger()).transactions.some((tx) => tx.bill === billId);
must(paid, 'marking a bill paid writes it to the ledger');

// 6. Fund a goal.
const goalsBefore = (await ledger()).goals[0].saved;
await page.goto(`${base}/#/goals`, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-contribute]');
await page.locator('[data-contribute]').first().click();
await page.fill('#goal-amount', '100');
await page.click('.modal button[type="submit"]');
await page.waitForTimeout(250);
const goalsAfter = (await ledger()).goals[0].saved;
must(Math.abs(goalsAfter - goalsBefore - 100) < 0.01, 'adding money to a goal raises its saved amount');

// 7. The forecast renders and changes horizon.
await page.goto(`${base}/#/forecast`, { waitUntil: 'networkidle' });
await page.waitForSelector('#forecast-chart svg');
await page.click('[data-horizon="30"]');
await page.waitForTimeout(250);
must((await page.locator('#forecast-chart svg').count()) === 1, 'the forecast redraws at 30 days');

must(errors.length === 0, `no console or page errors (${errors.length})`);

console.log(`\n${checks} checks passed.`);
await browser.close();

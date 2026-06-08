import { chromium } from 'playwright';
import { mkdir } from 'fs/promises';
import path from 'path';

const SS_DIR = 'screenshots';
await mkdir(SS_DIR, { recursive: true });

const browser = await chromium.launch({ headless: true });
const ctx1 = await browser.newContext();
const ctx2 = await browser.newContext();
const p1 = await ctx1.newPage();
const p2 = await ctx2.newPage();

async function shot(page, name) {
  const file = path.join(SS_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(`screenshot: ${file}`);
}

console.log('--- connecting player 1 ---');
await p1.goto('http://localhost:3000');
await p1.waitForFunction(() => document.getElementById('status').textContent.includes('Waiting'));
await shot(p1, '01-p1-waiting');
console.log('P1 status:', await p1.locator('#status').textContent());

console.log('--- connecting player 2 ---');
await p2.goto('http://localhost:3000');

// both pages should show the board / game started
await p1.waitForFunction(() => document.getElementById('status').textContent.includes('turn'));
await p2.waitForFunction(() => document.getElementById('status').textContent.includes('turn'));
await shot(p1, '02-p1-game-start');
await shot(p2, '03-p2-game-start');
console.log('P1 status:', await p1.locator('#status').textContent());
console.log('P2 status:', await p2.locator('#status').textContent());

// Figure out who goes first
const p1Status = await p1.locator('#status').textContent();
const [first, second] = p1Status.includes('your turn') ? [p1, p2] : [p2, p1];
console.log('First player identified');

// Play a winning sequence: 0, 3, 1, 4, 2 (top row win for X)
async function clickCell(page, index) {
  await page.locator(`.cell[data-index="${index}"]`).click();
  await page.waitForTimeout(150);
}

console.log('--- playing moves ---');
await clickCell(first,  0);  // X: 0
await shot(p1, '04-after-move-0');
await clickCell(second, 3);  // O: 3
await clickCell(first,  1);  // X: 1
await clickCell(second, 4);  // O: 4
await shot(p1, '05-mid-game');
await clickCell(first,  2);  // X: 2 → X wins (top row)

// Wait for game over
await p1.waitForFunction(() => document.getElementById('status').textContent.includes('win') || document.getElementById('status').textContent.includes('lose') || document.getElementById('status').textContent.includes('draw'));
await p2.waitForFunction(() => document.getElementById('status').textContent.includes('win') || document.getElementById('status').textContent.includes('lose') || document.getElementById('status').textContent.includes('draw'));

await shot(p1, '06-p1-game-over');
await shot(p2, '07-p2-game-over');
console.log('P1 final status:', await p1.locator('#status').textContent());
console.log('P2 final status:', await p2.locator('#status').textContent());

// Check Play Again button is visible
const p1Restart = await p1.locator('#restart').isVisible();
const p2Restart = await p2.locator('#restart').isVisible();
console.log('P1 restart button visible:', p1Restart);
console.log('P2 restart button visible:', p2Restart);

// Test disconnect: close p1 while p2 is still open, then play a new game
console.log('--- testing opponent disconnect ---');
const ctx3 = await browser.newContext();
const p3 = await ctx3.newPage();
await p3.goto('http://localhost:3000');
await p3.waitForFunction(() => document.getElementById('status').textContent.includes('Waiting'));
await ctx3.close(); // p3 disconnects while waiting — should clean up waitingPlayer without crash

// Check console errors on both pages
const p1Errors = await p1.evaluate(() =>
  window.__errors ? window.__errors : []
);
console.log('P1 JS errors:', p1Errors.length === 0 ? 'none' : p1Errors);

await browser.close();
console.log('--- all done ---');

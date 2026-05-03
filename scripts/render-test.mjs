import { chromium } from 'playwright';
import { spawn } from 'child_process';

const dev = spawn('npm', ['run', 'dev'], { cwd: '/Users/sten/dev/personal/bunnligaen', stdio: ['ignore', 'pipe', 'pipe'] });
let ready = false;
dev.stdout.on('data', d => { if (String(d).includes('Local:')) ready = true; });
dev.stderr.on('data', d => process.stderr.write(d));
const start = Date.now();
while (!ready && Date.now() - start < 15000) await new Promise(r => setTimeout(r, 200));
if (!ready) { console.error('dev never started'); dev.kill(); process.exit(1); }

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle', timeout: 15000 });
await page.waitForTimeout(1500);

const sections = await page.$$eval('section.sec h2', els => els.map(e => e.innerText.trim()));
const cards = await page.$$eval('.card-title', els => els.map(e => e.innerText.trim()));
const errors2 = await page.$$eval('h1', els => els.map(e => e.innerText));
console.log('sections:', sections);
console.log('first cards:', cards.slice(0, 6));
console.log('h1s:', errors2);
console.log('errors:', errors);
await browser.close();
dev.kill();

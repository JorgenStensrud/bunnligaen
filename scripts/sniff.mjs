import { chromium } from 'playwright';
import fs from 'node:fs';

const URLS = [
  'https://www.fotball.no/fotballdata/turnering/hjem/?fiksId=205414',
  'https://www.fotball.no/fotballdata/turnering/hjem/?fiksId=205414&underside=tabellen',
  'https://www.fotball.no/fotballdata/turnering/hjem/?fiksId=205414&underside=terminliste',
  'https://www.fotball.no/fotballdata/turnering/hjem/?fiksId=205414&underside=statistikk',
  'https://www.fotball.no/fotballdata/kamp/?fiksId=8976071',
  'https://www.fotball.no/fotballdata/lag/hjem/?fiksId=9044',
  'https://www.fotball.no/fotballdata/person/profil/?fiksId=3434204&underside=statistikk',
  'https://www.fotball.no/turneringer/',
];

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();

const interesting = [];

const isThirdParty = (host) => {
  const fp = ['fotball.no', 'notifications.fotball.no', 'api.fotball.no', 'billett.fotball.no', 'images.fotball.no', 'fiks.fotball.no'];
  return !fp.some(h => host === h || host.endsWith('.' + h));
};
const isNoise = (url) => /(googletag|doubleclick|google-analytics|cookiebot|matomo|gpt|consent|servedbyadbutler|facebook|aptrinsic|qbrick|googleapis|gstatic|jsdelivr|jquery|cloudflare|cdnjs|formstack|playable|leadfamly|monitor\.azure|appinsights|stott\.security|cspreporting|fonts\.|favicon|robots\.txt)/i.test(url);
const isStaticAsset = (url) => /\.(js|css|woff|woff2|svg|png|jpe?g|gif|ico|map|mp4|webm|otf|ttf)(\?|$)/i.test(url);

page.on('request', async (req) => {
  const url = req.url();
  const method = req.method();
  let host;
  try { host = new URL(url).host; } catch { return; }
  if (isThirdParty(host)) return;
  if (isNoise(url)) return;
  if (isStaticAsset(url)) return;
  let body = null;
  try { body = req.postData(); } catch {}
  interesting.push({ method, url, body, headers: req.headers() });
});

page.on('response', async (res) => {
  // attach response info too
});

for (const url of URLS) {
  console.log('>>>', url);
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
  } catch (e) { console.log('  err:', e.message); }
}

console.log('>>> NFFdirekte interactive');
try {
  await page.goto('https://www.fotball.no/turneringer/nffdirekte/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);
  // Interact: try to open tournament modal & search
  const tBtn = await page.$('#tournamentSelectorButton');
  if (tBtn) { await tBtn.click(); console.log('  clicked tournament selector'); await page.waitForTimeout(1500); }
  const inputs = await page.$$('input[type="search"], input[name="q"], input[name="searchTerm"]');
  if (inputs[0]) { await inputs[0].fill('eliteserien'); await page.waitForTimeout(1500); }
  // Submit any visible form
  const forms = await page.$$('form');
  console.log('  forms:', forms.length);
  await page.waitForTimeout(2000);
} catch (e) { console.log('  err:', e.message); }

console.log('>>> turneringer search interaction');
try {
  await page.goto('https://www.fotball.no/turneringer/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  // Change krets dropdown
  const sel = await page.$('select#d');
  if (sel) {
    await sel.selectOption('4'); // Oslo
    await page.waitForTimeout(2000);
    console.log('  selected Oslo krets');
  }
  const sel2 = await page.$('select#div');
  if (sel2) {
    const options = await sel2.$$('option');
    console.log('  div options count:', options.length);
    // Try various div values
    for (const v of ['9','8','7','6','5','4','3','2','1']) {
      try { await sel2.selectOption(v); await page.waitForTimeout(1200); console.log('   tried div=', v); } catch {}
    }
  }
} catch (e) { console.log('  err:', e.message); }

console.log('>>> match page interactions (kamp)');
try {
  await page.goto('https://www.fotball.no/fotballdata/kamp/?fiksId=8976071', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  // tabs: click each
  const tabs = await page.$$('.tab, [role="tab"], a[data-tab], .a_tabulatedLine button, .tabulatedItem');
  console.log('  tab elements:', tabs.length);
  for (const t of tabs.slice(0, 8)) {
    try { await t.click(); await page.waitForTimeout(800); } catch {}
  }
} catch (e) { console.log('  err:', e.message); }

console.log('>>> player profile tab clicks');
try {
  await page.goto('https://www.fotball.no/fotballdata/person/profil/?fiksId=3434204', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const tabs = await page.$$('a[href*="underside"], .tab, [role="tab"]');
  console.log('  tabs:', tabs.length);
} catch (e) { console.log('  err:', e.message); }

await browser.close();

fs.writeFileSync('/tmp/sniff_v2.json', JSON.stringify(interesting, null, 2));

const uniq = new Map();
for (const r of interesting) {
  let p;
  try { p = new URL(r.url); } catch { continue; }
  const key = `${r.method} ${p.host}${p.pathname}`;
  if (!uniq.has(key)) uniq.set(key, { count: 0, sample: r });
  uniq.get(key).count++;
}
console.log('\n=== Unique first-party requests ===');
[...uniq.entries()].sort().forEach(([k, v]) => {
  console.log(`${k}  (×${v.count})${v.sample.body ? '  body=' + v.sample.body.slice(0, 80) : ''}`);
});
console.log(`\nTotal interesting: ${interesting.length}`);

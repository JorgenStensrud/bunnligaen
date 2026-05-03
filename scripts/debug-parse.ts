import fs from 'node:fs';
import * as cheerio from 'cheerio';
import path from 'node:path';

const cacheDir = '.scrape-cache';
const files = fs.readdirSync(cacheDir).flatMap((d) =>
  fs.readdirSync(path.join(cacheDir, d)).map((f) => path.join(cacheDir, d, f)),
);

for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  if (!html.includes('Hjemmelag')) continue;
  const $ = cheerio.load(html);
  $('table').each((_, tbl) => {
    const headers = $(tbl)
      .find('thead th')
      .map((_, th) => $(th).text().trim().toLowerCase())
      .get();
    if (!headers.includes('hjemmelag')) return;
    console.log('FILE:', f);
    console.log('headers:', headers);
    const tr = $(tbl).find('tbody tr').first();
    const tds = tr.find('td');
    console.log('td count:', tds.length);
    tds.each((i, td) => {
      console.log(`  [${i}] header=${headers[i]} text="${$(td).text().trim().slice(0, 50)}"`);
    });
  });
  break;
}

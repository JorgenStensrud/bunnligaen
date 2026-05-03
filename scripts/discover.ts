import fs from 'node:fs';
import { getCached } from './lib/fetch.js';
import { parseSearchAtomic } from './lib/parse.js';
import { KRETSER, SEASONS } from './lib/krets.js';
import type { Avdeling } from './lib/types.js';

const DIVISION = Number(process.env.DIVISION ?? 9);
const SEASON_IDS = (process.env.SEASONS ?? '110')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter(Boolean);

async function searchAtomic(seasonId: number, kretsId: number, division: number) {
  const body = `s=${seasonId}&d=${kretsId}&div=${division}`;
  const html = await getCached(
    'https://www.fotball.no/TournamentSearchPage/SearchAtomic',
    { method: 'POST', body, ttlHours: 24 },
  );
  return parseSearchAtomic(html);
}

async function main() {
  const found: Avdeling[] = [];
  for (const seasonId of SEASON_IDS) {
    const seasonName = SEASONS.find((s) => s.id === seasonId)?.name ?? String(seasonId);
    for (const krets of KRETSER) {
      const hits = await searchAtomic(seasonId, krets.id, DIVISION);
      // Filter to actual senior men's "N. div" only (drop G14/J10/Veteran/9er youth fmt)
      const real = hits.filter((h) =>
        new RegExp(`^${DIVISION}\\.?\\s*div(\\.?\\s*menn|\\s|$)`, 'i').test(h.name),
      );
      for (const h of real) {
        found.push({
          fiksId: h.fiksId,
          name: h.name,
          kretsId: krets.id,
          kretsName: krets.name,
          seasonId,
          seasonName,
        });
      }
      console.log(
        `s=${seasonId} ${krets.name.padEnd(20)} div=${DIVISION}: ${real.length} senior (raw ${hits.length})`,
      );
    }
  }
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/avdelinger.json', JSON.stringify(found, null, 2));
  console.log(`\nTotal: ${found.length} avdelinger across ${SEASON_IDS.length} season(s)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

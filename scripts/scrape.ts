import fs from 'node:fs';
import { getCached } from './lib/fetch.js';
import { parseTournament, parseTeamRoster, parseTeamName } from './lib/parse.js';
import type { AggregatedData, Avdeling, Tournament, TeamRoster } from './lib/types.js';

const SEASON_FILTER = process.env.SEASON ? Number(process.env.SEASON) : 110;

async function fetchTournament(avd: Avdeling): Promise<Tournament> {
  const url = `https://www.fotball.no/fotballdata/turnering/hjem/?fiksId=${avd.fiksId}`;
  const html = await getCached(url, { ttlHours: 6 });
  return parseTournament(html, avd);
}

async function fetchTeamRoster(teamFiksId: number, fallbackName: string): Promise<TeamRoster> {
  const url = `https://www.fotball.no/fotballdata/lag/hjem/?fiksId=${teamFiksId}`;
  const html = await getCached(url, { ttlHours: 24 });
  const name = parseTeamName(html) || fallbackName;
  return parseTeamRoster(html, teamFiksId, name);
}

async function main() {
  const avdAll: Avdeling[] = JSON.parse(fs.readFileSync('data/avdelinger.json', 'utf8'));
  const avdelinger = avdAll.filter((a) => a.seasonId === SEASON_FILTER);
  if (avdelinger.length === 0) {
    console.error(`No avdelinger for season ${SEASON_FILTER}. Run discover first.`);
    process.exit(1);
  }
  const seasonName = avdelinger[0].seasonName;

  const tournaments: Tournament[] = [];
  console.log(`Fetching ${avdelinger.length} tournaments...`);
  for (const avd of avdelinger) {
    const t = await fetchTournament(avd);
    tournaments.push(t);
    console.log(
      `  ${avd.kretsName.padEnd(15)} ${avd.name.padEnd(30)} → ${t.table.length} lag, ${t.matches.length} kamper, ${t.topScorers.length} scorere`,
    );
  }

  const teamSet = new Map<number, string>();
  for (const t of tournaments) {
    for (const row of t.table) teamSet.set(row.teamFiksId, row.teamName);
  }
  const teams = [...teamSet.entries()].map(([fiksId, name]) => ({
    fiksId,
    name,
    avdFiksId:
      tournaments.find((t) => t.table.some((r) => r.teamFiksId === fiksId))?.avd.fiksId ?? 0,
  }));

  console.log(`\nFetching ${teams.length} team rosters...`);
  const rosters: TeamRoster[] = [];
  let count = 0;
  for (const team of teams) {
    try {
      const r = await fetchTeamRoster(team.fiksId, team.name);
      rosters.push(r);
      count++;
      if (count % 10 === 0)
        console.log(`  ${count}/${teams.length}...`);
    } catch (e: any) {
      console.warn(`  WARN team ${team.fiksId} ${team.name}: ${e.message}`);
    }
  }

  const data: AggregatedData = {
    generatedAt: new Date().toISOString(),
    season: { id: SEASON_FILTER, name: seasonName },
    avdelinger,
    tournaments,
    teams,
    rosters,
  };

  fs.mkdirSync('public', { recursive: true });
  fs.writeFileSync('public/data.json', JSON.stringify(data));
  console.log(
    `\nWrote public/data.json (${(fs.statSync('public/data.json').size / 1024).toFixed(1)} KB)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

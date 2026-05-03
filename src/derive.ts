import type {
  AggregatedData,
  Match,
  Player,
  TableRow,
  Tournament,
} from './types';

export const ppm = (r: TableRow) => (r.played > 0 ? +(r.points / r.played).toFixed(2) : 0);

// All teams w/ aggregated league context: includes their tournament and standing
export interface TeamView {
  fiksId: number;
  name: string;
  avdFiksId: number;
  avdName: string;
  kretsName: string;
  row: TableRow;
  ppm: number;
  pos: number;
  posNational: number;
}

export interface PlayerView extends Player {
  avdName: string;
  kretsName: string;
  goalsPerMatch: number;
}

export function buildTeamViews(data: AggregatedData): TeamView[] {
  const out: TeamView[] = [];
  for (const t of data.tournaments) {
    for (const row of t.table) {
      out.push({
        fiksId: row.teamFiksId,
        name: row.teamName,
        avdFiksId: t.avd.fiksId,
        avdName: t.avd.name,
        kretsName: t.avd.kretsName,
        row,
        ppm: ppm(row),
        pos: row.pos,
        posNational: 0, // filled below
      });
    }
  }
  out.sort((a, b) => b.ppm - a.ppm || b.row.gd - a.row.gd);
  out.forEach((tv, i) => (tv.posNational = i + 1));
  return out;
}

export function buildPlayerViews(data: AggregatedData): PlayerView[] {
  const teamLookup = new Map<number, { avdName: string; kretsName: string }>();
  for (const t of data.tournaments) {
    for (const row of t.table) {
      teamLookup.set(row.teamFiksId, {
        avdName: t.avd.name,
        kretsName: t.avd.kretsName,
      });
    }
  }
  const out: PlayerView[] = [];
  for (const r of data.rosters) {
    const meta = teamLookup.get(r.teamFiksId);
    if (!meta) continue;
    for (const p of r.players) {
      out.push({
        ...p,
        avdName: meta.avdName,
        kretsName: meta.kretsName,
        goalsPerMatch: p.matches > 0 ? +(p.goals / p.matches).toFixed(2) : 0,
      });
    }
  }
  return out;
}

// Compute streak (most recent consecutive W/L/D) per team from terminliste
export interface StreakInfo {
  teamFiksId: number;
  teamName: string;
  avdName: string;
  kretsName: string;
  streak: number;
  type: 'W' | 'L' | 'D';
  lastResults: ('W' | 'L' | 'D')[]; // most recent first
}

const parseDate = (d: string): number => {
  // Format dd.mm.yyyy
  const m = d.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return 0;
  return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
};

export function buildStreaks(data: AggregatedData): StreakInfo[] {
  const map = new Map<number, { name: string; results: { date: number; r: 'W' | 'L' | 'D' }[]; avdName: string; kretsName: string }>();
  for (const t of data.tournaments) {
    for (const row of t.table) {
      if (!map.has(row.teamFiksId))
        map.set(row.teamFiksId, {
          name: row.teamName,
          results: [],
          avdName: t.avd.name,
          kretsName: t.avd.kretsName,
        });
    }
    for (const m of t.matches) {
      if (!m.played || m.homeGoals === null || m.awayGoals === null) continue;
      const ts = parseDate(m.date);
      const home = map.get(m.homeFiksId);
      const away = map.get(m.awayFiksId);
      if (home) {
        home.results.push({
          date: ts,
          r: m.homeGoals > m.awayGoals ? 'W' : m.homeGoals < m.awayGoals ? 'L' : 'D',
        });
      }
      if (away) {
        away.results.push({
          date: ts,
          r: m.awayGoals > m.homeGoals ? 'W' : m.awayGoals < m.homeGoals ? 'L' : 'D',
        });
      }
    }
  }
  const out: StreakInfo[] = [];
  for (const [fiksId, info] of map) {
    const sorted = info.results.sort((a, b) => b.date - a.date).map((x) => x.r);
    if (sorted.length === 0) continue;
    const type = sorted[0];
    let streak = 0;
    for (const r of sorted) {
      if (r === type) streak++;
      else break;
    }
    out.push({
      teamFiksId: fiksId,
      teamName: info.name,
      avdName: info.avdName,
      kretsName: info.kretsName,
      streak,
      type,
      lastResults: sorted.slice(0, 10),
    });
  }
  return out;
}

export interface BlowoutMatch extends Match {
  diff: number;
  avdName: string;
}
export function biggestBlowouts(data: AggregatedData, n = 10): BlowoutMatch[] {
  const out: BlowoutMatch[] = [];
  for (const t of data.tournaments) {
    for (const m of t.matches) {
      if (!m.played || m.homeGoals === null || m.awayGoals === null) continue;
      out.push({ ...m, diff: Math.abs(m.homeGoals - m.awayGoals), avdName: t.avd.name });
    }
  }
  out.sort((a, b) => b.diff - a.diff || b.homeGoals! + b.awayGoals! - (a.homeGoals! + a.awayGoals!));
  return out.slice(0, n);
}

// Aggregated team red-card totals from rosters
export interface TeamRedCards {
  teamFiksId: number;
  teamName: string;
  avdName: string;
  kretsName: string;
  red: number;
  yellow: number;
}
export function teamCardTotals(data: AggregatedData): TeamRedCards[] {
  const teamMeta = new Map<number, { avdName: string; kretsName: string }>();
  for (const t of data.tournaments) {
    for (const row of t.table)
      teamMeta.set(row.teamFiksId, { avdName: t.avd.name, kretsName: t.avd.kretsName });
  }
  return data.rosters.map((r) => {
    const meta = teamMeta.get(r.teamFiksId) ?? { avdName: '', kretsName: '' };
    return {
      teamFiksId: r.teamFiksId,
      teamName: r.teamName,
      avdName: meta.avdName,
      kretsName: meta.kretsName,
      red: r.players.reduce((s, p) => s + p.red, 0),
      yellow: r.players.reduce((s, p) => s + p.yellow, 0),
    };
  });
}

export function totalGoals(data: AggregatedData): number {
  return data.tournaments.reduce(
    (s, t) =>
      s +
      t.matches.reduce(
        (ss, m) =>
          ss + (m.played ? (m.homeGoals ?? 0) + (m.awayGoals ?? 0) : 0),
        0,
      ),
    0,
  );
}
export function totalMatchesPlayed(data: AggregatedData): number {
  return data.tournaments.reduce(
    (s, t) => s + t.matches.filter((m) => m.played).length,
    0,
  );
}
export function totalRedCards(data: AggregatedData): number {
  return data.rosters.reduce((s, r) => s + r.players.reduce((ss, p) => ss + p.red, 0), 0);
}

// Mirrors scripts/lib/types.ts — keep in sync.
export interface Avdeling {
  fiksId: number;
  name: string;
  kretsId: number;
  kretsName: string;
  seasonId: number;
  seasonName: string;
}
export interface TableRow {
  pos: number;
  teamFiksId: number;
  teamName: string;
  played: number;
  won: number;
  drew: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}
export interface Match {
  fiksId: number;
  round: number | null;
  date: string;
  time: string;
  homeFiksId: number;
  homeName: string;
  awayFiksId: number;
  awayName: string;
  homeGoals: number | null;
  awayGoals: number | null;
  venueFiksId: number | null;
  venueName: string | null;
  played: boolean;
}
export interface ScorerRow {
  rank: number;
  personFiksId: number;
  name: string;
  teamFiksId: number;
  teamName: string;
  value: number;
}
export interface Tournament {
  avd: Avdeling;
  table: TableRow[];
  matches: Match[];
  topScorers: ScorerRow[];
  topYellow: ScorerRow[];
  topRed: ScorerRow[];
}
export interface Team {
  fiksId: number;
  name: string;
  avdFiksId: number;
}
export interface Player {
  fiksId: number;
  name: string;
  teamFiksId: number;
  teamName: string;
  matches: number;
  goals: number;
  yellow: number;
  red: number;
}
export interface TeamRoster {
  teamFiksId: number;
  teamName: string;
  players: Player[];
}
export interface AggregatedData {
  generatedAt: string;
  season: { id: number; name: string };
  avdelinger: Avdeling[];
  tournaments: Tournament[];
  teams: Team[];
  rosters: TeamRoster[];
}

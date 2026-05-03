import * as cheerio from 'cheerio';
import type {
  Avdeling,
  Match,
  ScorerRow,
  TableRow,
  Tournament,
  Player,
  TeamRoster,
} from './types.js';

const fiksFromHref = (href: string | undefined): number | null => {
  if (!href) return null;
  const m = href.match(/fiksId=(\d+)/);
  return m ? Number(m[1]) : null;
};

const num = (s: string | undefined): number => {
  if (!s) return 0;
  const t = s.replace(/\s+/g, '').replace(',', '.').replace(/[−—–]/g, '-');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
};

const txt = (s: string | undefined) =>
  (s ?? '').replace(/\s+/g, ' ').trim();

export function parseSearchAtomic(html: string): { fiksId: number; name: string }[] {
  const $ = cheerio.load(html);
  const out: { fiksId: number; name: string }[] = [];
  $('a.a_linkButton[href*="fiksId="]').each((_, el) => {
    const href = $(el).attr('href');
    const id = fiksFromHref(href);
    if (!id) return;
    const name =
      $(el).attr('aria-label') ?? txt($(el).text());
    out.push({ fiksId: id, name });
  });
  // de-dup
  const seen = new Set<number>();
  return out.filter((x) => {
    if (seen.has(x.fiksId)) return false;
    seen.add(x.fiksId);
    return true;
  });
}

export function parseTournament(
  html: string,
  avd: Avdeling,
): Tournament {
  const $ = cheerio.load(html);

  // ---- Tabell ----
  const table: TableRow[] = [];
  // Heuristic: first table inside section under h2 "Tabellen"
  const tabellSection = $('h2.heading')
    .filter((_, el) => /tabellen/i.test($(el).text()))
    .first()
    .nextAll('div')
    .first();
  const tabellTable = tabellSection.find('table').first().length
    ? tabellSection.find('table').first()
    : $('table').first();
  tabellTable.find('tr').each((_, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 5) return;
    const pos = num($(tds[0]).text());
    const teamLink = $(tds[1]).find('a[href*="fiksId="]').first();
    const teamFiksId = fiksFromHref(teamLink.attr('href'));
    const teamName = txt(teamLink.text());
    if (!teamFiksId) return;
    const played = num($(tds[2]).text());
    // Compact rows have fewer cols on mobile; full row has S V U T MF P
    let won = 0,
      drew = 0,
      lost = 0,
      gf = 0,
      ga = 0,
      points = 0;
    if (tds.length >= 8) {
      won = num($(tds[3]).text());
      drew = num($(tds[4]).text());
      lost = num($(tds[5]).text());
      const mf = txt($(tds[6]).text());
      const mfMatch = mf.match(/(\d+)\s*-\s*(\d+)/);
      if (mfMatch) {
        gf = Number(mfMatch[1]);
        ga = Number(mfMatch[2]);
      }
      points = num($(tds[7]).text());
    } else {
      points = num($(tds[tds.length - 1]).text());
    }
    table.push({
      pos,
      teamFiksId,
      teamName,
      played,
      won,
      drew,
      lost,
      gf,
      ga,
      gd: gf - ga,
      points,
    });
  });

  // ---- Terminliste ----
  const matches: Match[] = [];
  $('table').each((_, tbl) => {
    const headers = $(tbl)
      .find('thead th')
      .map((_, th) => txt($(th).text()).toLowerCase())
      .get();
    const looksLikeFixture =
      headers.includes('dato') && headers.includes('hjemmelag');
    if (!looksLikeFixture) return;

    $(tbl)
      .find('tbody tr')
      .each((_, tr) => {
        const tds = $(tr).find('td');
        if (tds.length < 4) return;
        // structure: dato | dag | tid | hjemmelag | res | bortelag | bane | turnering | kampnr ...
        // More robustly: find first kamp link in row for matchFiksId
        const matchLink = $(tr)
          .find('a[href*="/fotballdata/kamp/"]')
          .first();
        const matchFiksId = fiksFromHref(matchLink.attr('href'));
        if (!matchFiksId) return;

        const teamLinks = $(tr).find('a[href*="/fotballdata/lag/"]');
        const venueLink = $(tr).find('a[href*="/fotballdata/anlegg/"]').first();
        const homeFiksId = fiksFromHref(teamLinks.eq(0).attr('href')) ?? 0;
        const homeName = txt(teamLinks.eq(0).text());
        const awayFiksId = fiksFromHref(teamLinks.eq(1).attr('href')) ?? 0;
        const awayName = txt(teamLinks.eq(1).text());
        const venueFiksId = fiksFromHref(venueLink.attr('href'));
        const venueName = txt(venueLink.text()) || null;

        // date and time: rows have multiple <td>s with dato/dag/tid in headers order
        let date = '';
        let time = '';
        let resultText = '';
        let round: number | null = null;
        tds.each((i, td) => {
          const h = headers[i] ?? '';
          const v = txt($(td).text());
          if (h === 'dato') date = v;
          else if (h === 'tid') time = v;
          else if (h === 'res' || h === 'resultat') resultText = v;
          else if (h === 'r' || h === 'runde') round = num(v) || null;
        });
        // resultText: empty = not played; "2 - 4" = score
        const resMatch = resultText.match(/(\d+)\s*-\s*(\d+)/);
        const homeGoals = resMatch ? Number(resMatch[1]) : null;
        const awayGoals = resMatch ? Number(resMatch[2]) : null;

        matches.push({
          fiksId: matchFiksId,
          round,
          date,
          time,
          homeFiksId,
          homeName,
          awayFiksId,
          awayName,
          homeGoals,
          awayGoals,
          venueFiksId,
          venueName,
          played: homeGoals !== null,
        });
      });
  });

  // ---- Topplister (statistikk seksjon) ----
  // Tables with headers [#, Navn, Lag, <metric>] — metric value picks which list
  const parseTopByMetric = (valHeader: RegExp): ScorerRow[] => {
    const rows: ScorerRow[] = [];
    $('table').each((_, tbl) => {
      const headers = $(tbl)
        .find('thead th')
        .map((_, th) => txt($(th).text()).toLowerCase())
        .get();
      if (headers.length !== 4) return;
      if (headers[0] !== '#' || headers[1] !== 'navn' || headers[2] !== 'lag') return;
      if (!valHeader.test(headers[3])) return;
      $(tbl)
        .find('tbody tr')
        .each((i, tr) => {
          const tds = $(tr).find('td');
          if (tds.length < 4) return;
          const personLink = $(tds[1]).find('a[href*="/fotballdata/person/"]').first();
          const teamLink = $(tds[2]).find('a[href*="/fotballdata/lag/"]').first();
          rows.push({
            rank: num($(tds[0]).text()) || i + 1,
            personFiksId: fiksFromHref(personLink.attr('href')) ?? 0,
            name: txt(personLink.text()),
            teamFiksId: fiksFromHref(teamLink.attr('href')) ?? 0,
            teamName: txt(teamLink.text()),
            value: num($(tds[3]).text()),
          });
        });
    });
    return rows;
  };

  const topScorers = parseTopByMetric(/^m[åa]l$/);
  const topYellow = parseTopByMetric(/^gule\s*kort$/);
  const topRed = parseTopByMetric(/^r[øo]de\s*kort$/);

  return {
    avd,
    table,
    matches,
    topScorers,
    topYellow,
    topRed,
  };
}

export function parseTeamRoster(html: string, teamFiksId: number, teamName: string): TeamRoster {
  const $ = cheerio.load(html);
  const players: Player[] = [];

  // Find table whose headers are: Navn | Kamper | Mål | Gule kort | Røde kort
  $('table').each((_, tbl) => {
    const headers = $(tbl)
      .find('thead th')
      .map((_, th) => txt($(th).text()).toLowerCase())
      .get();
    if (
      headers.length >= 5 &&
      headers[0] === 'navn' &&
      headers[1] === 'kamper' &&
      headers[2] === 'mål' &&
      /gule\s*kort/.test(headers[3]) &&
      /r[øo]de\s*kort/.test(headers[4])
    ) {
      $(tbl)
        .find('tbody tr')
        .each((_, tr) => {
          const tds = $(tr).find('td');
          if (tds.length < 5) return;
          const personLink = $(tds[0])
            .find('a[href*="/fotballdata/person/"]')
            .first();
          const fiksId = fiksFromHref(personLink.attr('href'));
          if (!fiksId) return;
          players.push({
            fiksId,
            name: txt(personLink.text()),
            teamFiksId,
            teamName,
            matches: num($(tds[1]).text()),
            goals: num($(tds[2]).text()),
            yellow: num($(tds[3]).text()),
            red: num($(tds[4]).text()),
          });
        });
    }
  });

  return { teamFiksId, teamName, players };
}

export function parseTeamName(html: string): string {
  const $ = cheerio.load(html);
  return txt($('h1.teamName').first().text());
}

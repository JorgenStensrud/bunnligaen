# Bunnligaen

Statistikk for Norges 9. divisjon, på tvers av avdelinger. Cross-avdeling rangeringer, formkurver, røde-kort-statistikk, mål-tabeller — det fotball.no ikke gir deg.

> **Disclaimer**: Personlig prosjekt. Ikke offisielt. All data er hentet fra offentlige sider på `fotball.no`. Hvis du kloner og kjører dette, respekter throttle-begrensningene og fotball.no sine vilkår. Ingen scrapet data er distribuert i dette repoet — du må hente det selv.

## Hva gjør prosjektet?

1. **Discovery**: oppdager hvilke 9.div-turneringer som finnes nasjonalt for en sesong via fotball.no sitt søke-endpoint (`POST /TournamentSearchPage/SearchAtomic`).
2. **Scraping**: laster ned hver turnering- og lag-side, parser HTML med `cheerio` til:
   - Tabell (plassering, V/U/T, MF, P)
   - Terminliste (kamper med resultat hvor tilgjengelig)
   - Topp målscorere / gule kort / røde kort
   - Spiller-roster per lag (Kamper, Mål, Gule, Røde)
3. **Aggregering**: lager `public/data.json` med samlet snapshot.
4. **Frontend**: Vite + React + TS leser JSON-en og viser:
   - Bunnens beste / verste (rangert nasjonalt etter poeng/kamp)
   - Toppscorer-tabell på tvers av avdelinger
   - Sammenlign spillere
   - Lag mot lag (head-to-head)
   - Strake streker (form-streaks fra terminliste)
   - Sesongens villeste kamper (største målforskjeller)
   - Skitne / rene lag (røde kort aggregert per lag)
   - Hvor scores det mest (mål per kamp per krets)

## Sett opp

Krever Node 20+.

```bash
npm install
```

## Hent data

Discovery kjøres først, deretter scrape. Discovery cacher i 24 t, scrape i 6 t — re-runs er gratis.

```bash
# 1. Finn alle 9.div turneringer for sesong 2026 (default)
npm run discover

# 2. Last ned tabeller, terminlister, topplister og lag-rosters
npm run scrape

# Annen sesong (107=2025, 105=2024, 110=2026)
SEASONS=110,107,105 npm run discover
SEASON=107 npm run scrape

# Annen divisjon enn 9.div
DIVISION=8 npm run discover
```

Output:
- `data/avdelinger.json` — turnerings-fiksIds per krets
- `public/data.json` — samlet snapshot frontend leser fra

Throttle: 800ms mellom requests, fil-cache i `.scrape-cache/`.

## Kjør

```bash
npm run dev
```

Åpner på `http://localhost:5173`. Tailscale/LAN: bind er `host: true` i `vite.config.ts` — `Network` URL vises i terminalen.

## Build

```bash
npm run build
npm run preview
```

## Hvordan finner den data?

`fotball.no` er server-rendret HTML uten offentlig REST-API. Pipeline:

| Steg | Endpoint | Parser |
|---|---|---|
| Discovery | `POST /TournamentSearchPage/SearchAtomic` body `s=<sesong>&d=<krets>&div=<n>` | `parseSearchAtomic` |
| Tabell + terminliste + topplister | `GET /fotballdata/turnering/hjem/?fiksId=<n>` | `parseTournament` |
| Lag-roster | `GET /fotballdata/lag/hjem/?fiksId=<n>` | `parseTeamRoster` |

Krets-IDer og sesong-IDer er definert i `scripts/lib/krets.ts`. fiksId er fotball.no sin universelle primærnøkkel for alt (turnering, lag, kamp, spiller, anlegg).

## Stack

- Vite + React 18 + TypeScript
- `cheerio` for HTML-parsing
- `tsx` for kjøring av TS-scripts uten build-steg
- `playwright` (kun for dev/feilsøking — `scripts/sniff.mjs` sniffer nettverkstrafikk for å verifisere at vi ikke missed noen endpoints)

## Mappestruktur

```
scripts/
  discover.ts         # finn turneringer
  scrape.ts           # last + parse + skriv JSON
  sniff.mjs           # playwright nettverk-sniff (debug)
  lib/
    fetch.ts          # cached + throttled fetch
    parse.ts          # cheerio parsers
    types.ts          # delte typer
    krets.ts          # krets/sesong-IDer

src/
  main.tsx            # entry
  App.tsx             # layout + data loading
  components.tsx      # alle seksjoner
  derive.ts           # utledet statistikk (streaks, blowouts, agg)
  types.ts            # speil av scripts/lib/types.ts
  styles.css          # newsprint-design

public/
  data.json           # generert av npm run scrape (gitignored)
```

## Kjente begrensninger

9.div har ofte ikke event-data registrert (mål-minutter, byttehistorikk, hendelser). Derfor mangler:

- Comebacks (krever goal-events)
- Possession / skudd-stats per kamp
- Spilleralder / klubbens stiftelsesår

Toppscorer-listen henter direkte fra turneringssiden (kan være kuttet til topp-N), mens hele spiller-rosteret hentes via lag-sider for full dekning.

## Lisens

MIT for koden. Data tilhører Norges Fotballforbund / fotball.no.

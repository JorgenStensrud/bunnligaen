import { useMemo, useState } from 'react';
import type { AggregatedData } from './types';
import {
  buildTeamViews,
  buildPlayerViews,
  buildStreaks,
  biggestBlowouts,
  teamCardTotals,
  totalGoals,
  totalMatchesPlayed,
  totalRedCards,
  ppm,
  type TeamView,
  type PlayerView,
} from './derive';

const fmt = (n: number) => n.toLocaleString('nb-NO');

// =================== Masthead ===================
export function Masthead({
  search,
  setSearch,
  data,
}: {
  search: string;
  setSearch: (s: string) => void;
  data: AggregatedData;
}) {
  return (
    <header className="masthead">
      <div className="mast-left">
        <span className="dot" />
        <span>
          9. DIVISJON · SESONG {data.season.name.toUpperCase()} · {data.avdelinger.length} AVDELINGER
        </span>
      </div>
      <div className="mast-center">
        bunn<span className="em">ligaen</span>
      </div>
      <div className="mast-right">
        <div className="search">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            placeholder="Søk lag eller spiller…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
    </header>
  );
}

// =================== Ticker ===================
export function Ticker({ data }: { data: AggregatedData }) {
  const items = useMemo(() => {
    const teams = buildTeamViews(data);
    const players = buildPlayerViews(data);
    const cards = teamCardTotals(data);
    const blowouts = biggestBlowouts(data, 3);
    const streaks = buildStreaks(data);

    const top = players.sort((a, b) => b.goals - a.goals).slice(0, 3);
    const bestTeam = teams[0];
    const worstTeam = teams[teams.length - 1];
    const dirty = [...cards].sort((a, b) => b.red - a.red)[0];
    const longestL = [...streaks].filter((s) => s.type === 'L').sort((a, b) => b.streak - a.streak)[0];
    const longestW = [...streaks].filter((s) => s.type === 'W').sort((a, b) => b.streak - a.streak)[0];

    const list: { tone: string; text: string }[] = [];
    if (bestTeam)
      list.push({ tone: 'green', text: `↑ ${bestTeam.name} — ${bestTeam.row.points} poeng på topp` });
    if (worstTeam)
      list.push({ tone: 'red', text: `↓ ${worstTeam.name} — ${worstTeam.row.points} poeng, ${worstTeam.kretsName}` });
    if (top[0])
      list.push({ tone: '', text: `Toppscorer: ${top[0].name}, ${top[0].goals} mål` });
    if (longestL && longestL.streak > 1)
      list.push({ tone: 'red', text: `${longestL.teamName} med ${longestL.streak} strake tap` });
    if (longestW && longestW.streak > 1)
      list.push({ tone: 'green', text: `${longestW.teamName}: ${longestW.streak} strake seire` });
    if (blowouts[0]) {
      const b = blowouts[0];
      list.push({
        tone: '',
        text: `Største seier: ${b.homeGoals}-${b.awayGoals} (${b.homeName} vs ${b.awayName})`,
      });
    }
    if (dirty)
      list.push({ tone: 'red', text: `Skitneste lag: ${dirty.teamName} — ${dirty.red} røde kort` });
    list.push({ tone: '', text: `${fmt(totalGoals(data))} totale mål · ${fmt(totalMatchesPlayed(data))} kamper` });
    return list;
  }, [data]);

  const all = [...items, ...items];
  return (
    <div className="ticker">
      <div className="ticker-track">
        {all.map((it, i) => (
          <span className="ticker-item" key={i}>
            <span className={it.tone}>●</span>
            <span>{it.text}</span>
            <span className="dim">·</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// =================== Hero ===================
export function Hero({ data }: { data: AggregatedData }) {
  const teams = buildTeamViews(data);
  const totalRed = totalRedCards(data);
  const goals = totalGoals(data);
  const matches = totalMatchesPlayed(data);
  const players = buildPlayerViews(data);
  const topScorer = [...players].sort((a, b) => b.goals - a.goals)[0];
  return (
    <section className="hero">
      <div className="hero-grid">
        <div>
          <h1 className="hero-headline">
            Best <span className="em">&</span> verst
            <br />
            <span className="stroke nowrap">i hele Norge.</span>
          </h1>
          <p className="hero-sub">
            All statistikken som fotball.no glemmer å fortelle deg. Vi rangerer{' '}
            {data.avdelinger.length} avdelinger på tvers av landet — toppscorere,
            tap-streaks, røde kort, og pinlige resultater. Sesongen {data.season.name}.
          </p>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <span className="hero-stat-label">Lag totalt</span>
            <span className="hero-stat-num">{teams.length}</span>
            <span className="hero-stat-foot">på tvers av {data.avdelinger.length} avdelinger</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-label">Mål scoret</span>
            <span className="hero-stat-num red">{fmt(goals)}</span>
            <span className="hero-stat-foot">snitt {matches > 0 ? (goals / matches).toFixed(1) : 0} per kamp</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-label">Røde kort</span>
            <span className="hero-stat-num">{totalRed}</span>
            <span className="hero-stat-foot">i 9. divisjon i år</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-label">Toppscorer</span>
            <span className="hero-stat-num">{topScorer?.goals ?? 0}</span>
            <span className="hero-stat-foot">
              {topScorer ? `${topScorer.name} · ${topScorer.teamName}` : '—'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

// =================== Best/Worst Teams ===================
export function BestWorstSection({ data }: { data: AggregatedData }) {
  const teams = buildTeamViews(data);
  const best = teams.slice(0, 3);
  const worst = teams.slice(-3).reverse();
  return (
    <>
      <Section
        kicker={`På tvers av ${data.avdelinger.length} avdelinger`}
        titleLeft="Bunnens"
        titleRight="beste"
        meta={`Rangert etter poeng/kamp\nSesong ${data.season.name}`}
      >
        <div className="cards-row cols-3">
          {best.map((t, i) => (
            <TeamCard key={t.fiksId} t={t} pos={i + 1} tone="green" />
          ))}
        </div>
      </Section>
      <Section
        kicker="Skammens hall"
        titleLeft="Bunnens"
        titleRight="verste"
        meta={'Disse lagene har det tøft\nHeia uansett'}
      >
        <div className="cards-row cols-3">
          {worst.map((t, i) => (
            <TeamCard key={t.fiksId} t={t} pos={teams.length - i} tone="red" />
          ))}
        </div>
      </Section>
    </>
  );
}

function TeamCard({ t, pos, tone }: { t: TeamView; pos: number; tone: 'red' | 'green' }) {
  return (
    <div className="card">
      <div className="card-rank">№ {pos} I LANDET</div>
      <div className="card-title">{t.name}</div>
      <div className="card-sub">{t.kretsName}</div>
      <div className={`card-stat ${tone}`}>
        {t.ppm}
        <span className="card-stat-unit">p/k</span>
      </div>
      <div className="card-foot">
        {t.row.won}V · {t.row.drew}U · {t.row.lost}T &nbsp;·&nbsp; {t.row.gf}-{t.row.ga} (
        {t.row.gd > 0 ? '+' : ''}
        {t.row.gd})
      </div>
    </div>
  );
}

// =================== Top Scorers ===================
export function TopScorers({ data, search }: { data: AggregatedData; search: string }) {
  const [metric, setMetric] = useState<'goals' | 'gpm' | 'yellow' | 'red'>('goals');
  const players = useMemo(() => buildPlayerViews(data), [data]);
  const filtered = useMemo(() => {
    const f = search.toLowerCase().trim();
    let list = players;
    if (f)
      list = players.filter(
        (p) => p.name.toLowerCase().includes(f) || p.teamName.toLowerCase().includes(f),
      );
    return [...list]
      .filter((p) => (metric === 'gpm' ? p.matches >= 3 : true))
      .sort((a, b) => {
        if (metric === 'goals') return b.goals - a.goals;
        if (metric === 'gpm') return b.goalsPerMatch - a.goalsPerMatch;
        if (metric === 'yellow') return b.yellow - a.yellow;
        return b.red - a.red;
      });
  }, [players, metric, search]);

  const value = (p: PlayerView) =>
    metric === 'goals' ? p.goals : metric === 'gpm' ? p.goalsPerMatch : metric === 'yellow' ? p.yellow : p.red;
  const label = { goals: 'Mål', gpm: 'M/K', yellow: 'Gule', red: 'Røde' }[metric];

  return (
    <Section
      kicker="Spillerstatistikk · alle avdelinger"
      titleLeft="Toppscorer"
      titleRight="tabellen"
      headerRight={
        <div className="metric-toggle">
          <button className={metric === 'goals' ? 'active' : ''} onClick={() => setMetric('goals')}>
            Mål
          </button>
          <button className={metric === 'gpm' ? 'active' : ''} onClick={() => setMetric('gpm')}>
            Mål/kamp
          </button>
          <button className={metric === 'yellow' ? 'active' : ''} onClick={() => setMetric('yellow')}>
            Gule
          </button>
          <button className={metric === 'red' ? 'active' : ''} onClick={() => setMetric('red')}>
            Røde
          </button>
        </div>
      }
    >
      <div className="lb">
        <div className="lb-head">
          <span>#</span>
          <span>Spiller</span>
          <span>Klubb</span>
          <span style={{ textAlign: 'right' }}>Avd</span>
          <span style={{ textAlign: 'right' }}>—</span>
          <span style={{ textAlign: 'right' }}>Kamper</span>
          <span style={{ textAlign: 'right' }}>{label}</span>
        </div>
        {filtered.slice(0, 12).map((p, i) => (
          <div className={`lb-row${i < 3 ? ' highlight' : ''}`} key={p.fiksId + '_' + p.teamFiksId}>
            <span className={`lb-rank${i < 3 ? ' top' : ''}`}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <div>
              <div className="lb-name">{p.name}</div>
            </div>
            <div>
              <div className="lb-sub">{p.teamName}</div>
            </div>
            <span className="lb-num">{p.kretsName.split(' ')[0].slice(0, 3).toUpperCase()}</span>
            <span className="lb-num">—</span>
            <span className="lb-num">{p.matches}</span>
            <span className="lb-num big">{value(p)}</span>
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ padding: 32, fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--ink-3)', textAlign: 'center' }}>
            Ingen treff for «{search}»
          </div>
        )}
      </div>
    </Section>
  );
}

// =================== Compare Players ===================
export function ComparePlayers({ data }: { data: AggregatedData }) {
  const players = useMemo(() => buildPlayerViews(data), [data]);
  const top = useMemo(() => [...players].sort((a, b) => b.goals - a.goals).slice(0, 14), [players]);
  const [picked, setPicked] = useState<number[]>(() =>
    top.slice(0, 3).map((p) => p.fiksId),
  );
  const [query, setQuery] = useState('');
  const MAX = 4;

  const chosen = picked
    .map((id) => players.find((p) => p.fiksId === id))
    .filter((x): x is PlayerView => !!x);

  const togglePick = (id: number) =>
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX ? prev : [...prev, id],
    );

  const filteredOptions = useMemo(() => {
    const q = query.toLowerCase().trim();
    return q
      ? players
          .filter((p) => p.name.toLowerCase().includes(q) || p.teamName.toLowerCase().includes(q))
          .slice(0, 14)
      : top;
  }, [query, players, top]);

  const best = useMemo(() => {
    if (!chosen.length) return { goals: 0, gpm: 0, redLow: 0 };
    return {
      goals: Math.max(...chosen.map((p) => p.goals)),
      gpm: Math.max(...chosen.map((p) => p.goalsPerMatch)),
      redLow: Math.min(...chosen.map((p) => p.red)),
    };
  }, [chosen]);

  const globalMax = useMemo(
    () => ({
      goals: Math.max(1, ...players.map((p) => p.goals)),
      gpm: Math.max(0.01, ...players.map((p) => p.goalsPerMatch)),
      matches: Math.max(1, ...players.map((p) => p.matches)),
    }),
    [players],
  );

  const stats: { key: 'goals' | 'gpm' | 'matches'; label: string; value: (p: PlayerView) => number; gmax: number }[] = [
    { key: 'goals', label: 'Mål', value: (p) => p.goals, gmax: globalMax.goals },
    { key: 'gpm', label: 'Mål per kamp', value: (p) => p.goalsPerMatch, gmax: globalMax.gpm },
    { key: 'matches', label: 'Kamper', value: (p) => p.matches, gmax: globalMax.matches },
  ];

  const cardCount = Math.max(picked.length + (picked.length < MAX ? 1 : 0), 1);

  return (
    <Section
      kicker="Sammenlign · på tvers av avdelinger"
      titleLeft="Hvem er"
      titleRight="best?"
      meta={`Velg opptil ${MAX} spillere\nfra hvilken som helst avdeling`}
    >
      <div className="compare">
        <div className="compare-picker">
          <span className="compare-picker-label">Topp 14 i landet:</span>
          {filteredOptions.map((p) => {
            const isPicked = picked.includes(p.fiksId);
            const full = picked.length >= MAX && !isPicked;
            return (
              <button
                key={p.fiksId}
                className={`chip${isPicked ? ' active' : ''}${full ? ' disabled' : ''}`}
                onClick={() => !full && togglePick(p.fiksId)}
                disabled={full}
                title={`${p.name} · ${p.teamName}`}
              >
                {p.name.split(' ').slice(-1)[0]} · {p.goals}m
              </button>
            );
          })}
          <div className="compare-search">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              placeholder="Søk spiller…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="compare-cards" style={{ ['--n' as any]: cardCount } as React.CSSProperties}>
          {chosen.map((p, i) => (
            <div className="compare-card" key={p.fiksId}>
              <div className="compare-card-head">
                <span className={`compare-card-rank${p.goals === best.goals ? ' top' : ''}`}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <button
                  className="compare-card-remove"
                  onClick={() => togglePick(p.fiksId)}
                  aria-label={`Fjern ${p.name}`}
                >
                  ×
                </button>
              </div>
              <div className="compare-name">{p.name}</div>
              <div className="compare-team">
                {p.teamName} · {p.avdName}
              </div>
              <div className="compare-meta">
                <div className="compare-meta-cell">
                  <span className="compare-meta-label">Kamper</span>
                  <span className="compare-meta-val">{p.matches}</span>
                </div>
                <div className="compare-meta-cell">
                  <span className="compare-meta-label">Mål</span>
                  <span className="compare-meta-val">{p.goals}</span>
                </div>
                <div className="compare-meta-cell">
                  <span className="compare-meta-label">Røde</span>
                  <span className="compare-meta-val">{p.red}</span>
                </div>
              </div>
              <div className="compare-bars">
                {stats.map((s) => {
                  const v = s.value(p);
                  const isBest =
                    (s.key === 'goals' && p.goals === best.goals) ||
                    (s.key === 'gpm' && p.goalsPerMatch === best.gpm);
                  const pct = Math.min(100, (v / s.gmax) * 100);
                  return (
                    <div className="compare-stat" key={s.key}>
                      <div className="compare-stat-row">
                        <span className="compare-stat-label">{s.label}</span>
                        <span className={`compare-stat-val${isBest ? ' best' : ''}`}>{v}</span>
                      </div>
                      <div className="compare-bar">
                        <div className={`compare-bar-fill${isBest ? ' best' : ''}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                <div className="compare-stat">
                  <div className="compare-stat-row">
                    <span className="compare-stat-label">Røde kort</span>
                    <span
                      className={`compare-stat-val${p.red === best.redLow ? ' best' : ''}`}
                      style={{ color: p.red > 0 ? 'var(--red)' : undefined }}
                    >
                      {p.red}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {picked.length < MAX && (
            <div className="compare-add-card">+ Legg til spiller</div>
          )}
        </div>
      </div>
    </Section>
  );
}

// =================== Compare Teams (H2H) ===================
export function CompareTeams({ data }: { data: AggregatedData }) {
  const teams = useMemo(() => buildTeamViews(data), [data]);
  const sortedAlpha = useMemo(
    () => [...teams].sort((a, b) => a.name.localeCompare(b.name, 'nb')),
    [teams],
  );
  const [aId, setAId] = useState(teams[0]?.fiksId);
  const [bId, setBId] = useState(teams[teams.length - 1]?.fiksId);
  const a = teams.find((t) => t.fiksId === aId) ?? teams[0];
  const b = teams.find((t) => t.fiksId === bId) ?? teams[teams.length - 1];
  if (!a || !b) return null;

  const cards = teamCardTotals(data);
  const aRed = cards.find((c) => c.teamFiksId === a.fiksId)?.red ?? 0;
  const bRed = cards.find((c) => c.teamFiksId === b.fiksId)?.red ?? 0;

  const rows: { label: string; aVal: number | string; bVal: number | string; invert?: boolean; neutral?: boolean }[] = [
    { label: 'Plassering nasjonalt', aVal: a.posNational, bVal: b.posNational, invert: true },
    { label: 'Plass i avd', aVal: a.pos, bVal: b.pos, invert: true },
    { label: 'Poeng/kamp', aVal: a.ppm, bVal: b.ppm },
    { label: 'Poeng', aVal: a.row.points, bVal: b.row.points },
    { label: 'Seire', aVal: a.row.won, bVal: b.row.won },
    { label: 'Uavgjort', aVal: a.row.drew, bVal: b.row.drew, neutral: true },
    { label: 'Tap', aVal: a.row.lost, bVal: b.row.lost, invert: true },
    { label: 'Mål scoret', aVal: a.row.gf, bVal: b.row.gf },
    { label: 'Mål sluppet', aVal: a.row.ga, bVal: b.row.ga, invert: true },
    { label: 'Målforskjell', aVal: a.row.gd, bVal: b.row.gd },
    { label: 'Røde kort', aVal: aRed, bVal: bRed, invert: true },
  ];

  return (
    <Section
      kicker="Head to head · på tvers av avdelinger"
      titleLeft="Lag mot"
      titleRight="lag"
      meta={'Velg to lag uansett hvor i landet\nde spiller'}
    >
      <div className="h2h">
        <div className="h2h-pickers">
          <div className="h2h-picker">
            <span className="label">Hjemme</span>
            <select className="h2h-select" value={a.fiksId} onChange={(e) => setAId(Number(e.target.value))}>
              {sortedAlpha.map((t) => (
                <option key={t.fiksId} value={t.fiksId} disabled={t.fiksId === b.fiksId}>
                  {t.name} · {t.kretsName}
                </option>
              ))}
            </select>
          </div>
          <div className="h2h-vs">VS</div>
          <div className="h2h-picker">
            <span className="label">Borte</span>
            <select className="h2h-select" value={b.fiksId} onChange={(e) => setBId(Number(e.target.value))}>
              {sortedAlpha.map((t) => (
                <option key={t.fiksId} value={t.fiksId} disabled={t.fiksId === a.fiksId}>
                  {t.name} · {t.kretsName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="h2h-summary">
          <div className="h2h-sum-cell">
            <div className={`v ${a.row.points > b.row.points ? 'green' : a.row.points < b.row.points ? 'red' : ''}`}>
              {a.row.points}
            </div>
            <div className="l">{a.name} · poeng</div>
          </div>
          <div className="h2h-sum-cell">
            <div className="v">
              {a.kretsName.split(' ')[0]} <span style={{ fontSize: 18, color: 'var(--ink-3)' }}>vs</span>{' '}
              {b.kretsName.split(' ')[0]}
            </div>
            <div className="l">avdelinger</div>
          </div>
          <div className="h2h-sum-cell">
            <div className={`v ${b.row.points > a.row.points ? 'green' : b.row.points < a.row.points ? 'red' : ''}`}>
              {b.row.points}
            </div>
            <div className="l">{b.name} · poeng</div>
          </div>
        </div>

        <div className="h2h-body">
          {rows.map((r, i) => {
            const aNum = typeof r.aVal === 'number' ? r.aVal : parseFloat(r.aVal as string);
            const bNum = typeof r.bVal === 'number' ? r.bVal : parseFloat(r.bVal as string);
            const max = Math.max(Math.abs(aNum) || 0, Math.abs(bNum) || 0, 1);
            const aPct = (Math.abs(aNum) / max) * 100;
            const bPct = (Math.abs(bNum) / max) * 100;
            let aWin = false,
              bWin = false;
            if (!r.neutral && !isNaN(aNum) && !isNaN(bNum)) {
              if (r.invert) {
                aWin = aNum < bNum;
                bWin = bNum < aNum;
              } else {
                aWin = aNum > bNum;
                bWin = bNum > aNum;
              }
            }
            return (
              <div className="h2h-row" key={i}>
                <div className="h2h-side left">
                  <div className="h2h-track">
                    <div className={`fill left${aWin ? ' win' : ''}`} style={{ width: `${aPct}%` }} />
                  </div>
                  <span className={`h2h-val left${aWin ? ' win' : bWin ? ' lose' : ''}`}>{r.aVal}</span>
                </div>
                <div className="h2h-label">{r.label}</div>
                <div className="h2h-side">
                  <span className={`h2h-val${bWin ? ' win' : aWin ? ' lose' : ''}`}>{r.bVal}</span>
                  <div className="h2h-track">
                    <div className={`fill right${bWin ? ' win' : ''}`} style={{ width: `${bPct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

// =================== Streaks ===================
export function Streaks({ data }: { data: AggregatedData }) {
  const all = useMemo(() => buildStreaks(data), [data]);
  const wStreaks = [...all].filter((s) => s.type === 'W' && s.streak > 0).sort((a, b) => b.streak - a.streak).slice(0, 5);
  const lStreaks = [...all].filter((s) => s.type === 'L' && s.streak > 0).sort((a, b) => b.streak - a.streak).slice(0, 5);

  const renderPills = (n: number, type: 'W' | 'L') => {
    const max = 12;
    const pills = Array.from({ length: Math.min(n, max) }, (_, i) => i);
    return (
      <div className="streak-pills">
        {pills.map((i) => (
          <span key={i} className={`streak-pill ${type}`}>
            {type}
          </span>
        ))}
      </div>
    );
  };

  return (
    <Section
      kicker="Form · de heteste og kaldeste"
      titleLeft="Strake"
      titleRight="streker"
      meta={'Lengste serie i sesongen\nuten avbrudd'}
    >
      <div className="streaks-grid">
        <div className="streak-col">
          <h3 className="green">På flammen</h3>
          <div className="sub">Lengste seierrekker</div>
          {wStreaks.map((t) => (
            <div className="streak-row" key={t.teamFiksId}>
              <div>
                <div className="streak-name">{t.teamName}</div>
                <div className="streak-sub">{t.avdName}</div>
              </div>
              {renderPills(t.streak, 'W')}
              <div
                style={{
                  fontFamily: 'var(--display)',
                  fontSize: 36,
                  fontWeight: 800,
                  letterSpacing: '-0.04em',
                  color: 'var(--green)',
                  minWidth: 50,
                  textAlign: 'right',
                }}
              >
                {t.streak}
              </div>
            </div>
          ))}
          {wStreaks.length === 0 && <div style={{ padding: 16, color: 'var(--ink-3)' }}>Ingen seierrekker registrert ennå.</div>}
        </div>
        <div className="streak-col">
          <h3 className="red">I bakken</h3>
          <div className="sub">Lengste taprekker</div>
          {lStreaks.map((t) => (
            <div className="streak-row" key={t.teamFiksId}>
              <div>
                <div className="streak-name">{t.teamName}</div>
                <div className="streak-sub">{t.avdName}</div>
              </div>
              {renderPills(t.streak, 'L')}
              <div
                style={{
                  fontFamily: 'var(--display)',
                  fontSize: 36,
                  fontWeight: 800,
                  letterSpacing: '-0.04em',
                  color: 'var(--red)',
                  minWidth: 50,
                  textAlign: 'right',
                }}
              >
                {t.streak}
              </div>
            </div>
          ))}
          {lStreaks.length === 0 && <div style={{ padding: 16, color: 'var(--ink-3)' }}>Ingen taprekker registrert ennå.</div>}
        </div>
      </div>
    </Section>
  );
}

// =================== Notable matches ===================
export function NotableMatches({ data }: { data: AggregatedData }) {
  const blowouts = useMemo(() => biggestBlowouts(data, 8), [data]);
  return (
    <Section
      kicker="Resultater du må se"
      titleLeft="Sesongens"
      titleRight="villeste kamper"
      meta={'Største målforskjeller\ni sesongen'}
    >
      <div className="matches">
        {blowouts.map((m) => {
          const hg = m.homeGoals ?? 0;
          const ag = m.awayGoals ?? 0;
          return (
            <div className="match" key={m.fiksId}>
              <span className="match-date">{m.date}</span>
              <div className="match-team">{m.homeName}</div>
              <div className="match-score">
                <span className={hg > ag ? 'red' : ''}>{hg}</span>
                <span style={{ color: 'var(--ink-4)', margin: '0 6px' }}>—</span>
                <span className={ag > hg ? 'red' : ''}>{ag}</span>
              </div>
              <div className="match-team away">{m.awayName}</div>
              <span className="match-note">Diff {m.diff}</span>
            </div>
          );
        })}
        {blowouts.length === 0 && (
          <div style={{ padding: 24, fontFamily: 'var(--mono)', color: 'var(--ink-3)' }}>
            Ingen ferdigspilte kamper ennå.
          </div>
        )}
      </div>
    </Section>
  );
}

// =================== Dirty Teams ===================
export function DirtyTeams({ data }: { data: AggregatedData }) {
  const cards = useMemo(() => teamCardTotals(data), [data]);
  const dirty = [...cards].sort((a, b) => b.red - a.red).slice(0, 6);
  const clean = [...cards].sort((a, b) => a.red - b.red || a.yellow - b.yellow).slice(0, 6);
  return (
    <Section kicker="Disiplin · røde kort" titleLeft="Skitne" titleRight="og rene" meta="Røde kort gjennom sesongen">
      <div className="dirty-grid">
        <div className="dirty-card">
          <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, marginBottom: 12, color: 'var(--red)' }}>
            Skitneste lag
          </div>
          {dirty.map((t, i) => (
            <div className="dirty-row" key={t.teamFiksId}>
              <span className="dirty-rank">{String(i + 1).padStart(2, '0')}</span>
              <span className="dirty-card-icon" />
              <span className="dirty-name">{t.teamName}</span>
              <span className="dirty-num">{t.red}</span>
            </div>
          ))}
        </div>
        <div className="dirty-card">
          <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, marginBottom: 12, color: 'var(--green)' }}>
            Ærlige sjeler
          </div>
          {clean.map((t, i) => (
            <div className="dirty-row" key={t.teamFiksId}>
              <span className="dirty-rank">{String(i + 1).padStart(2, '0')}</span>
              <span className="dirty-card-icon" style={{ background: 'var(--green)' }} />
              <span className="dirty-name">{t.teamName}</span>
              <span className="dirty-num" style={{ color: 'var(--green)' }}>
                {t.red}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// =================== Regions ===================
export function Regions({ data }: { data: AggregatedData }) {
  const regions = useMemo(() => {
    return data.tournaments.map((t) => {
      const matches = t.matches.filter((m) => m.played);
      const goals = matches.reduce((s, m) => s + (m.homeGoals ?? 0) + (m.awayGoals ?? 0), 0);
      return {
        avdFiksId: t.avd.fiksId,
        kretsName: t.avd.kretsName,
        avdName: t.avd.name,
        teams: t.table.length,
        avg: matches.length > 0 ? +(goals / matches.length).toFixed(2) : 0,
      };
    });
  }, [data]);
  const max = Math.max(0.01, ...regions.map((r) => r.avg));

  return (
    <Section
      kicker="Regional fordeling · på tvers av kretser"
      titleLeft="Hvor scores det"
      titleRight="mest?"
      meta="Snitt mål per kamp"
    >
      <div className="regions">
        {regions.map((r) => {
          const fill = (r.avg / max) * 100;
          return (
            <div key={r.avdFiksId} className="region-tile" title={`${r.avdName} · ${r.teams} lag`}>
              <div className="region-fill" style={{ height: `${fill}%` }} />
              <span className="region-name">{r.kretsName}</span>
              <span className="region-num">{r.avg}</span>
              <span className="region-sub">mål/kamp</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// =================== Footer ===================
export function Footer({ data }: { data: AggregatedData }) {
  const dt = new Date(data.generatedAt);
  return (
    <footer className="footer">
      <div>© Bunnligaen {data.season.name} · En kjærlighetserklæring til 9. divisjon</div>
      <div>Data hentet {dt.toLocaleDateString('nb-NO')} · ikke offisiell</div>
    </footer>
  );
}

// =================== Section helper ===================
function Section({
  kicker,
  titleLeft,
  titleRight,
  meta,
  headerRight,
  children,
}: {
  kicker: string;
  titleLeft: string;
  titleRight: string;
  meta?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="sec">
      <div className="sec-head">
        <div>
          <div className="sec-kicker">{kicker}</div>
          <h2 className="sec-title">
            {titleLeft} <span className="em">{titleRight}</span>
          </h2>
        </div>
        {headerRight ?? (
          <div className="sec-meta" style={{ whiteSpace: 'pre-line' }}>
            {meta ?? ''}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

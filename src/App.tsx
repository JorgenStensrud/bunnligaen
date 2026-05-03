import { useEffect, useMemo, useState } from 'react';
import type { AggregatedData } from './types';
import {
  Masthead,
  Ticker,
  Hero,
  BestWorstSection,
  TopScorers,
  ComparePlayers,
  CompareTeams,
  Streaks,
  NotableMatches,
  DirtyTeams,
  Regions,
  Footer,
} from './components';

export function App() {
  const [data, setData] = useState<AggregatedData | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/data.json')
      .then((r) => {
        if (!r.ok) throw new Error('data.json not found — run `npm run scrape` first');
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div style={{ padding: 40, fontFamily: 'monospace' }}>
        <h1>Mangler data</h1>
        <p>{error}</p>
        <pre>{`npm run discover\nnpm run scrape\nnpm run dev`}</pre>
      </div>
    );
  }
  if (!data) return <div style={{ padding: 40 }}>Laster…</div>;

  return (
    <div className="app">
      <Masthead search={search} setSearch={setSearch} data={data} />
      <Ticker data={data} />
      <Hero data={data} />
      <BestWorstSection data={data} />
      <TopScorers data={data} search={search} />
      <ComparePlayers data={data} />
      <CompareTeams data={data} />
      <Streaks data={data} />
      <NotableMatches data={data} />
      <DirtyTeams data={data} />
      <Regions data={data} />
      <Footer data={data} />
    </div>
  );
}

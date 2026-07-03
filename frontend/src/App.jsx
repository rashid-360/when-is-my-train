import { useEffect, useState } from 'react';
import { fetchTrains } from './api';
import StationAutocomplete from './StationAutocomplete';
import TrainList from './TrainList';
import './App.css';

const MODES = [
  { value: 'radiating', label: 'Closest match (centered)' },
  { value: 'earliest', label: 'Earliest → Latest' },
  { value: 'latest', label: 'Latest → Earliest' },
];

const DEFAULT_FROM = { code: 'NDLS', name: 'NEW DELHI' };
const DEFAULT_TO = { code: 'HWH', name: 'HOWRAH JN' };

export default function App() {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const [targetTime, setTargetTime] = useState('14:00');
  const [radiusKm, setRadiusKm] = useState('');
  const [mode, setMode] = useState('radiating');
  const [trains, setTrains] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!from || !to || !targetTime) return;
    setLoading(true);
    setError('');
    fetchTrains({ from: from.code, to: to.code, targetTime, mode, radiusKm })
      .then(setTrains)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [from, to, targetTime, mode, radiusKm]);

  return (
    <div className="app">
      <h1>When Is My Train</h1>
      <p className="subtitle">Enter where you want to go and when you want to get there.</p>

      <form className="search-form" onSubmit={(e) => e.preventDefault()}>
        <StationAutocomplete label="From" value={from} onChange={setFrom} />
        <StationAutocomplete label="To" value={to} onChange={setTo} />

        <label>
          Arrive by
          <input
            type="time"
            value={targetTime}
            onChange={(e) => setTargetTime(e.target.value)}
          />
        </label>

        <label>
          Nearby radius (km)
          <input
            type="number"
            min="0"
            placeholder="e.g. 50"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
          />
        </label>
      </form>
      {radiusKm > 0 && (
        <p className="radius-note">
          Including stations within {radiusKm} km of {to.name} ({to.code}).
        </p>
      )}

      <div className="mode-switcher">
        {MODES.map((m) => (
          <button
            key={m.value}
            className={mode === m.value ? 'active' : ''}
            onClick={() => setMode(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="empty-state">Loading…</p>
      ) : (
        <TrainList trains={trains} mode={mode} to={to} />
      )}
    </div>
  );
}

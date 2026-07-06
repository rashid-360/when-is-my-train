import { useEffect, useMemo, useState } from 'react';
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

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatNow() {
  return new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export default function App() {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const [targetTime, setTargetTime] = useState('14:00');
  const [radiusKm, setRadiusKm] = useState('');
  const [fromRadiusKm, setFromRadiusKm] = useState('');
  const [mode, setMode] = useState('radiating');
  const [showAllTrains, setShowAllTrains] = useState(false);
  const [trains, setTrains] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!from || !to || !targetTime) return;
    setLoading(true);
    setError('');
    fetchTrains({ from: from.code, to: to.code, targetTime, mode, radiusKm, fromRadiusKm })
      .then(setTrains)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [from, to, targetTime, mode, radiusKm, fromRadiusKm]);

  // Departure times are always "today" from the boarding station, so
  // filtering to "later today" is just: departure clock-time >= now.
  const visibleTrains = useMemo(() => {
    if (showAllTrains) return trains;
    const nowMinutes = toMinutes(
      `${new Date().getHours()}:${new Date().getMinutes()}`
    );
    return trains.filter((t) => toMinutes(t.departureTime) >= nowMinutes);
  }, [trains, showAllTrains]);

  return (
    <div className="app">
      <h1>When Is My Train</h1>
      <p className="subtitle">Enter where you want to go and when you want to get there.</p>

      <p className="disclaimer">
        This schedule data doesn't include which days of the week each train runs — some trains
        listed don't operate daily. Trains flagged "may not run daily" have a name suggesting
        reduced frequency (e.g. "Weekly", "Special"), but that signal is incomplete. Verify on
        NTES/IRCTC before traveling.
      </p>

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
          Nearby radius for origin (km)
          <input
            type="number"
            min="0"
            placeholder="e.g. 20"
            value={fromRadiusKm}
            onChange={(e) => setFromRadiusKm(e.target.value)}
          />
        </label>

        <label>
          Nearby radius for destination (km)
          <input
            type="number"
            min="0"
            placeholder="e.g. 50"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
          />
        </label>
      </form>
      {(fromRadiusKm > 0 || radiusKm > 0) && (
        <p className="radius-note">
          {fromRadiusKm > 0 &&
            `Including stations within ${fromRadiusKm} km of ${from.name} (${from.code})`}
          {fromRadiusKm > 0 && radiusKm > 0 && ' and '}
          {radiusKm > 0 && `within ${radiusKm} km of ${to.name} (${to.code})`}.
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

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={showAllTrains}
          onChange={(e) => setShowAllTrains(e.target.checked)}
        />
        Show all trains, including ones that already departed today
      </label>
      {!showAllTrains && (
        <p className="radius-note">Only showing trains departing after {formatNow()} today.</p>
      )}

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="empty-state">Loading…</p>
      ) : (
        <TrainList trains={visibleTrains} mode={mode} from={from} to={to} />
      )}
    </div>
  );
}

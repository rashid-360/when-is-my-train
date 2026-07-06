import { useEffect, useRef } from 'react';

function formatDiff(diffMinutes) {
  const sign = diffMinutes < 0 ? 'early' : diffMinutes > 0 ? 'late' : 'on time';
  const abs = Math.abs(diffMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m || !h) parts.push(`${m}m`);
  return `${parts.join(' ')} ${sign}`;
}

function formatTime12h(hhmm) {
  if (!hhmm) return '--';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

// dayOffset is relative to the day the rider boards (always "today" from
// their perspective), so the actual calendar date is today's date + offset.
function formatDateLabel(dayOffset) {
  if (dayOffset === 0) return 'Today';
  if (dayOffset === 1) return 'Tomorrow';
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function TrainList({ trains, mode, from, to }) {
  const itemRefs = useRef({});
  const listRef = useRef(null);

  useEffect(() => {
    if (mode !== 'radiating' || trains.length === 0) return;
    const closest = trains.reduce((best, t) =>
      Math.abs(t.diffMinutes) < Math.abs(best.diffMinutes) ? t : best
    );
    const node = itemRefs.current[closest.trainNumber];
    node?.scrollIntoView({ block: 'center', behavior: 'auto' });
  }, [trains, mode]);

  if (trains.length === 0) {
    return <p className="empty-state">No trains found for this route.</p>;
  }

  return (
    <ul className="train-list" ref={listRef}>
      {trains.map((t) => {
        const departedFromOrigin = from && t.originStationCode === from.code;
        const arrivedAtTarget = to && t.arrivalStationCode === to.code;
        return (
          <li
            key={t.trainNumber}
            ref={(el) => (itemRefs.current[t.trainNumber] = el)}
            className="train-card"
            style={{ borderLeftColor: t.color }}
          >
            <div className="train-card-main">
              <span className="train-name">{t.trainName}</span>
              <span className="train-number">#{t.trainNumber}</span>
            </div>
            {t.mayNotRunDaily && (
              <div className="train-card-frequency-badge">
                ⚠ name suggests reduced frequency — may not run daily
              </div>
            )}
            <div className="train-card-times">
              <span>
                Dep {formatTime12h(t.departureTime)} · {formatDateLabel(0)}
              </span>
              <span>
                Arr {formatTime12h(t.arrivalTime)} · {formatDateLabel(t.arrivalDayOffset)}
              </span>
            </div>
            <div
              className={departedFromOrigin ? 'train-card-station' : 'train-card-station nearby'}
            >
              Departs from {t.originStationName} ({t.originStationCode})
              {!departedFromOrigin && from
                ? ` — ${t.distanceFromOriginKm.toFixed(1)} km from ${from.name}`
                : ''}
            </div>
            <div className={arrivedAtTarget ? 'train-card-station' : 'train-card-station nearby'}>
              Arrives at {t.arrivalStationName} ({t.arrivalStationCode})
              {!arrivedAtTarget && to
                ? ` — ${t.distanceFromTargetKm.toFixed(1)} km from ${to.name}`
                : ''}
            </div>
            <div className="train-card-diff" style={{ color: t.color }}>
              {formatDiff(t.diffMinutes)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

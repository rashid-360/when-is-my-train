const MINUTES_PER_DAY = 24 * 60;
const EARTH_RADIUS_KM = 6371;
const MAX_STATION_RESULTS = 25;
const SCHEDULE_CHUNK_COUNT = 4;

let dataPromise = null;
let stations = [];
let schedules = [];
let stationsByCode = new Map();

// Static assets in /public/data, fetched once and cached in memory for the
// lifetime of the page. schedules.json is split into chunks because
// Cloudflare Workers rejects any single static asset over 25 MiB.
function loadData() {
  if (!dataPromise) {
    const scheduleChunks = Array.from({ length: SCHEDULE_CHUNK_COUNT }, (_, i) =>
      fetch(`/data/schedules-${i}.json`).then((r) => r.json())
    );
    dataPromise = Promise.all([
      fetch('/data/stations.json').then((r) => r.json()),
      Promise.all(scheduleChunks),
    ]).then(([stationsData, scheduleChunkData]) => {
      stations = stationsData;
      schedules = scheduleChunkData.flat();
      stationsByCode = new Map(stations.map((s) => [s.code, s]));
    });
  }
  return dataPromise;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function absoluteMinutes(stop) {
  return stop.dayOffset * MINUTES_PER_DAY + toMinutes(stop.arrival ?? stop.departure);
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Returns a Map<stationCode, distanceKm> of every station within radiusKm of
// centerCode, including the center station itself at distance 0.
function getStationsWithinRadius(centerCode, radiusKm) {
  const result = new Map([[centerCode, 0]]);
  if (!radiusKm) return result;

  const center = stationsByCode.get(centerCode);
  if (!center || center.lat == null || center.lon == null) return result;

  for (const s of stations) {
    if (s.code === centerCode || s.lat == null || s.lon == null) continue;
    const distanceKm = haversineKm(center, s);
    if (distanceKm <= radiusKm) result.set(s.code, distanceKm);
  }
  return result;
}

export async function getStations(query) {
  await loadData();
  if (!query) return stations.slice(0, MAX_STATION_RESULTS);
  const q = query.trim().toLowerCase();
  if (!q) return stations.slice(0, MAX_STATION_RESULTS);

  // Rank so exact/prefix matches on code or name outrank a substring hit
  // buried in the middle of a station name.
  const scored = [];
  for (const s of stations) {
    const code = s.code.toLowerCase();
    const name = s.name.toLowerCase();
    let score;
    if (code === q) score = 0;
    else if (code.startsWith(q)) score = 1;
    else if (name.startsWith(q)) score = 2;
    else if (name.includes(q)) score = 3;
    else if (code.includes(q)) score = 4;
    else continue;
    scored.push({ station: s, score });
  }
  scored.sort((a, b) => a.score - b.score || a.station.name.localeCompare(b.station.name));
  return scored.slice(0, MAX_STATION_RESULTS).map((x) => x.station);
}

// Finds trains that stop at `fromCode`, then later stop at `toCode` or (when
// radiusKm is set) at any station within radiusKm of `toCode`. Reports
// arrival time relative to a target HH:MM, and which actual station it
// arrived at when the radius pulled in a nearby alternative.
export async function findTrains({ fromCode, toCode, targetTime, mode = 'radiating', radiusKm = 0 }) {
  await loadData();
  if (!fromCode || !toCode || !targetTime) {
    throw new Error('fromCode, toCode and targetTime are required');
  }
  const targetMinutes = toMinutes(targetTime);
  const toSet = getStationsWithinRadius(toCode, radiusKm);

  const results = [];
  for (const train of schedules) {
    const fromIndex = train.stops.findIndex((s) => s.stationCode === fromCode);
    if (fromIndex === -1) continue;

    // Among stops within the radius, pick the one closest to the actual
    // target — not just the first one reached.
    let toIndex = -1;
    let bestDistance = Infinity;
    for (let i = fromIndex + 1; i < train.stops.length; i++) {
      const code = train.stops[i].stationCode;
      if (!toSet.has(code)) continue;
      const distance = toSet.get(code);
      if (distance < bestDistance) {
        bestDistance = distance;
        toIndex = i;
      }
    }
    if (toIndex === -1) continue;

    const originStop = train.stops[fromIndex];
    const destStop = train.stops[toIndex];

    const originAbs = absoluteMinutes(originStop);
    const destAbs = absoluteMinutes(destStop);

    const destDayOffset = Math.floor(destAbs / MINUTES_PER_DAY);
    const destArrivalMinutesOfDay = destAbs - destDayOffset * MINUTES_PER_DAY;
    const diffMinutes = destArrivalMinutesOfDay - targetMinutes;

    const arrivalStation = stationsByCode.get(destStop.stationCode);

    results.push({
      trainNumber: train.trainNumber,
      trainName: train.trainName,
      departureTime: originStop.departure,
      arrivalTime: destStop.arrival,
      arrivalDayOffset: destDayOffset - originStop.dayOffset,
      travelMinutes: destAbs - originAbs,
      diffMinutes,
      arrivalStationCode: destStop.stationCode,
      arrivalStationName: arrivalStation?.name ?? destStop.stationCode,
      distanceFromTargetKm: toSet.get(destStop.stationCode) ?? 0,
    });
  }

  results.sort((a, b) => a.diffMinutes - b.diffMinutes);

  if (mode === 'earliest') return results;
  if (mode === 'latest') return [...results].reverse();
  return results;
}

export function colorForDiff(diffMinutes) {
  const maxSpread = 240;
  const t = Math.min(Math.abs(diffMinutes) / maxSpread, 1);
  const hue = 120 * (1 - t);
  return `hsl(${hue.toFixed(0)}, 70%, 45%)`;
}

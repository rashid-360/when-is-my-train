import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_DIR = join(__dirname, '..', 'data-raw');
const OUT_DIR = join(__dirname, '..', 'src', 'data');

function toHHMM(raw) {
  if (!raw || raw === 'None') return null;
  return raw.slice(0, 5);
}

function buildStations() {
  const raw = JSON.parse(readFileSync(join(RAW_DIR, 'stations.json'), 'utf8'));
  const seen = new Set();
  const stations = [];
  for (const feature of raw.features) {
    const p = feature.properties;
    // Junk/placeholder rows (e.g. "XX-BECE") carry no geometry; real stations do.
    if (!p.code || !p.name || !feature.geometry) continue;
    if (seen.has(p.code)) continue;
    seen.add(p.code);
    const [lon, lat] = feature.geometry.coordinates;
    stations.push({ code: p.code, name: p.name, state: p.state, zone: p.zone, lat, lon });
  }
    stations.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(join(OUT_DIR, 'stations.json'), JSON.stringify(stations));
  console.log(`stations: ${stations.length} written`);
  return new Set(stations.map((s) => s.code));
}

function buildSchedules(validStationCodes) {
  const raw = JSON.parse(readFileSync(join(RAW_DIR, 'schedules.json'), 'utf8'));

  const byTrain = new Map();
  for (const entry of raw) {
    if (!validStationCodes.has(entry.station_code)) continue;
    let train = byTrain.get(entry.train_number);
    if (!train) {
      train = { trainNumber: entry.train_number, trainName: entry.train_name, stops: [] };
      byTrain.set(entry.train_number, train);
    }
    const arrival = toHHMM(entry.arrival);
    const departure = toHHMM(entry.departure);
    if (arrival === null && departure === null) continue; // malformed stop, no usable time

    train.stops.push({
      stationCode: entry.station_code,
      arrival,
      departure,
      day: entry.day ?? 1,
    });
  }

  const trains = [];
  for (const train of byTrain.values()) {
    if (train.stops.length < 2) continue;

    // Reconstruct stop order chronologically: a train's clock only moves
    // forward, so sorting by (day, arrival-or-departure) recovers route order
    // even though the source data carries no explicit sequence number.
    train.stops.sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const at = a.arrival ?? a.departure;
      const bt = b.arrival ?? b.departure;
      return at.localeCompare(bt);
    });

    const minDay = train.stops[0].day;
    const stops = train.stops.map((s) => ({
      stationCode: s.stationCode,
      arrival: s.arrival,
      departure: s.departure,
      dayOffset: s.day - minDay,
    }));

    trains.push({ trainNumber: train.trainNumber, trainName: train.trainName, stops });
  }

  writeFileSync(join(OUT_DIR, 'schedules.json'), JSON.stringify(trains));
  console.log(`trains: ${trains.length} written`);
}

const validStationCodes = buildStations();
buildSchedules(validStationCodes);

import { getStations, findTrains, colorForDiff } from './trainService';

export async function fetchStations(query = '') {
  return getStations(query);
}

export async function fetchTrains({ from, to, targetTime, mode, radiusKm, fromRadiusKm }) {
  const trains = await findTrains({
    fromCode: from,
    toCode: to,
    targetTime,
    mode,
    radiusKm: radiusKm ? Number(radiusKm) : 0,
    fromRadiusKm: fromRadiusKm ? Number(fromRadiusKm) : 0,
  });
  return trains.map((t) => ({ ...t, color: colorForDiff(t.diffMinutes) }));
}

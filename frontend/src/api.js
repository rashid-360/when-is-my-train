const BASE_URL = 'http://localhost:4000/api';

export async function fetchStations(query = '') {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await fetch(`${BASE_URL}/stations${params}`);
  if (!res.ok) throw new Error('Failed to load stations');
  return res.json();
}

export async function fetchTrains({ from, to, targetTime, mode, radiusKm }) {
  const params = new URLSearchParams({ from, to, targetTime, mode });
  if (radiusKm) params.set('radiusKm', radiusKm);
  const res = await fetch(`${BASE_URL}/trains?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to load trains');
  }
  return res.json();
}

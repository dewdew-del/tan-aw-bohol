// Chance of rain from Open-Meteo (free, no key). Used by the home page and the map page.
import { rainSummary } from './lib.js';

const cache = new Map(); // "lat,lon" -> {at, hourly}
const manilaNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Manila' }).replace(' ', 'T');

export async function loadRain(p) {
  const key = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
  const hit = cache.get(key);
  // only the rough area (about 1 km) is sent, never the visitor's exact position
  if (!hit || Date.now() - hit.at > 30 * 60 * 1000) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&hourly=precipitation_probability&current=weather_code,temperature_2m,is_day&forecast_days=2&timezone=Asia%2FManila`;
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) }); // weak mobile data: don't hang forever
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      cache.set(key, { at: Date.now(), hourly: j.hourly, current: j.current });
    } catch {
      if (!hit) return null; // offline: fall back to the older forecast if we have one
    }
  }
  const { hourly, current } = cache.get(key);
  const sum = rainSummary(hourly, manilaNow());
  return sum && { ...sum, code: current?.weather_code, temp: current?.temperature_2m, isDay: current?.is_day !== 0 };
}


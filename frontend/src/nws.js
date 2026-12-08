// National Weather Service forecast for the courts (api.weather.gov: free, no key).
// The service sends each measure as time ranges like "2026-12-05T15:00:00+00:00/PT3H" in °C and km/h,
// so this expands them into one value per hour and converts to °F and mph.

export const LAT = 34.002206, LON = -118.489118;
const TZ = 'America/Los_Angeles';
const API = 'https://api.weather.gov';
// The grid cell that covers the courts. If NWS ever moves it, fetchNws falls back to a point lookup.
const GRID_URL = `${API}/gridpoints/LOX/146,44`;
const HOUR = 3600000;

// "PT3H" -> 3, "P1DT2H" -> 26, "P7DT12H" -> 180
export function hoursIn(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?)?$/.exec(iso);
  if (!m) throw new Error(`Unexpected NWS duration: ${iso}`);
  return Number(m[1] || 0) * 24 + Number(m[2] || 0);
}

// One value per hour (keyed by the hour's start in ms), from NWS's ranges.
// spread(value, hours) lets a range total, like 6 hours of rain, be split across its hours.
export function expand(series, spread = v => v) {
  const out = new Map();
  for (const { validTime, value } of series?.values ?? []) {
    if (value == null) continue;
    const [start, dur] = validTime.split('/');
    const hours = hoursIn(dur), t0 = Date.parse(start);
    for (let i = 0; i < hours; i++) out.set(t0 + i * HOUR, spread(value, hours));
  }
  return out;
}

const clock = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
function local(ms) {
  const p = Object.fromEntries(clock.formatToParts(ms).map(x => [x.type, x.value]));
  return [`${p.year}-${p.month}-${p.day}`, Number(p.hour)];
}

const round1 = x => Math.round(x * 10) / 10;
const round2 = x => Math.round(x * 100) / 100;
const orNull = (v, f) => (v == null ? null : f(v));

// A silent unit change at NWS would give wrong numbers, so fail loudly instead.
const UNITS = { temperature: 'wmoUnit:degC', windSpeed: 'wmoUnit:km_h-1', windGust: 'wmoUnit:km_h-1', quantitativePrecipitation: 'wmoUnit:mm' };
function checkUnits(props) {
  for (const [k, uom] of Object.entries(UNITS)) {
    if (props[k]?.uom !== uom) throw new Error(`NWS ${k} is in ${props[k]?.uom}, expected ${uom}`);
  }
}

// -> { 'YYYY-MM-DD': { 6: { temp, wind, gust, prob, rain, sky }, 7: {...}, ... } } in Pacific time.
// temp °F, wind and gust mph, prob % chance, sky % cloud cover, rain inches in that hour (a block's total spread evenly across its hours).
export function toHourly(props) {
  checkUnits(props);
  if (props.skyCover && props.skyCover.uom !== 'wmoUnit:percent') throw new Error(`NWS skyCover is in ${props.skyCover.uom}, expected wmoUnit:percent`);
  const temp = expand(props.temperature);
  const wind = expand(props.windSpeed);
  const gust = expand(props.windGust);
  const prob = expand(props.probabilityOfPrecipitation);
  const sky = expand(props.skyCover);
  const rain = expand(props.quantitativePrecipitation, (v, h) => v / h);
  const days = {};
  for (const t of temp.keys()) {   // temperature tells us which hours the forecast covers
    const [date, hour] = local(t);
    (days[date] ??= {})[hour] = {
      temp: round1(temp.get(t) * 9 / 5 + 32),
      wind: orNull(wind.get(t), v => round1(v / 1.609344)),
      gust: orNull(gust.get(t), v => round1(v / 1.609344)),
      prob: prob.get(t) ?? null,
      sky: sky.get(t) ?? null,
      rain: orNull(rain.get(t), v => round2(v / 25.4)),
    };
  }
  return days;
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`NWS answered ${r.status}`);
  return r.json();
}

// -> { updated: ISO time NWS last refreshed the forecast, days: toHourly(...) }
export async function fetchNws() {
  let grid;
  try {
    grid = await getJson(GRID_URL);
  } catch {
    const point = await getJson(`${API}/points/${LAT},${LON}`);
    grid = await getJson(point.properties.forecastGridData);
  }
  return { updated: grid.properties.updateTime, days: toHourly(grid.properties) };
}

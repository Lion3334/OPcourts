// What the Weather Details chart plots, and the scales it uses. Pure data and helpers, so they can be tested without a browser.
// `day` is one day of nws.js output: { 6: { temp, wind, gust, prob, rain }, 7: {...}, ... } in Pacific time.

export const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];   // 6a to 7p
export const TICK_HOURS = [6, 9, 12, 15, 18];

// Hours read like the court timelines: 7a, 12p, 5p.
export const hourLabel = h => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;

// The day's values for one measure, one slot per hour in HOURS, null where the forecast has nothing.
export const valuesFor = (day, key) => HOURS.map(h => day?.[h]?.[key] ?? null);

// A day is worth charting once the forecast covers a couple of its hours (today's early hours are already past).
export const hasForecast = day => valuesFor(day, 'temp').filter(v => v != null).length >= 2;

// Runs of consecutive hours that have a value, as [firstIndex, lastIndex] pairs, so lines can break at gaps.
export function runs(values) {
  const out = [];
  let start = null;
  values.forEach((v, i) => {
    if (v != null && start === null) start = i;
    if ((v == null || i === values.length - 1) && start !== null) {
      out.push([start, v == null ? i - 1 : i]);
      start = null;
    }
  });
  return out;
}

const present = vals => vals.filter(v => v != null);

export function tempDomain(vals) {
  const v = present(vals);
  return [Math.min(45, Math.floor((Math.min(...v) - 2) / 5) * 5), Math.ceil((Math.max(...v) + 2) / 5) * 5];
}

// Rainfall bars share gridlines with the 0-100% axis, so the right axis has four equal steps.
// The top is the smallest of these that fits the day's heaviest hour.
const RAIN_TOPS = [0.2, 0.4, 0.8, 1.6, 3.2];
export function rainTop(vals) {
  const peak = Math.max(0, ...present(vals));
  return RAIN_TOPS.find(t => peak <= t) ?? Math.ceil(peak / 0.4) * 0.4;
}

const trim = v => String(Math.round(v * 100) / 100);

// Each measure: the series it draws, its left axis, and any extras (shaded bands, a right axis).
export const MEASURES = {
  temp: {
    label: 'Temperature',
    series: [{ key: 'temp', name: 'Temp', color: 'var(--accent)', area: true, fmt: v => `${Math.round(v)}°F` }],
    domain: vals => tempDomain(vals),
    step: 5,
    tick: v => `${v}°`,
  },
  wind: {
    label: 'Wind',
    // Sustained first, then gusts. The axis stops at 25 mph: anything at or above it is drawn on the top line.
    series: [
      { key: 'wind', name: 'Sustained', color: 'var(--accent)', fmt: v => `${v.toFixed(1)} mph` },
      { key: 'gust', name: 'Gusts', color: 'var(--warn)', fmt: v => `${v.toFixed(1)} mph` },
    ],
    domain: () => [0, 25],
    step: 5,
    tick: v => (v >= 25 ? '≥25' : v),
    bands: [
      { from: 10, to: 15, label: 'Junk Ball', fill: 'var(--junk-fill)', color: 'var(--junk)' },
      { from: 15, to: Infinity, label: 'Unplayable', fill: 'var(--bad-fill)', color: 'var(--bad)', top: true },
    ],
  },
  rain: {
    label: 'Rain',
    series: [
      { key: 'prob', name: 'Chance', color: 'var(--accent)', fmt: v => `${Math.round(v)}%` },
      // NWS gives rain in 6-hour totals; nws.js spreads each evenly over its hours.
      { key: 'rain', name: 'Rainfall (in/hr)', short: 'Rainfall', color: 'var(--rainbar)', bar: true, fmt: v => `${v.toFixed(2)} in` },
    ],
    domain: () => [0, 100],
    step: 25,
    tick: v => `${v}%`,
    right: vals => ({ max: rainTop(vals), tick: trim }),
  },
};

// The one-glance summary beside "Weather Detail": the day's high and low (6a to 7p) and one condition.
// Rain beats wind, wind beats sky: rain if the chance reaches 40%; windy if gusts reach 15 mph (the Unplayable line);
// otherwise by average cloud cover: sunny under 25%, partly cloudy under 60%, cloudy above. Without cloud data there is no condition.
export const CONDITIONS = { sun: 'Sunny', partly: 'Partly cloudy', cloud: 'Cloudy', rain: 'Rain', wind: 'Windy' };
export function summarize(day) {
  const temps = present(valuesFor(day, 'temp'));
  if (temps.length < 2) return null;
  const peak = key => Math.max(-Infinity, ...present(valuesFor(day, key)));
  const sky = present(valuesFor(day, 'sky'));
  let cond = null;
  if (peak('prob') >= 40) cond = 'rain';
  else if (peak('gust') >= 15) cond = 'wind';
  else if (sky.length) {
    const avg = sky.reduce((a, b) => a + b, 0) / sky.length;
    cond = avg < 25 ? 'sun' : avg < 60 ? 'partly' : 'cloud';
  }
  return { hi: Math.round(Math.max(...temps)), lo: Math.round(Math.min(...temps)), cond };
}

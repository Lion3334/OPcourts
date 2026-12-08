// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hoursIn, expand, toHourly } from './nws.js';

const fixture = () => JSON.parse(readFileSync(new URL('./fixtures/nws-gridpoint-sample.json', import.meta.url), 'utf8')).properties;
const col = (day, key, from = 6, to = 19) => Array.from({ length: to - from + 1 }, (_, i) => day[from + i][key]);

test('durations become hours', () => {
  assert.equal(hoursIn('PT1H'), 1);
  assert.equal(hoursIn('PT22H'), 22);
  assert.equal(hoursIn('P1DT2H'), 26);
  assert.equal(hoursIn('P7DT12H'), 180);
  assert.equal(hoursIn('P1D'), 24);
  assert.throws(() => hoursIn('nonsense'));
});

test('ranges expand to one value per hour and skip nulls', () => {
  const m = expand({ values: [
    { validTime: '2026-12-05T15:00:00+00:00/PT3H', value: 7 },
    { validTime: '2026-12-05T18:00:00+00:00/PT2H', value: null },
  ] });
  assert.equal(m.size, 3);
  assert.equal(m.get(Date.parse('2026-12-05T17:00:00+00:00')), 7);
  assert.equal(m.has(Date.parse('2026-12-05T18:00:00+00:00')), false);
});

test('12/5 temperature, 6a to 7p Pacific, in °F', () => {
  const day = toHourly(fixture())['2026-12-05'];
  assert.deepEqual(col(day, 'temp'), [48, 48, 51, 57, 60, 63, 64, 65, 66, 66, 64, 63, 62, 59]);
});

test('12/5 sustained wind and gusts, 6a to 7p Pacific, in mph', () => {
  const day = toHourly(fixture())['2026-12-05'];
  assert.deepEqual(col(day, 'wind'), [10.4, 9.2, 9.2, 9.2, 8.1, 8.1, 8.1, 5.8, 5.8, 5.8, 5.8, 5.8, 5.8, 3.5]);
  assert.deepEqual(col(day, 'gust'), [12.7, 11.5, 11.5, 11.5, 9.2, 9.2, 9.2, 5.8, 5.8, 5.8, 5.8, 5.8, 5.8, 3.5]);
});

test('12/5 has no rain', () => {
  const day = toHourly(fixture())['2026-12-05'];
  assert.deepEqual(col(day, 'prob'), Array(14).fill(0));
  assert.deepEqual(col(day, 'rain'), Array(14).fill(0));
});

test('a 6-hour rain total is spread evenly over its hours, in inches', () => {
  const p = fixture();
  // 12 mm across 18:00Z to 00:00Z (10a to 4p Pacific) = 2 mm an hour
  p.quantitativePrecipitation.values[3].value = 12;
  const day = toHourly(p)['2026-12-05'];
  assert.equal(day[10].rain, 0.08);
  assert.equal(day[15].rain, 0.08);
  assert.equal(day[16].rain, 0);
});

test('hours land on the right Pacific day (PST is UTC-8)', () => {
  const days = toHourly(fixture());
  assert.equal(days['2026-12-04'][23].temp, 54);   // 07:00Z on 12/5 is 11 PM on 12/4 Pacific (12.2 °C)
  assert.equal(days['2026-12-05'][0].temp, 53);    // 08:00Z is midnight (11.7 °C)
  assert.equal(days['2026-12-05'][23].temp, 54);   // 07:00Z on 12/6 is 11 PM on 12/5
  assert.equal(days['2026-12-06'][0].temp, 54);    // 08:00Z on 12/6 is midnight, from the same two-hour range
});

test('a unit change at NWS is rejected, not guessed at', () => {
  const p = fixture();
  p.windSpeed.uom = 'wmoUnit:m_s-1';
  assert.throws(() => toHourly(p), /windSpeed/);
});

test('sky cover comes through as a percent, and is optional', () => {
  const props = fixture();
  assert.equal(toHourly(props)['2026-12-05'][12].sky, null);   // the trimmed sample has no cloud cover
  props.skyCover = { uom: 'wmoUnit:percent', values: [{ validTime: '2026-12-05T18:00:00+00:00/PT3H', value: 35 }] };
  const day = toHourly(props)['2026-12-05'];
  assert.deepEqual([day[10].sky, day[12].sky, day[13].sky], [35, 35, null]);   // 18:00Z is 10a Pacific
  props.skyCover.uom = 'wmoUnit:ratio';
  assert.throws(() => toHourly(props), /skyCover/);
});

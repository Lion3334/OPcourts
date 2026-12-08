import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOURS, hourLabel, valuesFor, hasForecast, runs, tempDomain, rainTop, MEASURES, summarize } from './weatherModel.js';

test('hours read like the court timelines', () => {
  assert.deepEqual([6, 7, 11, 12, 13, 17, 19].map(hourLabel), ['6a', '7a', '11a', '12p', '1p', '5p', '7p']);
  assert.equal(HOURS.length, 14);
});

test('values line up with the 6a to 7p hours and use null for gaps', () => {
  const day = { 6: { temp: 50 }, 8: { temp: 52 }, 19: { temp: 55 } };
  const v = valuesFor(day, 'temp');
  assert.equal(v.length, 14);
  assert.deepEqual([v[0], v[1], v[2], v[13]], [50, null, 52, 55]);
  assert.deepEqual(valuesFor(undefined, 'temp'), Array(14).fill(null));
});

test('a day needs at least two hours of forecast to be charted', () => {
  assert.equal(hasForecast(undefined), false);
  assert.equal(hasForecast({ 18: { temp: 60 } }), false);
  assert.equal(hasForecast({ 18: { temp: 60 }, 19: { temp: 58 } }), true);
});

test('runs split at gaps', () => {
  assert.deepEqual(runs([1, 2, 3]), [[0, 2]]);
  assert.deepEqual(runs([null, null, 5, 6, null, 7]), [[2, 3], [5, 5]]);
  assert.deepEqual(runs([null, null]), []);
  assert.deepEqual(runs([4, null, 4]), [[0, 0], [2, 2]]);
});

test('temperature axis steps by 5 and always includes 45', () => {
  assert.deepEqual(tempDomain([48, 66]), [45, 70]);
  assert.deepEqual(tempDomain([58, 75]), [45, 80]);
  assert.deepEqual(tempDomain([40, 52, null]), [35, 55]);
});

test('rain axis picks the smallest top that fits the heaviest hour', () => {
  assert.equal(rainTop([0, 0, null]), 0.2);
  assert.equal(rainTop([0.04, 0.2]), 0.2);
  assert.equal(rainTop([0.21]), 0.4);
  assert.equal(rainTop([0.7]), 0.8);
  assert.equal(rainTop([5]), 5.2);   // beyond the table: a multiple of 0.4, still four even steps
});

test('rain axis labels are short', () => {
  const { tick } = MEASURES.rain.right([]);
  assert.deepEqual([0.05, 0.1, 0.15, 0.2, 0.4].map(tick), ['0.05', '0.1', '0.15', '0.2', '0.4']);
});

test('wind plots sustained before gusts, on a fixed 0 to 25 axis', () => {
  const w = MEASURES.wind;
  assert.deepEqual(w.series.map(s => s.name), ['Sustained', 'Gusts']);
  assert.deepEqual(w.domain([99]), [0, 25]);
  assert.equal(w.tick(25), '≥25');
  assert.equal(w.tick(20), 20);
  assert.deepEqual(w.bands.map(b => b.label), ['Junk Ball', 'Unplayable']);
});

test('summary gives the day high and low, rounded', () => {
  const day = { 6: { temp: 48.4 }, 12: { temp: 65.6 }, 19: { temp: 60 } };
  assert.deepEqual(summarize(day), { hi: 66, lo: 48, cond: null });   // no cloud data, so no condition
  assert.equal(summarize({ 18: { temp: 60 } }), null);
  assert.equal(summarize(undefined), null);
});

test('summary condition: rain, then wind, then sky cover', () => {
  const mk = (extra, sky) => Object.fromEntries([6, 9, 12, 15].map(h => [h, { temp: 60, prob: 0, gust: 5, sky, ...extra(h) }]));
  assert.equal(summarize(mk(h => (h === 12 ? { prob: 40 } : {}), 10)).cond, 'rain');
  assert.equal(summarize(mk(h => (h === 12 ? { prob: 39 } : {}), 10)).cond, 'sun');
  assert.equal(summarize(mk(h => (h === 9 ? { gust: 15 } : {}), 10)).cond, 'wind');
  assert.equal(summarize(mk(h => (h === 9 ? { gust: 15, prob: 50 } : {}), 10)).cond, 'rain');   // rain wins over wind
  assert.equal(summarize(mk(() => ({}), 24)).cond, 'sun');
  assert.equal(summarize(mk(() => ({}), 25)).cond, 'partly');
  assert.equal(summarize(mk(() => ({}), 59)).cond, 'partly');
  assert.equal(summarize(mk(() => ({}), 60)).cond, 'cloud');
});

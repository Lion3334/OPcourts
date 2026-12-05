import { useState, useEffect, useRef } from 'react';
import { HOURS, TICK_HOURS, hourLabel, valuesFor, runs, MEASURES } from '../weatherModel';

const H = 132;                                   // chart height; the toggle column in index.css is placed against this
const MG = { l: 28, t: 8, b: 22 };               // left, top and bottom margins; the right one depends on the measure
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const PILL_H = 16;

// Width of a label in the chart's font, so each pill fits its text (a rough guess where there is no canvas, e.g. server-side).
let ctx;
function textWidth(t) {
  if (typeof document === 'undefined') return t.length * 6;
  ctx ??= document.createElement('canvas').getContext('2d');
  ctx.font = '600 10.5px "Noto Sans", system-ui, sans-serif';
  return ctx.measureText(t).width;
}

// Hourly chart for one measure. Hover (mouse) or tap and drag (touch) shows the exact values for an hour.
function WeatherChart({ measure, day }) {
  const def = MEASURES[measure];
  const box = useRef(null);
  const [W, setW] = useState(300);
  const [sel, setSel] = useState(null);

  // The chart has no width while its dropdown is closed; keep the last real one.
  useEffect(() => {
    const el = box.current;
    const read = () => el.clientWidth && setW(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => setSel(null), [measure, day]);

  // A tap outside the chart dismisses the tooltip.
  useEffect(() => {
    const away = e => { if (!box.current.contains(e.target)) setSel(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);

  const series = def.series.map(s => ({ ...s, v: valuesFor(day, s.key) }));
  const lines = series.filter(s => !s.bar);
  const bars = series.filter(s => s.bar);
  const R = def.right ? def.right(bars.flatMap(s => s.v)) : null;
  const m = { ...MG, r: R ? 38 : 10 };             // the right axis labels need room

  const [y0, y1] = def.domain(lines.flatMap(s => s.v));
  const x = i => m.l + (W - m.l - m.r) * i / (HOURS.length - 1);
  const y = v => m.t + (H - m.t - m.b) * (1 - (clamp(v, y0, y1) - y0) / (y1 - y0));
  const y2 = v => m.t + (H - m.t - m.b) * (1 - v / R.max);
  const plotW = W - m.l - m.r;
  const barW = Math.min(14, plotW / (HOURS.length - 1) * 0.62);

  const bands = (def.bands ?? []).filter(b => b.from < y1).map(b => ({ ...b, ceil: Math.min(b.to, y1) }));
  const gridCount = Math.round((y1 - y0) / def.step);
  const grid = Array.from({ length: gridCount + 1 }, (_, k) => y0 + k * def.step);

  const pick = e => {
    const r = box.current.getBoundingClientRect();
    const i = Math.round((e.clientX - r.left - m.l) / (plotW / (HOURS.length - 1)));
    setSel(clamp(i, 0, HOURS.length - 1));
  };
  const onKey = e => {
    if (e.key === 'ArrowRight') setSel(s => (s === null ? 0 : Math.min(HOURS.length - 1, s + 1)));
    else if (e.key === 'ArrowLeft') setSel(s => (s === null ? 0 : Math.max(0, s - 1)));
    else if (e.key === 'Escape') setSel(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="wx-plot">
      <div
        className="wx-chart"
        ref={box}
        tabIndex={0}
        role="img"
        aria-label={`Hourly ${def.label.toLowerCase()} forecast. Use the left and right arrow keys to move between hours.`}
        onPointerDown={pick}
        onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setSel(null); }}
        onKeyDown={onKey}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {bands.map(b => (
            <rect key={b.label} x={m.l} y={y(b.ceil)} width={plotW} height={y(b.from) - y(b.ceil)} fill={b.fill} />
          ))}

          {grid.map(v => (
            <g key={v}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={m.l - 6} y={y(v) + 3.5} textAnchor="end" fontSize="11" fill="var(--muted)">{def.tick(v)}</text>
              {R && <text x={W - m.r + 6} y={y(v) + 3.5} fontSize="11" fill="var(--rainbar)">{R.tick(R.max * (v - y0) / (y1 - y0))}</text>}
            </g>
          ))}
          {TICK_HOURS.map(h => (
            <text key={h} x={x(HOURS.indexOf(h))} y={H - 5} textAnchor="middle" fontSize="11" fill="var(--muted)">{hourLabel(h)}</text>
          ))}

          {bars.map(s => s.v.map((v, i) => v == null ? null : (
            <rect key={s.key + i} x={x(i) - barW / 2} y={y2(v)} width={barW} height={Math.max(0, y2(0) - y2(v))} rx="2" fill={s.color} opacity={i === sel ? 0.9 : 0.5} />
          )))}

          {lines.map(s => runs(s.v).map(([a, b]) => {
            const pts = [];
            for (let i = a; i <= b; i++) pts.push(`${x(i)},${y(s.v[i])}`);
            return (
              <g key={s.key + a}>
                {s.area && <path d={`M${x(a)},${y(y0)} L${pts.join(' L')} L${x(b)},${y(y0)} Z`} fill={s.color} opacity=".13" />}
                <polyline points={pts.join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
              </g>
            );
          }))}

          {/* Band labels sit on top as small pills, so the lines pass behind them. */}
          {bands.map(b => {
            const pw = textWidth(b.label) + 14;
            const px = W - m.r - 4 - pw;
            const cy = b.top ? y(b.ceil) + 3 + PILL_H / 2 : (y(b.ceil) + y(b.from)) / 2;
            return (
              <g key={b.label}>
                <rect x={px} y={cy - PILL_H / 2} width={pw} height={PILL_H} rx={PILL_H / 2} fill="var(--card)" stroke="var(--line)" />
                <text x={px + pw / 2} y={cy + 3.7} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={b.color}>{b.label}</text>
              </g>
            );
          })}

          {sel !== null && (
            <g>
              <line x1={x(sel)} x2={x(sel)} y1={m.t} y2={H - m.b} stroke="var(--fg)" opacity=".5" />
              {lines.map(s => s.v[sel] == null ? null : (
                <circle key={s.key} cx={x(sel)} cy={y(s.v[sel])} r="4.5" fill="var(--card)" stroke={s.color} strokeWidth="2.2" />
              ))}
            </g>
          )}
        </svg>
      </div>

      {sel !== null && (
        <div className="wx-tip" role="status" style={x(sel) < W / 2 ? { left: x(sel) + 12 } : { right: W - x(sel) + 12 }}>
          <div className="wx-tip-h">{hourLabel(HOURS[sel])}</div>
          {series.map(s => (
            <div className="wx-tip-r" key={s.key}>
              <i style={{ background: s.color }} />
              {series.length > 1 ? (s.short ?? s.name) : ''}
              <b>{s.v[sel] == null ? '–' : s.fmt(s.v[sel])}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default WeatherChart;

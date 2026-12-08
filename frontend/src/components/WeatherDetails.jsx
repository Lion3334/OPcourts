import { useState } from 'react';
import { track } from '@vercel/analytics';
import WeatherChart from './WeatherChart';
import ConditionIcon from './ConditionIcon';
import { MEASURES, hasForecast, summarize, CONDITIONS } from '../weatherModel';

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const ICONS = {
  temp: <Icon><path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" /><path d="M12 9v7" /></Icon>,
  wind: <Icon><path d="M3 9h10.5a2.5 2.5 0 1 0-2.4-3.2" /><path d="M3 14h14a2.5 2.5 0 1 1-2.4 3.2" /><path d="M3 19h6" /></Icon>,
  rain: <Icon><path d="M7 15.5h9.5a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 7.4 9.2 3.2 3.2 0 0 0 7 15.5z" /><path d="M8.5 18.5l-.9 2M12.5 18.5l-.9 2M16.5 18.5l-.9 2" /></Icon>,
};

// Counts (Vercel Analytics, no cookies): weather_opened when the dropdown opens, weather_temp / weather_wind / weather_rain when a type is picked.
// "Weather Details" dropdown (closed by default) holding the hourly chart for the selected day.
// forecast: null while loading, 'error' if NWS couldn't be reached, else { days } from nws.js.
function WeatherDetails({ forecast, day }) {
  const [measure, setMeasure] = useState('temp');

  if (forecast === 'error') return null;                              // no forecast is better than a broken box
  if (!forecast) return <div className="wxd-hold" aria-hidden="true" />;   // keeps the courts from jumping when it arrives

  const dayData = forecast.days[day];
  const ok = hasForecast(dayData);
  const sum = summarize(dayData);
  const def = MEASURES[measure];
  const legend = def.series.filter(s => !s.hidden);

  return (
    <details className="wxd" onToggle={e => e.currentTarget.open && track('weather_opened')}>
      <summary aria-label={sum ? `Weather Detail. ${sum.cond ? CONDITIONS[sum.cond] + ', ' : ''}high ${sum.hi}, low ${sum.lo}` : 'Weather Detail'}>
        {sum && (
          <>
            <span className="wxd-sum" aria-hidden="true">
              {sum.cond && <ConditionIcon cond={sum.cond} />}
              <span>H {sum.hi}°</span>
              <span className="lo">L {sum.lo}°</span>
            </span>
            <span className="wxd-sep" aria-hidden="true" />
          </>
        )}
        <span className="wxd-lbl">
          Weather Detail
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" /></svg>
        </span>
      </summary>

      {ok ? (
        <div className="wx-wrap">
          <div className="wx-rail" role="radiogroup" aria-label="Weather measure">
            {Object.entries(MEASURES).map(([key, m]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={key === measure}
                aria-label={m.label}
                title={m.label}
                onClick={() => { if (key !== measure) track(`weather_${key}`); setMeasure(key); }}
              >
                {ICONS[key]}
              </button>
            ))}
          </div>
          <div className="wx-card">
            <div className="wx-legend">
              {legend.length > 1 && legend.map(s => (
                <span key={s.key}><em className={s.bar ? 'bar' : ''} style={{ background: s.color }} />{s.name}</span>
              ))}
            </div>
            <WeatherChart measure={measure} day={dayData} />
          </div>
        </div>
      ) : (
        <p className="wx-none">No forecast yet for this day. The National Weather Service forecasts about a week ahead.</p>
      )}
    </details>
  );
}

export default WeatherDetails;

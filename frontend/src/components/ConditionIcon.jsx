import { CONDITIONS } from '../weatherModel';

// Flat color icons for the day summary. Colors come from the :root tokens (--sun, --cl and so on).
const CLOUD = 'M7 17.5h10a3.6 3.6 0 0 0 .6-7.15A5.2 5.2 0 0 0 7.6 9.9 3.8 3.8 0 0 0 7 17.5z';
const SHAPES = {
  sun: <><circle className="wi-sun" cx="12" cy="12" r="4.2" /><path className="wi-ray" d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" /></>,
  partly: <><circle className="wi-sun" cx="8.2" cy="8.2" r="3.2" /><path className="wi-ray" d="M8.2 2v1.4M2 8.2h1.4M3.8 3.8l1 1M12.6 3.8l-1 1" /><path className="wi-cl" d="M8.5 19.5h9a3.3 3.3 0 0 0 .5-6.6 4.7 4.7 0 0 0-9-.9 3.8 3.8 0 0 0-.5 7.5z" /></>,
  cloud: <path className="wi-cl" d={CLOUD} />,
  rain: <><path className="wi-cl" d="M7 14.5h10a3.6 3.6 0 0 0 .6-7.15A5.2 5.2 0 0 0 7.6 6.9 3.8 3.8 0 0 0 7 14.5z" /><path className="wi-drop" d="M8.5 17.5l-.9 2.4M12.5 17.5l-.9 2.4M16.5 17.5l-.9 2.4" /></>,
  wind: <path className="wi-wd" d="M3 9h10.5a2.5 2.5 0 1 0-2.4-3.2M3 14h14a2.5 2.5 0 1 1-2.4 3.2M3 19h6" />,
};

function ConditionIcon({ cond }) {
  return <svg className="wi" viewBox="0 0 24 24" aria-hidden="true"><title>{CONDITIONS[cond]}</title>{SHAPES[cond]}</svg>;
}

export default ConditionIcon;

# OP Court Availability

Public site showing reservations for the 24 Ocean Park beach volleyball courts (Santa Monica), 2 weeks out.
Live: https://opcourts.vercel.app · Repo: `Lion3334/OPcourts` (public) · Unrelated to the eBay projects in `~/ClaudeCode`.

## Current status (2026-11-21)
- Live and working. Shipped this session (PRs #1 and #2, merged to `main`): phone-only "Scan to Share" QR code, shorter header with a relative "Last updated", one-line date picker, `?date=` share links, Vercel Analytics, and a "moved" message on the old GitHub Pages site. The user checked on their phone that the page loads and the date picker works, and said it looks good.
- Data: `scraper/index.js` (Node 20, no dependencies) calls the city's ActiveNet REST endpoint once per court for 14 days and writes `frontend/public/data/courts.json` (open ranges per court/date). See `docs/AVAILABILITY_API.md`.
- Automation: `.github/workflows/update-and-deploy.yml` fetches data at 11:00 and 01:00 UTC (4am/6pm PDT; 3am/5pm in winter), and commits `courts.json` if it changed. It no longer builds or deploys: the site moved from GitHub Pages to Vercel in November 2026, and the Pages steps and `retry-failed-update.yml` (which only retried the Pages publish) were removed. Also runs on pushes touching `scraper/` or the workflow. Scheduled runs often start 4–8 hours late; the user is OK with that for now.
- Frontend: React + Vite (`frontend/`), plain CSS. `vite.config.js` sets `base` to `/` on Vercel (it sets `VERCEL` during builds) and `/OPcourts/` everywhere else (a leftover from GitHub Pages; harmless, so local `npm run dev` lives at `/OPcourts/`).
- Vercel: the project's Root Directory is `frontend` (Vite is auto-detected; build `npm run build`, output `dist`). Vercel redeploys on every push to `main`, including the workflow's data commits, which is why those no longer say `[skip ci]` (Vercel skips commits that do). Live at https://opcourts.vercel.app. The old GitHub Pages site (lion3334.github.io/OPcourts) shows only a "moved" message linking to Vercel (`github-pages/index.html`, published by `.github/workflows/moved-notice.yml`); keep Pages turned on so the message stays up.
- Analytics: `@vercel/analytics` (the `<Analytics />` component in `frontend/src/main.jsx`) counts page views and visitors, with no cookies. Switched on in the Vercel dashboard (confirmed 2026-11-21); only runs on the deployed site, not local dev.

## UI (locked — every detail chosen by the user; ask before changing)
- Hand-written CSS in `frontend/src/index.css` on the `:root` tokens (sand palette). No Tailwind or daisyUI; never create tailwind.config.js.
- Font: Noto Sans everywhere (Google Fonts link in `frontend/index.html`).
- Header: "OP Court Availability" and italic "Last updated: [x] ago" (`ago` in `availability.js`: mins, hours, days up to 7, then "A long time ago"; refreshes every minute). Centered on desktop. On phones (440px and under) it is left-aligned, title on two lines, with the share QR code on the right.
- Share QR code (`components/Share.jsx`): phones only, never on desktop. Opens https://opcourts.vercel.app, labeled "Scan to Share"; the title's top lines up with the code's top. Tapping it opens a large version. The code is a fixed SVG path, so regenerate it if the address changes.
- Date picker: a pill with ◀ ▶ day arrows showing "Saturday 11/21" on one line (an invisible native `<input type="date">` sits on top, so tapping opens the device's picker). No separate date heading below it. Picking a day other than today puts `?date=YYYY-MM-DD` in the address (with `replaceState`, so no extra Back entries or analytics views) so the phone's share button sends that day; links to past or invalid dates open the base page. The QR code always opens the base page. Dates past the 14-day window show a "check the city's site" message with a portal link.
- Section headings "North Courts" / "South Courts". Always 3 across; North 16-15 / 14-13-12 / 11-10-9 / 8-7-6 / 5-4-3 / 2-1, South H-G / F-E-D / C-B-A; rows of two centered; all cards on a day share one height.
- Card: small "Available" (green) / "Reserved" label, green check or yellow caution-triangle icon, `#N` number (21px, 18px on phones), reserved times listed (open times never shown; "All day" when fully booked), and a 7am–5pm timeline (raised during reservations; courts open at 8, so 7–8am just reads flat) with 7am/12pm/5pm tick labels.
- Weather Detail (`components/WeatherDetails.jsx`, `WeatherChart.jsx`; scales and bands in `weatherModel.js`), a plain-text dropdown below the date picker, closed by default and not remembered between visits. Its row starts with a one-glance day summary: a flat-color condition icon (`ConditionIcon.jsx`) and "H 66° L 48°" (6a–7p high and low), then a divider and the label, all one tap target. Condition (`summarize` in `weatherModel.js`): Rain if chance reaches 40%; else Windy if gusts reach 15 mph; else by average cloud cover (under 25% Sunny, under 60% Partly cloudy, else Cloudy). No cloud data means no icon; days the forecast doesn't reach show just the label. Mockup: https://claude.ai/artifact/FHsLMxvjSrtde6vY5kqgWh. Open, it shows one hourly chart (6a–7p, hours labeled 7a/12p/5p like the court timelines) with three round icon toggles hanging outside the card on its left: thermometer (temperature), wind, cloud (rain). Hover (mouse) or tap/drag (touch) shows a tooltip with the exact values for that hour. Wind plots Sustained then Gusts on a fixed 0–25 mph axis (top label "≥25"; higher values sit on the top line), with a shaded 10–15 mph "Junk Ball" band (yellow) and 15+ "Unplayable" band (red, label just under the top line). The two labels are drawn last as small card-colored pills with a thin border, so chart lines pass behind them. Rain plots chance (line, left axis %) and rainfall (bars, right axis inches per hour, sharing the same gridlines). No tags, banners or thresholds beyond those two wind bands; the old Windy/Rain/Cold tags are gone. Hidden if the forecast can't load; dates the forecast doesn't reach (about 7 days) show "No forecast yet".
- Forecast data (`nws.js`): National Weather Service (api.weather.gov, free, no key, works straight from the browser) grid cell LOX 146,44, which covers the courts. Open-Meteo was dropped because its wind was far windier than the NWS's for the same morning. NWS sends °C and km/h as time ranges, which `nws.js` expands to hourly °F/mph/inches in Pacific time (wind comes in 3–6 hour blocks; each 6-hour rain total is spread evenly over its hours). It throws if NWS changes units. Tested against a trimmed real forecast: `npm test` in `frontend/`.
- Reserved time = gaps between the city's open ranges, within that side's hours that day (earliest start to latest end across its courts). South closes at 7pm and North at 9pm, so the closing time isn't counted as a reservation.
- Holiday layer (`frontend/src/holiday.js`, plus snow and lights in `scene.js`; shown Dec 1 – Jan 6, or any time with `?holiday` in the address): pixel-art snowfall, snow piled on the top edge of any court card with no card directly above it (so lower cards stay clean), snow on palms, towers, Perry's roof and umbrellas, twinkling Christmas lights on palms, and a Santa sleigh with three reindeer that flies across 5 seconds after load or at the first tap on the date picker or Weather Details. A visitor who saw Santa in the last 10 minutes skips that and gets him 1–2 minutes later; after a flight, no more often than every 1.5–3 minutes. Reduce-motion visitors get no falling snow or Santa. On phones (no room for the palm strip) two palms stand to the right of #15 and #1, mirroring the towers. Mockup artifact: https://claude.ai/artifact/8pSHwiKUm9uF91G99KozfB.
- Background (`frontend/src/scene.js`, canvas, scrolls with the page), west to east: ocean and animated surf, sand, sky-blue lifeguard towers (stairs toward the water) in the gaps left of #16 and #2, palms, a narrow running path, a light-gray bike path (white lines, green bike-lane icons, animated walkers/bikers/dog walkers; northbound on the right half, southbound on the left), grass, and Perry's Cafe (vertical "PERRY'S" sign on its left edge, red umbrellas) beside courts #14–#11. Landmarks are positioned from the `[data-court]` cells, so keep that attribute.
- Phones: art pixels are 2px under 1000px wide (4px above); the right strip is at least 44px so the bike icons always show; Perry's peeks in from the right edge.

## Decisions (don't re-litigate)
- Read availability from the city's REST API, not by scraping the web page with a browser.
- Hosted on Vercel (free tier), deploying from `main`. The repo stays public. GitHub Pages was dropped in favor of Vercel.
- 14-day window; data updates twice a day.
- Design workflow: show mockups first and port to the real site only when the user approves. Mockup artifacts: original redesign https://claude.ai/artifact/KQBRYBz3GStcd9PvsKVCD8, QR code and header https://claude.ai/artifact/TExbmvrbuun4ibEbHJVPb4. Real screenshots of a throwaway copy of the site, at phone width, worked well.
- Optimize for phones first; that is how nearly everyone uses the site.
- The QR code is phone-only and always opens the base page. The old GitHub page shows a message with a button and does not redirect.

## Open items
- On desktop the tall vertical Perry's sign leaves room for only one row of umbrellas (offered to tighten the sign or switch back to a horizontal sign on wide screens; no answer).
- GitHub Actions warns that its standard actions use deprecated Node 20. Nothing is broken.
- `README.md` is out of date (says 28 days ahead and hosted on GitHub Pages).
- On 320px-wide phones the court cards and the weather chart are cramped (older than this session's work).
- Nobody has confirmed the date links with an iPhone's real share button (tested in headless Chrome only).

## Tried and dropped
- Playwright browser scraper: never produced real data (all slots "unknown"); replaced by the REST endpoint.
- daisyUI 5 + Tailwind 4 (dark, then nord theme): user hated how generic it looked; removed.
- Hourly slot chips, day-button strip date picker, yellow/red two-color reserved scheme, solid-gray and black reserved fills, dark theme: all rejected during review.
- Fonts: Handjet (user: "yuck"), DM Sans/JetBrains Mono. Noto Sans won.
- "Pacific Ocean" / "Park" labels in the scene; towers along the shoreline (moved beside the cards).

- QR code beside the date picker, and a Share button with no visible code: mocked up and rejected in favor of beside the title. The "Check availability up to 2 weeks" subtitle and an absolute "Last Update: mm/dd h:mm" were dropped too.

## Key context
- Keep automated checks of the live site light. A burst of headless-Chrome and curl requests on 2026-11-21 set off Vercel's Security Checkpoint (403 for automated requests, even from another network). Test on a local build, and confirm deploys with `gh api repos/Lion3334/OPcourts/commits/main/status`.
- The `github-pages` environment only accepts deploys from `main`, so changes to the moved notice can't be tested before merging.
- Browsers can't reword a native date box, which is why the date label sits under an invisible one.
- The city API is anonymous (no login or key). One request returns up to ~6 weeks for one court. Facility IDs are in `scraper/index.js`.
- Courts are "not reservable online"; booking goes through Santa Monica rec staff. The note saying so was removed from the page at the user's request.
- Headless Chrome won't render narrower than ~500px from `--window-size`. To check real phone widths, use DevTools `Emulation.setDeviceMetricsOverride` (or a 390px-wide iframe). The user's phone is roughly 414px wide; also check 375 and 393.
- The user is non-technical. Explain commands in plain English, and confirm before outward-facing steps (pushing, changing repo visibility).

# Jarvis

Isaac's personal dashboard. The page is public, but every bit of personal data is encrypted with the Jarvis password, so the site shows nothing readable without it.

## How it runs
- **Website:** GitHub Pages serves `index.html`.
- **Every 15 minutes:** `.github/workflows/refresh.yml` runs `scripts/build-data.mjs`, which pulls Schoology, sports scores and weather, encrypts the result and commits `data.enc.json`.
- **Secrets** (Settings → Secrets and variables → Actions): `JARVIS_PASS` (the Jarvis password) and `SCHOOLOGY_ICAL` (the Schoology calendar link). Never put these in a file.

## Run it by hand
Actions tab → **Refresh Jarvis data** → **Run workflow**.

## Live sources
| Section | Source | Status |
|---|---|---|
| School | Schoology calendar feed | live |
| Sports | ESPN public scoreboards | live |
| Weather | Open-Meteo | live |
| Money, Gym, War Rooms, Inbox, Active Threads | — | sample data until connected |

# Jarvis brain run (for the scheduled Claude task)

Runs 6:15 AM, 3:00 PM and 9:30 PM Eastern. Reads things the GitHub robot can't reach,
locks them with `bridge-public.pem`, and pushes `bridge.enc.json`. The robot unlocks it
with the BRIDGE_PRIVATE_KEY secret and folds it into Jarvis on its next refresh.

## Rules
- Never send emails, messages or notifications. Never spend money. Never accept or decline invites.
- Never use Rick's connectors (Gmail, Calendar, Notion, Basecamp, Buckeye tools).
- Never commit or print plain data. Only `bridge.enc.json` (locked) gets committed.
- Work in a temp folder outside the repo for the plain files, then delete them.

## Steps
1. Gym (Bergman Built): artifact slug `e78ce023-f441-4f65-97f1-0dcdd3a054bf`.
   - `db_whoami` for the user id, then `db_list` collection `data/users/<id>`.
   - Keep only docs `core`, `body` and any `log-YYYY-MM` for this month and the 2 months before.
     For each, save `{ "id": <doc id>, "data": <doc data> }` into a JSON array file (temp folder).
   - `node scripts/gym-summary.mjs <docs.json> <gym.json>`
2. Build `{ "at": <ISO time>, "gym": <gym.json contents> }` in the temp folder.
3. `node scripts/bridge.mjs encrypt <that file>` from the repo root (writes `bridge.enc.json`).
4. Commit only `bridge.enc.json` with message `brain: refresh` and push to `main`
   (pull --rebase first if the push is rejected). Delete the temp folder.
5. Finish with one line: what was updated (counts only). If Bergman Built couldn't be read, say why.

# Game scout run (Active Threads)

Runs Sunday and Wednesday at 7:40 PM Eastern. Finds the best games for Isaac to shoot over the next 8 days
and pushes them locked in `bridge-scout.enc.json`. Same Rules as above. Research with WebSearch/WebFetch only
(MaxPreps, OHSAA, news sites, school athletics pages). Never sign into anything.

## What counts as a great game (rank highest first)
- Two ranked teams (MaxPreps Ohio / state polls), rivalries, showcases, tournaments, playoffs.
- Bishop Watterson games (his school) always make the list.
- D1 recruits or well-known players on the floor/ice/mat (bigger reach for posts).
- Any distance is fine, but note the drive time from Columbus.
- Sports this winter: HS boys basketball, HS girls basketball, HS hockey, HS wrestling, plus Ohio State
  basketball/hockey, Cavs and Blue Jackets games (tag those "Needs credential").

## Steps
1. Research games from today through 8 days out. Aim for 6-9 games, best first.
2. Write JSON to a temp file:
   `{ "at": <ISO now>, "scout": { "at": <ISO now>, "note": <one short sentence, optional>, "games": [ {
     "date": "YYYY-MM-DD", "when": "Fri 7:00 PM", "sport": "HS boys basketball",
     "title": "Team A vs Team B", "where": "City (35 min)", "why": "short reason, 12 words max",
     "tag": "Top pick" | "Good" | "Needs credential", "link": "https://... (optional)" } ] } }`
   Only facts you found; if a time is unknown write the date like "Sat, time TBA".
3. `node scripts/bridge.mjs encrypt <that file> bridge-scout.enc.json`
4. Commit only `bridge-scout.enc.json` (message `brain: game scout`), pull --rebase if needed, push to `main`.
5. Finish with one line: how many games were found.

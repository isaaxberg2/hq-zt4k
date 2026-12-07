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

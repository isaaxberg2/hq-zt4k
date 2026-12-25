// Opens signing.enc.json with the same lock box the Jarvis robot uses. The key itself is never in the repo.
import fs from 'node:fs';
import { decryptBridge } from '../scripts/bridge.mjs';
const s = decryptBridge(JSON.parse(fs.readFileSync('signing.enc.json', 'utf8')), (process.env.BRIDGE_PRIVATE_KEY || '').replace(/\\n/g, '\n'));
const file = process.env.RUNNER_TEMP + '/eyes.jks';
fs.writeFileSync(file, Buffer.from(s.jks, 'base64'), { mode: 0o600 });
console.log('::add-mask::' + s.pass);
fs.appendFileSync(process.env.GITHUB_ENV, `EYES_KEYSTORE=${file}\nEYES_STORE_PASS=${s.pass}\n`);

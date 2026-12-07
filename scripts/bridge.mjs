// Bridge: lets the Claude "brain" run hand data to the GitHub robot without knowing the Jarvis password.
// Encrypt with the public key in this repo; only the GitHub secret BRIDGE_PRIVATE_KEY can open it.
// Usage (brain run):  node scripts/bridge.mjs encrypt <summary.json> [bridge-scout.enc.json]   -> default bridge.enc.json
import fs from 'node:fs';
import crypto from 'node:crypto';

export function encryptBridge(obj, publicPem) {
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final(), c.getAuthTag()]);
  const ek = crypto.publicEncrypt({ key: publicPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
  return { v: 1, at: new Date().toISOString(), ek: ek.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
}
export function decryptBridge(f, privatePem) {
  const key = crypto.privateDecrypt({ key: privatePem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(f.ek, 'base64'));
  const buf = Buffer.from(f.ct, 'base64'), tag = buf.subarray(buf.length - 16), body = buf.subarray(0, buf.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(f.iv, 'base64'));
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString('utf8'));
}
if (process.argv[2] === 'encrypt') {
  const obj = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const outFile = process.argv[4] || 'bridge.enc.json';
  if (!/^bridge[a-z-]*\.enc\.json$/.test(outFile)) throw new Error('output must be bridge*.enc.json');
  fs.writeFileSync(outFile, JSON.stringify(encryptBridge(obj, fs.readFileSync('bridge-public.pem', 'utf8'))));
  console.log('Wrote ' + outFile);
}

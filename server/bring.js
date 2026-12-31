// Fetches a model or a picture for import_model, as a browser may not read most of them itself. Only from the public internet: this machine may have
// neighbours that nobody outside should reach, so the address is looked up here, checked, and the connection goes to exactly that address.
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import https from 'node:https';
const MOST = 8e6, no = t => { throw new Error(t); };
const inner = new BlockList(); for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) inner.addSubnet(a, n, 'ipv4');
const world = new BlockList(); world.addSubnet('2000::', 3, 'ipv6'); for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]) inner.addSubnet(a, n, 'ipv6'); // of IPv6 only what is given out to the public, without the tunnels
export const open = ip => isIP(ip) === 4 ? !inner.check(ip, 'ipv4') : isIP(ip) === 6 && world.check(ip, 'ipv6') && !inner.check(ip, 'ipv6');
const KNOWN = [/^glTF/, /^\x89PNG/, /^\xff\xd8\xff/, /^RIFF[^]{4}WEBP/];

function get(url, ip) {
  return new Promise((ok, bad) => {
    const q = https.get({ host: ip, servername: isIP(url.hostname) ? undefined : url.hostname, path: url.pathname + url.search, headers: { Host: url.host, Accept: 'model/gltf-binary,image/*,*/*', 'User-Agent': 'Wyrdwood' }, timeout: 20000, agent: false }, r => {
      if (r.statusCode > 299 && r.statusCode < 400 && r.headers.location) { r.destroy(); return ok({ to: r.headers.location }); } if (r.statusCode !== 200) { r.destroy(); return bad(new Error(`This address answered with ${r.statusCode}.`)); }
      const l = []; let n = 0; r.on('data', c => { n += c.length; if (n > MOST) { r.destroy(); bad(new Error('This file is too large. The most is 8 MB.')); } else l.push(c); }); r.on('end', () => ok({ file: Buffer.concat(l) })); r.on('error', () => bad(new Error('The file broke off half way.')));
    }); q.on('timeout', () => q.destroy()); q.on('error', () => bad(new Error('This address cannot be reached.'))); setTimeout(() => { q.destroy(); bad(new Error('This address is too slow.')); }, 45000).unref();
  });
}
/** The file at this address, as base64. */
export async function bring(address) {
  let u; try { u = new URL(address); } catch { no('This is not a web address.'); }
  for (let i = 0; i < 5; i++) {
    if (u.protocol !== 'https:' || u.port || u.username) no('Only plain https addresses can be fetched.'); const host = u.hostname.replace(/^\[|\]$/g, ''), l = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []); if (!l.length) no('This address cannot be reached.'); if (!l.every(q => open(q.address))) no('This address is not on the public internet.');
    const r = await get(u, (l.find(q => q.family === 4) || l[0]).address); if (r.to) { try { u = new URL(r.to, u); } catch { no('This address cannot be reached.'); } continue; } const head = r.file.subarray(0, 12).toString('latin1'); if (!KNOWN.some(k => k.test(head))) no('This is not a .glb file or a PNG, JPG or WebP picture.'); return r.file.toString('base64');
  } no('This address leads on and on.');
}

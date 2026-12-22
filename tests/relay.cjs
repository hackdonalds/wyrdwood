// tiny in-memory relay for tests
const {WebSocketServer}=require('ws');const s=new WebSocketServer({port:+process.env.RELAY||7777});const store=new Map();const subs=new Set();
const ok=(f,e)=>(!f.kinds||f.kinds.includes(e.kind))&&(!f.authors||f.authors.includes(e.pubkey))&&(!f['#d']||e.tags.some(t=>t[0]=='d'&&f['#d'].includes(t[1])));
s.on('connection',c=>{c.on('message',m=>{const a=JSON.parse(m);if(a[0]=='REQ'){subs.add({c,id:a[1],f:a[2]});for(const e of store.values())if(ok(a[2],e))c.send(JSON.stringify(['EVENT',a[1],e]))}else if(a[0]=='EVENT'){const e=a[1];if(e.kind==30078)store.set(e.pubkey+e.tags[0][1],e);c.send(JSON.stringify(['OK',e.id,true,'']));for(const q of subs)if(q.c.readyState==1&&ok(q.f,e))q.c.send(JSON.stringify(['EVENT',q.id,e]))}})});

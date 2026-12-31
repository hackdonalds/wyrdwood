// Light on the phone: how often a picture is drawn, what is drawn again for it, how the camera runs out, and what a first visit fetches.
const{chromium}=require('playwright'),fs=require('fs'),path=require('path');let bad=0;const ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,v?'':typeof x==='string'?x:JSON.stringify(x))};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),c=await b.newContext({viewport:{width:390,height:760},hasTouch:true,isMobile:true}),got=[];
const p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>{bad++;console.log('ERR',e.stack)});p.on('request',r=>got.push(r.url().split('/').pop()));
await p.goto('http://localhost:'+(process.env.PORT||8000)+'/?debug',{timeout:60000});await p.waitForFunction(()=>window.__lh?.stage.ready,null,{timeout:40000});await p.waitForFunction(()=>!document.getElementById('splash'));
ck('the AI agent, the maps and the QR code wait until they are wanted',!got.some(n=>/^(agent|maps|qrcode)-/.test(n)),got.filter(n=>/\.js/.test(n)));
const r=await p.evaluate(()=>{const s=__lh.stage,o=s.orbit,R={};s.gov=null;s.r.setAnimationLoop(null);let T=performance.now()+1000,n=0,casts=0;performance.now=()=>T;const d=s.lens.draw;s.lens.draw=()=>{n++;return false};s.ao.draw=()=>{};const go=(hz,sec,f)=>{n=0;const c0=s.casts||0;for(let i=0;i<hz*sec;i++){T+=1000/hz;f?.();s.step(T)}casts=(s.casts||0)-c0;return n/sec};
__lh.setSky({m:0,run:0,h:15,wx:'clear'});s.poke();go(120,3);const turn=()=>{s.poke();o.yaw+=.004;s.moveCam()};R.fast=go(120,2,turn);R.at60=(go(60,1),go(60,2,turn));R.idle=(go(60,2),go(60,2));T+=31000;R.quiet=(go(60,1),go(60,4));s.poke();R.back=go(60,2);
// minis walk: what stands still is not drawn into the shadow again
let still=0;const fake=s.lens.draw;s.lens.draw=d;s.r.setPixelRatio(.1);const all=[...s.ents.values()].map(e=>e.a).filter(Boolean),was=all[0].onBeforeShadow;for(const m of all)m.onBeforeShadow=()=>{still++};s.shadow();go(60,.2);R.once=still;still=0;for(let i=0;i<30;i++){s.shade();T+=1000/60;s.step(T)}R.again=still;s.shadow();T+=1000/60;s.step(T);R.after=still;for(const m of all)m.onBeforeShadow=was;s.lens.draw=fake;
// the ground is lighter while it is bare, and whole under snow
R.flat=s.ground.geometry.drawRange.count;s.u.uSnow.value=1;s.pave();R.snow=s.ground.geometry.drawRange.count===Infinity;s.u.uSnow.value=0;s.pave();
// the camera runs out, in the same way on every screen
const run=hz=>{Object.assign(o,{x:16,z:16});s.glide={x:6,z:0,yaw:0};go(hz,2);return o.x};R.a=run(60);R.b=run(120);R.rest=s.glide===null;s.lens.draw=d;return R});
ck('a 120 Hz screen gets 60 pictures a second',Math.abs(r.fast-60)<=1,r);ck('a 60 Hz screen gets them all',r.at60>=59,r);ck('nothing touched: about 30, and half of that after a while',r.idle>=28&&r.idle<=31&&r.quiet>=12&&r.quiet<=16,r);ck('and back to 30 at a touch',r.back>=28,r);
ck('houses are not drawn into the shadow again while minis walk',r.once>5&&r.again<=r.once&&r.after>r.again,r);ck('flat ground is drawn with few triangles, snow with all',r.flat>0&&r.flat<150000&&r.snow,r);ck('a swipe runs out softly and alike on every screen',r.a>16.8&&r.a<18&&Math.abs(r.a-r.b)<.08&&r.rest,r);
// a real swipe, and a touch that stops it
const cdp=await c.newCDPSession(p),touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});await p.evaluate(()=>{const s=__lh.stage;s.r.setPixelRatio(.15);Object.assign(s.orbit,{x:16,z:16})});
await touch('touchStart',300,420);for(let i=1;i<9;i++)await touch('touchMove',300-i*16,420);await touch('touchEnd');const g=await p.evaluate(()=>!!__lh.stage.glide);ck('a quick swipe lets the camera glide',g);await touch('touchStart',200,420);ck('a finger stops it',await p.evaluate(()=>!__lh.stage.glide));await touch('touchEnd');
await b.close();console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});

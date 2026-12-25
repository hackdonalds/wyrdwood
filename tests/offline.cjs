// The installed app: opens and builds without a network, takes a new release without mixing it with the old one, and clears away.
const {chromium}=require('playwright'),http=require('http');let bad=0;const ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,v?'':JSON.stringify(x))},PORT=process.env.PORT||4173;
// The site again, in a folder as on its real host, where a second release can be put out and the line can be cut.
let release=0,down=false,slow=0;const log=[],V2='feedfacefeedface';
const site=http.createServer(async(q,a)=>{if(down)return q.socket.destroy();let u=q.url.split('?')[0];log.push(u);if(!u.startsWith('/wyrdwood/')){a.writeHead(404);return a.end()}u=u.slice(9);if(u==='/'&&slow)await new Promise(r=>setTimeout(r,slow));
 if(release&&/\/index-(?!TWO).*\.js$/.test(u)){a.writeHead(404);return a.end()}if(/index-TWO\.js$/.test(u))u='/assets/'+js;
 const r=await fetch('http://localhost:'+PORT+u);let b=Buffer.from(await r.arrayBuffer());if(release&&(u==='/'||u==='/sw.js'))b=Buffer.from(b.toString().replaceAll(v1,V2).replaceAll(js,'index-TWO.js'));a.writeHead(r.status,{'Content-Type':r.headers.get('content-type')});a.end(b)});
let v1,js;
(async()=>{
{const h=await(await fetch('http://localhost:'+PORT+'/')).text();v1=/name="version" content="(\w+)"/.exec(h)[1];js=/assets\/(index-[\w-]+\.js)/.exec(h)[1]}
await new Promise(r=>site.listen(0,r));const root='http://localhost:'+site.address().port+'/wyrdwood/',U=root+'?debug&offline';
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,reducedMotion:'reduce'});await c.addInitScript(()=>{if(!localStorage['lh.relays'])localStorage['lh.relays']='["ws://localhost:1"]'});
let p;const errs=[],page=async()=>{p=await c.newPage();p.setDefaultTimeout(15000),p.setDefaultNavigationTimeout(60000);p.on('pageerror',e=>errs.push(e.message))},up=()=>p.waitForFunction(()=>window.__lh?.stage.ready,null,{timeout:40000}),E=(f,a)=>p.evaluate(f,a),cut=async v=>{down=v;if(v)site.closeAllConnections();await c.setOffline(v)};
const ver=()=>E(()=>document.querySelector('meta[name=version]').content),keys=()=>E(()=>caches.keys()),menu=async()=>{await p.getByRole('button',{name:/Settings|Menu/}).first().tap();await p.locator('#sheet[open]').waitFor()};
await page();
await p.goto(root+'?debug');await up();await p.waitForTimeout(500);ck('stays away from automated tests',await E(async()=>!(await navigator.serviceWorker.getRegistrations()).length));
await p.goto(U);await up();await p.waitForFunction(()=>navigator.serviceWorker.controller);
const kept=await E(async()=>{const k=(await caches.keys()).find(k=>!/sound/.test(k)),c=await caches.open(k);return(await c.keys()).map(q=>new URL(q.url).pathname)});
ck('page, code, letters, minis and logo are kept',['/wyrdwood/','/wyrdwood/logo.svg','/wyrdwood/minis/knight.glb','/wyrdwood/assets/'+js].every(f=>kept.includes(f))&&kept.some(f=>/\.woff2$/.test(f))&&kept.some(f=>/\.webp$/.test(f))&&kept.some(f=>/\.css$/.test(f)),kept);ck('no sounds before they are played',!kept.some(f=>/mp3/.test(f)));
ck('no notice on the first visit',!await p.locator('#fresh').count());
const id=await E(async()=>{await fetch('sound/dice1.mp3').then(r=>r.arrayBuffer());const w=__lh.w,m=[...w.minis.values()][0];m.n='Offline Olga';__lh.app.miniChanged(m);__lh.app.saveHere();return m.id});await p.waitForFunction(async()=>!!await caches.match('sound/dice1.mp3'));

await cut(true);await p.reload();await up();ck('opens without a network, scene kept',await E(i=>__lh.w.minis.get(i)?.n,id)==='Offline Olga');
const n=await E(()=>__lh.w.o.size);await p.getByRole('button',{name:'Build'}).first().tap();await p.locator('#dock button',{hasText:'House'}).tap();await E(()=>{Object.assign(__lh.stage.orbit,{x:27,z:27,dist:18});__lh.stage.moveCam()});await p.waitForTimeout(300);
{const d=await c.newCDPSession(p),q=await E(()=>{const f=(x,z)=>{const q=__lh.stage.project({x,y:0,z});return[q.x,q.y]};return[f(25,25),f(29,28)]}),t=(type,l)=>d.send('Input.dispatchTouchEvent',{type,touchPoints:l.map(([x,y])=>({x,y,id:0}))});await t('touchStart',[q[0]]);for(let i=1;i<=6;i++)await t('touchMove',[[q[0][0]+(q[1][0]-q[0][0])*i/6,q[0][1]+(q[1][1]-q[0][1])*i/6]]);await p.waitForTimeout(150);await t('touchEnd',[]);await p.waitForTimeout(400)}
ck('building works',await E(()=>__lh.w.o.size)>n);await p.screenshot({path:'tests/out/O1.png'});
const part=await E(async()=>{const g=async h=>{const r=await fetch('sound/dice1.mp3',{headers:h});return[r.status,(await r.arrayBuffer()).byteLength,r.headers.get('content-range')]};return{all:await g({}),a:await g({Range:'bytes=0-99'}),end:await g({Range:'bytes=-50'}),open:await g({Range:'bytes=100-'}),far:await g({Range:'bytes=99999999-'})}});
{const s=part.all[1];ck('a played sound is there, whole or in part',part.all[0]===200&&s>500&&part.a[0]===206&&part.a[1]===100&&part.a[2]===`bytes 0-99/${s}`&&part.end[1]===50&&part.open[1]===s-100&&part.far[0]===416,part)}
await E(()=>__lh.app.openPlayers());await p.getByText('Inviting players needs an internet connection').waitFor();ck('the players sheet says so',true);await p.screenshot({path:'tests/out/O2.png'});await cut(false);await p.getByText('Inviting players needs').waitFor({state:'detached'});ck('and stops when the network is back',true);await p.locator('#sheet').getByRole('button',{name:'Close'}).tap();

// a new release while the game is open
release=1;const mark=await E(()=>window.mark=Math.random());await E(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));await p.locator('#fresh').waitFor();ck('a new version is announced',true);await p.waitForTimeout(1200);ck('it never reloads by itself',await E(()=>window.mark)===mark&&await ver()===v1);
for(const[w,h,f]of[[360,640,'O3'],[740,360,'O4']]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(400);await p.screenshot({path:`tests/out/${f}.png`});const r=await p.locator('#fresh').boundingBox();ck('the notice fits '+f,r.x>=0&&r.x+r.width<=(h>w?w-60:w)&&r.height<70,r)}await p.setViewportSize({width:360,height:640});
await Promise.all([p.waitForEvent('load'),p.locator('#fresh').getByRole('button',{name:'Reload'}).tap()]);await up();ck('Reload brings the new one, scene kept',await ver()===V2&&await E(()=>[...document.scripts].some(s=>/index-TWO/.test(s.src)))&&await E(i=>__lh.w.minis.get(i)?.n,id)==='Offline Olga');
await p.waitForFunction(async()=>!(await navigator.serviceWorker.getRegistration()).waiting);let k=await keys();ck('the old copy is gone, sounds stay',!k.some(x=>x.includes(v1))&&k.some(x=>x.includes(V2))&&k.some(x=>/sound/.test(x)),k);
await cut(true);await p.reload();await up();ck('the new one opens offline too',await ver()===V2);await cut(false);
// back to the first release by a plain reload: the page is new at once, so no notice, and the worker follows
release=0;await p.reload();await up();ck('a plain reload gets the newest page',await ver()===v1);await p.waitForFunction(async v=>{const k=await caches.keys();return k.some(x=>x.includes(v))&&!k.some(x=>x.includes('feedface'))},v1);ck('its worker follows without a notice',!await p.locator('#fresh').count());
slow=9000;{const t=Date.now();await p.reload({waitUntil:'commit'});ck('a very slow network does not hold it up',Date.now()-t<6000,Date.now()-t)}slow=0;await up();

// installing
await menu();ck('no install button without the browser',!await p.getByRole('button',{name:'Install Wyrdwood'}).count());await p.locator('#sheet').getByRole('button',{name:'Close'}).tap();
await E(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.asked=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});await menu();await p.getByRole('button',{name:'Install Wyrdwood'}).scrollIntoViewIfNeeded();await p.screenshot({path:'tests/out/O5.png'});await p.getByRole('button',{name:'Install Wyrdwood'}).tap();await p.getByRole('button',{name:'Install Wyrdwood'}).waitFor({state:'detached'});ck('install asks the browser, once',await E(()=>window.asked)===1);await p.locator('#sheet').getByRole('button',{name:'Close'}).tap();

// clearing: opened without the flag, so nothing is put back afterwards
await p.goto(root+'?debug');await up();ck('still served by the worker',await E(()=>!!navigator.serviceWorker.controller));await menu();await p.locator('#sheet summary',{hasText:/^Privacy$/}).tap();await p.getByRole('button',{name:'Privacy and your data'}).tap();await p.getByRole('button',{name:'Clear everything on this device'}).tap();await Promise.all([p.waitForEvent('load'),p.getByRole('button',{name:'Clear everything',exact:true}).tap()]);await up();
const left=await E(async()=>({k:await caches.keys(),r:(await navigator.serviceWorker.getRegistrations()).length,c:!!navigator.serviceWorker.controller}));ck('clear removes everything',!left.k.length&&!left.r&&!left.c,left);
ck('no page errors',!errs.length,errs);await c.close();

{const c=await b.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,reducedMotion:'reduce',userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});await c.addInitScript(()=>{Object.defineProperty(navigator,'serviceWorker',{value:{register:()=>Promise.reject(new Error('no'))}});if(sessionStorage.app)navigator.standalone=true});
 p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/worker|Error: no/i.test(m.text()))er.push(m.text())});await p.goto(U);await up();await menu();const l=p.getByText('Tap Share, then Add to Home Screen.');ck('iPhone: a line says how',await l.count()===1);await p.locator('#sheet summary',{hasText:/^Install/}).tap();await l.scrollIntoViewIfNeeded();await p.screenshot({path:'tests/out/O6.png'});await E(()=>{sessionStorage.app=1});await p.reload();await up();await menu();ck('hidden once installed',!await l.count());ck('a refused worker is silent',!er.length,er);await c.close()}
await b.close();site.closeAllConnections();site.close();console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});

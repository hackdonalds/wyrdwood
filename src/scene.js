import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { W, F, H, FOG, hash, strHash, inside, nearCurve, curve, edges, storeys, clamp, roofRise, toLocal, innerWalls, clipEdge, fenceH } from './world.js';
import { Geo, M, settle } from './geo.js';
import { Sky } from './sky.js';
import { AO } from './ao.js';
import { paintMaterials } from './materials.js';
import { Lens } from './lens.js';
import { TIERS, LIGHT, Governor, firstTier } from './quality.js';
import { SKYFN, SHADOW, ambience, Halos, glowsOf } from './light.js';
import { buildBase, baseOf } from './bases.js';
import { SIZE } from './rooms.js';
import { HANG } from './wares.js';
import { route } from './walk.js';
import { Afflictions } from './afflict.js';
import { Dice, DIE } from './dice.js';
import { LampShadows, LAMPFN } from './lamps.js';
import { Folk } from './folk.js';
import { Director } from './director.js';
import { Spells, Prints, within } from './fx.js';
import { Blaze } from './blaze.js';
import { buildHouse, lowIn, buildDoor, buildProp, propContext, buildFence, buildBridge, buildPath, shoreRocks, treeModel } from './build.js';

export const KINDS = { knight: 'Knight', mage: 'Wizard', sorceress: 'Sorceress', ranger: 'Ranger', rogue: 'Rogue', dwarf: 'Dwarf', priest: 'Priest', bard: 'Bard', farmer: 'Farmer', villager: 'Villager', innkeeper: 'Innkeeper', merchant: 'Merchant', guard: 'Guard', queen: 'Queen', goblin: 'Goblin', orc: 'Orc', skeleton: 'Skeleton', ghost: 'Ghost', wolf: 'Wolf', spider: 'Giant spider', bear: 'Bear', troll: 'Troll', golem: 'Snow golem', dragon: 'Dragon', santa: 'Santa Claus', rudolph: 'Rudolph' };
const FIRST = ['knight', 'mage', 'goblin', 'skeleton'], TALL = { goblin: [0.92], dwarf: [0.92], wolf: [0.95, 1.35], spider: [0.8, 1.3], bear: [1.4, 1.25], troll: [1.5, 1.45], orc: [1.25, 1.25], dragon: [1.75, 1.6], golem: [1.15], ghost: [1.25], rudolph: [1.35, 1.2], santa: [1.2, 1.2] }; // height and width at most; the first ones come with the game, the others when they are needed
export const OWN = new Map(); // kinds the GM made for this table: id → { n, s, c }, see mods/mymini.js
const sizeOf = k => [TALL[k]?.[0] || 1.15, (TALL[k]?.[1] || 1.15) / 1.15];
export const tallness = k => TALL[k]?.[0] || 1.15;
export const isKind = k => typeof k === 'string' && (Object.hasOwn(KINDS, k) || OWN.has(k)), kindName = k => Object.hasOwn(KINDS, k) ? KINDS[k] : OWN.get(k)?.n || 'Mini';
const LO = -4, HI = 36, SPAN = HI - LO, CELL = 0.25, GN = SPAN / CELL + 1, calm = matchMedia('(prefers-reduced-motion: reduce)');
const refs = new WeakMap(); let refN = 0; const ref = o => { let r = refs.get(o); if (!r) refs.set(o, r = ++refN); return r; }; // objects are immutable, so identity means "unchanged"
const away = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); const boxes = new WeakMap(); const bbox = o => { let b = boxes.get(o); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of curve(o)) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } boxes.set(o, b); } return b; };

// A little per kind so all of them belong to the same earthy world: brightness and how much of the colour stays.
const TONE = { dragon: [1.2, 0.74], bear: [1.2, 0.76], troll: [1.2, 0.78], ghost: [1.2, 0.8], spider: [1.9, 1], wolf: [1.75, 1], mage: [1.45, 1], knight: [1.4, 1], santa: [0.95, 1], rudolph: [1.1, 0.95], sorceress: [0.95, 0.95] };
// How each kind moves (bob, sway, lean, pace, hover) and how it strikes. Whoever is not listed walks like a person and swings a sword.
const GAIT = { ghost: { bob: 0, sway: 0.03, lean: 0.14, pace: 0.8, hover: 0.1 }, troll: { bob: 0.05, sway: 0.16, lean: 0.05, pace: 0.8, step: 0.46, stomp: 1 }, golem: { bob: 0.04, sway: 0.15, lean: 0.04, pace: 0.8, step: 0.46, stomp: 1 }, bear: { bob: 0.06, sway: 0.14, lean: 0.1, pace: 0.95, step: 0.42, stomp: 1 }, dragon: { bob: 0.05, sway: 0.1, lean: 0.1, pace: 0.95, step: 0.5, stomp: 1 }, spider: { bob: 0.02, sway: 0.04, lean: 0, pace: 1.2, step: 0.13 }, wolf: { bob: 0.12, sway: 0.03, lean: 0.06, pace: 1.3, step: 0.5, bound: 0.16 }, goblin: { bob: 0.1, sway: 0.13, lean: 0.12, pace: 1.1, step: 0.24 }, dwarf: { bob: 0.06, sway: 0.15, lean: 0.07, pace: 0.95, step: 0.26 }, santa: { bob: 0.06, sway: 0.15, lean: 0.04, pace: 0.9, step: 0.3 }, rudolph: { bob: 0.12, sway: 0.03, lean: 0.05, pace: 1.3, step: 0.5, bound: 0.16 } }, STEP = { bob: 0.075, sway: 0.11, lean: 0.08, pace: 1, step: 0.32, hover: 0 };
const BLOW = { mage: { shot: 'magic', c: 0xc9b8ff, p: [0.96, 0.7, 1], snd: ['magic', 1] }, sorceress: { shot: 'magic', c: 0xffb347, p: [1, 0.72, 0.3], snd: ['magic', 1.1] }, priest: { shot: 'magic', c: 0xffe9a0, p: [1, 0.86, 0.45], snd: ['magic', 1.25] }, ranger: { shot: 'arrow', snd: ['arrow', 1] }, dragon: { shot: 'fire', c: 0xffa040, p: [1, 0.5, 0.12], snd: ['fireball', 0.9] }, bear: { beast: 1, snd: ['growl', 0.8] }, wolf: { beast: 1, snd: ['growl', 1.25] }, spider: { beast: 1, snd: ['hit', 1.8] }, troll: { snd: ['hit', 0.6] }, golem: { snd: ['hit', 0.6] }, ghost: { snd: ['magic', 0.7] }, rudolph: { beast: 1, snd: ['hit', 1.2] } }, REACH = 2.3; // further away than this, everybody throws something
const FLAT = new Set(['rug', 'boat']); // nothing grows round these
const WALLED = new Set(['art', 'banner', 'lamp', ...HANG]); // these hang, so they go when their wall is cut down
// Snow on the ground. Four turned, warped layers whose sizes share no common multiple, so no patch comes back; wind piles it
// up behind whatever stands in its way, grass pokes through while it is thin, and its own shape catches the light.
const SNOW = `if(uSnow>.001){vec2 q=vW.xz+(texture2D(uNoise,vW.xz*.023+.13).rg-.5)*3.4;
          mat2 MA=mat2(.42,.91,-.91,.42),MB=mat2(-.77,.64,-.64,-.77),MC=mat2(.97,-.26,.26,.97),MD=mat2(.17,.98,-.98,.17);vec4 tA=texture2D(uNoise,MA*q*.031+.2),tB=texture2D(uNoise,MB*q*.083+.55),tC=texture2D(uNoise,MC*q*.217+.8),tD=texture2D(uNoise,MD*vW.xz*.71);float a=tA.r,b=tB.r,c=tC.r,d=tD.g;
          float h=(a*.40+b*.32+c*.20+d*.08-.5)*2.1,wb=.35+b*1.3;vec2 up=vec2(-.024,.0072)*wb+(vec2(c,d)-.5)*vec2(.014,.02);
          float lee=(smoothstep(.1,.7,texture2D(uCover,cu+up).r*12.-1.-vW.y)*.6+smoothstep(.1,.9,texture2D(uCover,cu+up*2.1).r*12.-1.-vW.y)*.4)*ex;
          float thin=1.-smoothstep(.45,.9,uSnow),am=uSnow*ex*1.55-.66+h*.62*(1.-.6*uSnow)+lee*.3-hold*.64-(gt.a-.5)*.5*thin*(1.-bare)-(1.-wN.y)*1.1,on=smoothstep(0.,.1,uSnow);
          snK=max(smoothstep(0.,.17,am),.42*smoothstep(-.34,.06,am+(d-.5)*.35))*on;
          vec2 sg=(tA.ba-.5)*MA*.55+(tB.ba-.5)*MB*(.42+.4*a)+(tC.ba-.5)*MC*.26*smoothstep(.3,.7,b)+(tD.ba-.5)*MD*.20;sg*=.5+.5*uSnow;sg*=min(1.,.55/max(length(sg),1e-4));
          vec3 sc=mix(vec3(.455,.535,.665),vec3(.575,.615,.675),smoothstep(.3,.72,b*.5+a*.3+c*.2))*(.95+.1*d)*(1.+.35*(1.-uDay));float gl=fract(sin(dot(floor(vW.xz*70.),vec2(12.98,78.23)))*43758.5);sc+=step(.9965,fract(gl+dot(normalize(vViewPosition),vec3(1.7,2.3,.9))))*.5*uDay*smoothstep(15.,8.,vViewPosition.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,sc,snK);micro=mix(micro,1.,snK);normal=normalize(mix(normal,normalize((viewMatrix*vec4(-sg.x,1.,-sg.y,0.)).xyz),snK));}`;
// The colour of a light, as it is painted on the map of light. Most are flames; magic has its own.
const LAMP = [127, 80, 37], EMBER = [118, 46, 10];
export class Stage {
  constructor(canvas, world) {
    this.canvas = canvas; this.w = world; this.view = { level: 0, cut: false };
    let gl = null; try { gl = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' }); } catch { /* three.js says what is wrong */ } // only the finished picture goes to the canvas: no depth to keep, nothing to see through
    const r = this.r = new THREE.WebGLRenderer({ canvas, ...(gl ? { context: gl } : {}), antialias: false, powerPreference: 'high-performance' }); this.vw = innerWidth; this.vh = innerHeight; this.poked = 0; this.beat = 16.7; this.turn = 0;
    this.ratio = Math.min(devicePixelRatio, 2); r.setPixelRatio(this.ratio); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false;
    r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1;
    const s = this.s = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 200); this.orbit = { x: 14.5, z: 15.5, yaw: 0.5, dist: 30, tilt: 0 };
    this.fill = new THREE.HemisphereLight(0xcfdff5, 0x8f8464, 1.75); s.add(this.fill); this.calm = calm.matches; this.lite = 1;
    const sun = this.sun = new THREE.DirectionalLight(0xffdfb0, 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; s.add(sun, sun.target);
    // Front to back, ground last: hidden pixels are never shaded.
    r.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || (a.object.userData.d || 0) - (b.object.userData.d || 0) || a.id - b.id);

    this.fogNow = new Float32Array(FOG * FOG); this.fogTex = new THREE.DataTexture(new Uint8Array(FOG * FOG), FOG, FOG, THREE.RedFormat); this.fogTex.magFilter = this.fogTex.minFilter = THREE.LinearFilter; this.fogTex.needsUpdate = true;
    this.gc = document.createElement('canvas'); this.gc.width = this.gc.height = 1024; this.splat = new THREE.CanvasTexture(this.gc); this.splat.flipY = false; this.splat.colorSpace = THREE.NoColorSpace; this.splat.generateMipmaps = false; this.splat.minFilter = THREE.LinearFilter;
    this.glowC = document.createElement('canvas'); this.glowC.width = this.glowC.height = 512; this.glowT = new THREE.CanvasTexture(this.glowC); this.glowT.flipY = false; this.glowT.generateMipmaps = false; this.glowT.minFilter = THREE.LinearFilter; this.glowT.colorSpace = THREE.NoColorSpace;
    this.coverRT = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: false, format: THREE.RedFormat }); this.coverCam = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 40); this.coverCam.position.set(16, 25, 16); this.coverCam.up.set(0, 0, -1); this.coverCam.lookAt(16, 0, 16); this.coverCam.layers.set(1);
    const v = value => ({ value }); this.u = { uFogT: v(this.fogTex), uFogA: v(0.6), uSquash: v(0), uT: v(0), uWind: v(1), uNoise: v(noiseTile()), uSplat: v(this.splat), uCover: v(this.coverRT.texture), uGlowT: v(this.glowT), uWet: v(0), uPud: v(0), uSnow: v(0), uRain: v(0), uMist: v(0), uNear: v(20), uDay: v(1), uSea: v(new THREE.Vector4(0, 1, 0, 0)), uLamp: v(0), uFlash: v(0), uCloud: v(0), uHaze: v(new THREE.Vector3(1, 1, 1)), uSky: v(new THREE.Vector3(1, 1, 1)), uAO: v(null), uAOs: v(new THREE.Vector2(0.5, 0.5)), uAOk: v(0), uFogOn: v(1), uIn: v(0), uDusk: v(new THREE.Vector3(0.05, 0.08, 0.17)), ...Object.fromEntries(['uEnvG', 'uEnvH', 'uEnvZ', 'uEnvS', 'uCool', 'uWarm', 'uBounce', 'uGradeS', 'uGradeH'].map(k => [k, v(new THREE.Vector3(1, 1, 1))])), uSunD: v(new THREE.Vector3(0, 1, 0)), uSoft: v(new THREE.Vector2(1, 0.03)), uBoat: v([0, 1, 2].map(() => new THREE.Vector4())), uFeet: v(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))) }; this.snd = () => {}; this.lampsh = new LampShadows(this); this.director = new Director(this); this.lamps = []; this.ao = new AO(r, this.u); for (const l of [this.fill, this.sun]) { l.layers.enable(1); l.layers.enable(2); }
    Object.assign(this.u, paintMaterials(r));
    const D = { depthPacking: THREE.RGBADepthPacking }, S = THREE.MeshStandardMaterial, leaves = leafAtlas(), L = { map: leaves, alphaTest: 0.42, side: THREE.DoubleSide };
    this.mats = { solid: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1 }), solidHi: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1 }, 0.2), leafHi: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { pop: 1, leaf: 1 }, 0.2), thumb: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { thumb: 1 }), thumbL: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { thumb: 1 }), solidD: this.patch(new THREE.MeshDepthMaterial(D), { pop: 1, depth: 1 }), leaf: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { pop: 1, leaf: 1 }), leafD: this.patch(new THREE.MeshDepthMaterial({ ...D, ...L }), { pop: 1, depth: 1 }),
      solidI: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1 }), solidC: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1 }), solidDI: this.patch(new THREE.MeshDepthMaterial(D), { pop: 1, depth: 1 }), leafI: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { pop: 1, leaf: 1 }), leafDI: this.patch(new THREE.MeshDepthMaterial({ ...D, ...L }), { pop: 1, depth: 1 }), // I, C: for plants, many in one go; three.js would look its program up again every time one material serves both
      treeL: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { pop: 1, leaf: 1, tree: 1 }), treeLD: this.patch(new THREE.MeshDepthMaterial({ ...D, ...L }), { pop: 1, depth: 1, tree: 1 }), grass: this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...L }), { pop: 1, leaf: 1, tuft: 1 }), core: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1, core: 1 }), base: this.patch(new S({ vertexColors: true, roughness: 0.88 }), { pop: 1, detail: 1, base: 1 }), coreD: this.patch(new THREE.MeshDepthMaterial(D), { pop: 1, depth: 1, core: 1 }), groundD: this.patch(new THREE.MeshDepthMaterial(D), { ground: 1, depth: 1 }), miniD: this.patch(new THREE.MeshDepthMaterial(D), { mini: 1, depth: 1 }) };
    // Soft leaf edges: coverage follows the picture of the leaf. Alpha carries the glow for the lens, so it only ever adds up to full.
    for (const k of ['leaf', 'leafHi', 'leafI', 'treeL', 'grass']) Object.assign(this.mats[k], { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.geo = new Geo(); this.lgeo = new Geo(true); this.ents = new Map(); this.fresh = true; this.popEnd = 0; this.coverMat = this.patch(new THREE.MeshBasicMaterial(), { pop: 1, cover: 1 }); this.proxy = new THREE.Mesh(new THREE.BufferGeometry(), this.coverMat); this.proxy.layers.set(1); this.proxy.frustumCulled = false; s.add(this.proxy);

    // Ground: fine grid where you build, coarse apron out to the haze. Rivers press it down.
    const ax = []; for (let i = 0; i < 25; i++) ax.push(-24 + i * 0.8); for (let i = 0; i < GN; i++) ax.push(LO + i * CELL); for (let i = 1; i <= 25; i++) ax.push(HI + i * 0.8); ax.push(62); this.ax = ax; const n = ax.length, P = new Float32Array(n * n * 3), ix = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3; P[o] = ax[i]; P[o + 2] = ax[j]; if (i < n - 1 && j < n - 1) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(P, 3)); gg.setIndex(ix); gg.computeVertexNormals(); this.ground = new THREE.Mesh(gg, this.patch(new S({ roughness: 1 }), { ground: 1 })); this.ground.receiveShadow = true; this.ground.layers.enable(2); this.ground.userData.dm = this.mats.groundD; this.ground.renderOrder = 2; this.ground.frustumCulled = false; s.add(this.ground); this.fine = gg.index; this.plain = new THREE.BufferAttribute(new Uint32Array(ix.length), 1); this.plains = 0;
    this.wetAt = new Float32Array(GN * GN); this.pathAt = new Float32Array(GN * GN);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(82, 82).rotateX(-Math.PI / 2).translate(16, -0.15, 16), this.patch(new S({ color: 0x3f6f68, transparent: true, roughness: 0.16 }), { water: 1 })); this.water.receiveShadow = true; s.add(this.water);
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false })); this.cursor.visible = false; this.cursor.renderOrder = 5; s.add(this.cursor);
    this.flora(); this.air = new Air(s); this.smoke = []; this.fires = []; this.halos = new Halos(this); this.sky = new Sky(this); this.lens = new Lens(this); this.spells = new Spells(this); this.ills = new Afflictions(this); this.prints = new Prints(this); this.blaze = new Blaze(this); this.hero = null; this.hk = 0; this.folk = new Folk(this); this.doors = []; this.bolts = [];
    this.ribbon = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffe9d6, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.ribbon.visible = false; this.ribbon.renderOrder = 3; s.add(this.ribbon);

    this.minis = new Map(); this.models = {}; this.loadModels();
    this.dice = new Dice(this); this.anim = new Set(); this.dirty = true; this.last = this.drawn = 0; this.slow = 0; this.onFrame = () => {};
    addEventListener('resize', () => this.resize()); calm.addEventListener('change', () => { this.calm = calm.matches; this.sky.awake = true; }); this.resize();
    this.tier = 0; this.gov = null; this.onTier = this.onLost = this.onBack = this.onStuck = this.onHp = this.onMiss = this.onHero = () => {}; this.bad = 0; document.addEventListener('visibilitychange', () => this.gov?.pause(40));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.onLost(); }); canvas.addEventListener('webglcontextrestored', () => { this.revive(); this.lost = false; this.onBack(); });
    for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(k, () => this.poke(), { capture: true, passive: true }); this.splitShadow(); r.setAnimationLoop(t => this.step(t));
  }
  // One bad frame must not stop the board: tidy up, go on, and only give up when nothing works for a while.
  poke() { this.poked = performance.now(); } // somebody is there, or something came in
  // Screens of 100 pictures a second and more get every second or third one: as smooth to the eye, evenly spaced, and half the heat.
  due(t) { const d = t - (this.rafAt ?? t); this.rafAt = t; if (d > 2 && d < 40) this.beat += (d - this.beat) * 0.1; const every = Math.max(1, Math.floor(1000 / this.beat / 55 + 0.05)); if (++this.turn < every) return false; this.turn = 0; return true; }
  // Nobody touched anything for half a minute, and nothing but the breeze moves
  get quiet() { return performance.now() - this.poked > 30000 && this.u.uRain.value < 0.02 && this.sky.k[2] < 0.02 && !this.spells.live.size && !this.blaze.list.length; }
  step(t) {
    if (!this.due(t)) return; if (this.lost) { this.last = t; return; } try { this.frame(t); this.bad = 0; } catch (e) {
      if (!this.bad++) (globalThis.reportError || console.error)(e); this.s.matrixWorldAutoUpdate = true; this.s.overrideMaterial = null; if (this.bare) this.undress(false); this.cam.layers.mask = 1; try { this.r.setRenderTarget(null); } catch { /* the next frame sets its own */ } this.dirty = true; if (this.bad === 90) this.onStuck(e);
    }
  }
  revive() { // the graphics chip forgot everything. three.js sends shapes and pictures again; what was drawn on the chip itself has to be drawn again
    this.dropCast(); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.coverPass(); for (const q of this.lampsh.now) q.stale = true; this.ao.prev.identity(); this.recull = true; this.gov?.pause(60); this.shadow();
  }
  // 'auto' watches the frame times, 'best' and 'light' stay put.
  quality(mode, saved) {
    this.gov = mode === 'best' || mode === 'light' ? null : new Governor(firstTier({ saved, px: innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2, mem: navigator.deviceMemory, cores: navigator.hardwareConcurrency })); this.setTier(this.gov ? this.gov.tier : mode === 'light' ? LIGHT : 0);
  }
  setTier(n) {
    const was = TIERS[this.tier], q = TIERS[n], cap = v => Math.min(devicePixelRatio, v), sun = this.sun.shadow; this.tier = n; this.lite = q.lite; this.grass = q.grass; this.ao.scale = q.ao || 0.4; this.ao.on = this.ao.can && q.ao > 0; this.u.uSoft.value.x = q.soft; this.lens.plain = q.plain; this.lens.k.crisp.value = n > 1 && devicePixelRatio > q.ratio ? 0.45 : 0;
    if (cap(q.ratio) !== this.ratio) { this.ratio = cap(q.ratio); this.r.setPixelRatio(this.ratio); } if (q.sun !== was.sun) { sun.mapSize.set(q.sun, q.sun); sun.map?.dispose(); sun.map = null; } this.sky.awake = true; this.recull = true; this.shadow();
  }

  // One set of shader edits for every material: pieces popping into place, wind,
  // surface detail, weather, lamplight, fog of war and the haze at the edge.
  patch(m, f, hi = 0, sat = 1) {
    const kind = Object.keys(f).join(), geo = f.pop || f.thumb || f.leaf; m.customProgramCacheKey = () => 'lh' + kind; const uHi = { value: hi }, uSat = { value: sat };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.u, { uHi, uSat }, f.die);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D uFogT,uCover,uSplat${f.ground ? ',uNoise' : ''};uniform float uSquash,uT,uWind,uSnow;uniform vec4 uSea;${f.leaf ? 'uniform vec4 uFeet[6];' : ''}varying vec3 vW;${f.die ? DIE.vs : ''}${f.tree || f.core ? 'attribute float tone;' : ''}${f.pop ? 'attribute vec4 piv;' : ''}${f.detail ? 'attribute vec4 det;varying vec3 vD;' : f.pop && f.depth ? 'attribute vec4 det;' : ''}`)
        .replace('#include <color_vertex>', geo ? `#ifdef USE_COLOR_ALPHA\nvColor=vec4(color.rgb*color.rgb*2.6,1.);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=instanceColor;\n#endif\n${SEASON[f.tree ? 'tree' : f.tuft ? 'tuft' : f.core ? 'core' : ''] || ''}\n#endif` : '#include <color_vertex>');
      if (f.thumb) return;
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          ${f.die ? DIE.vm : ''}${f.detail ? 'vD=vec3(det.xy/256.,mod(det.z,16.)+mod(max(0.,det.w),2.)*.3+floor(det.z/16.)*.01);' : f.pop && f.depth ? 'if(det.w<-.5)transformed=vec3(0.,-9.,0.);' : ''}
          ${f.tree ? 'if(fract(sin(float(gl_VertexID/4)*12.9898+tone*78.2)*43758.5453)<max(uSea.w*1.02,uSea.z*.16))transformed=vec3(0.,1.,0.);' : f.core ? 'if(uSea.w>.4)transformed=vec3(0.,.8,0.);' : f.tuft ? 'transformed.y*=1.-.4*uSea.w;' : ''}
          ${f.detail ? 'if(mod(det.z,16.)>5.5){float k=max(0.,transformed.y-piv.y/256.);transformed.xz+=k*k*.55*vec2(sin(uT*7.+piv.x*.03)+.5*sin(uT*13.),cos(uT*6.+piv.z*.03));transformed.y+=k*.16*sin(uT*11.+piv.x*.05);}' : ''}
          ${f.pop ? 'if(piv.w>=0.){float ag=mod(uT-piv.w/256.,60.);if(ag>50.)ag-=60.;vec3 pp=piv.xyz/256.;if(ag<.55){float k=clamp(ag/.42,0.,1.),q=k-1.,e=k<=0.?0.:1.+2.9*q*q*q+1.9*q*q;transformed=pp+(transformed-pp)*e;transformed.y+=(1.-k)*(1.-k)*.22;}}' : ''}
          ${f.pop && (f.detail || f.depth && !f.leaf) ? 'if(det.w>1.5&&uWind>0.){float hg=floor(det.w*.5)/128.;transformed.xz+=vec2(.92,.4)*hg*uWind*(.05+.10*sin(uT*2.1+piv.x*.004+piv.z*.003-hg*1.6)+.05*sin(uT*4.3+(position.x+position.z)*3.5-hg*5.));}' : ''}
          mat4 iM=mat4(1.);
          #ifdef USE_INSTANCING
          iM=instanceMatrix;
          #endif
          vec4 wp=modelMatrix*iM*vec4(transformed,1.);
          ${f.ground ? 'if(uSnow>0.){float cv=texture2D(uCover,vec2(wp.x+4.,36.-wp.z)/40.).r*12.-1.;float li=uSnow*.06*(.35+.65*texture2D(uNoise,mat2(.42,.91,-.91,.42)*wp.xz*.031+.2).r)*step(-.05,wp.y)*step(cv,wp.y+.1)*(1.-smoothstep(.1,.45,texture2D(uSplat,(wp.xz-(' + LO + '.))/' + SPAN + '.).r));transformed.y+=li;wp.y+=li;}' : ''}
          ${f.leaf ? 'float gu=sin(uT*.55+wp.x*.16+wp.z*.11)*.5+.7;vec3 sw=vec3(sin(uT*1.7+wp.x*.8+wp.z*.5)+max(0.,uWind-1.)*.6,sin(uT*2.9+wp.x*3.+wp.y*2.)*.3,cos(uT*1.4+wp.z*.9+wp.x*.4))*gu*uWind*.022*clamp(wp.y*1.1,0.,1.8);transformed+=sw;wp.xyz+=sw;if(wp.y<.75)for(int i=0;i<6;i++){if(uFeet[i].z<.01)continue;vec2 fd=wp.xz-uFeet[i].xy;float fl=length(fd),fk=smoothstep(.95,.3,fl)*uFeet[i].z*clamp(wp.y*3.2,0.,1.);vec3 pu=vec3(fd/max(fl,.05)*.2,-.09).xzy*fk;transformed+=pu*'+(f.tuft||f.leaf?'1.':'1.')+';wp.xyz+=pu;}' : ''}
          if(uSquash>${f.die ? '9' : '0'}.){vec2 at=wp.xz;
          #ifdef USE_INSTANCING
          at=iM[3].xz;
          #endif
          float q=smoothstep(.55,.95,texture2D(uFogT,at/${W}.).r)*uSquash;
          #ifdef USE_INSTANCING
          transformed*=1.-q;
          #else
          transformed.y=mix(transformed.y,min(transformed.y,0.)*.1,q);
          #endif
          }
          vW=wp.xyz;`);
      if (f.depth) return;
      const DIT = '#include <dithering_fragment>';
      if (f.cover) { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace(DIT, 'gl_FragColor=vec4((vW.y+1.)/12.,0.,0.,1.);'); return; }
      const std = f.detail || f.ground || f.water, uvS = `(vW.xz-(${LO}.))/${SPAN}.`;
      let fs = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uFogT,uNoise,uSplat,uCover,uGlowT;uniform highp sampler2D uAO;uniform vec2 uAOs;uniform float uFogOn;${SKYFN}uniform float uAOk,uFogA,uT,uWet,uPud,uSnow,uRain,uMist,uNear,uDay,uLamp,uFlash,uCloud,uHi;uniform vec4 uSea;uniform float uIn,uSat;uniform vec3 uHaze,uSky,uDusk;varying vec3 vW;${f.leaf || f.water ? '' : LAMPFN}${f.water ? 'uniform vec4 uBoat[3],uFeet[6];' : ''}${f.detail ? 'varying vec3 vD;' : ''}
        float wtK=0.,snK=0.,puK=0.,glK=0.,inK=0.;vec3 wN;${f.die ? DIE.fs : ''}
        ${std ? `uniform sampler2DArray uMatA,uMatB;float hold=0.,micro=1.;
        vec3 dent(vec3 n,vec2 uv,vec2 d){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),x=cross(b,n),y=cross(n,a);vec2 s=dFdx(uv),t=dFdy(uv);vec3 T=x*s.x+y*t.x,B=x*s.y+y*t.y;float m=max(dot(T,T),dot(B,B));return normalize(n+(T*d.x+B*d.y)*(m>0.?inversesqrt(m):0.));}
        vec2 rip(vec2 p){vec2 r=vec2(0.);for(int i=0;i<2;i++){vec2 q=p*(1.+float(i)*.37)+float(i)*3.7,c=floor(q);float h=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5),t=fract(uT*1.4+h*7.);vec2 o=fract(q)-.5-(vec2(fract(h*17.),fract(h*31.))-.5)*.4;float d=length(o);r+=o/max(d,.02)*sin(clamp((d-t*.42)*38.,-3.14,3.14))*(1.-t)*smoothstep(.5,.3,d);}return r;}` : ''}`);
      if (f.leaf) fs = fs.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=(.8+.4*texture2D(uNoise,vW.xz*.06).r)*mix(vec3(1.),vec3(1.16,1.08,.86),smoothstep(.7,2.2,vW.y));if(uSea.z>.01&&vColor.b<vColor.r*.48&&vColor.g>vColor.r*1.2)diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.6,.1))*mix(vec3(2.1,.75,.2),vec3(1.9,1.25,.3),texture2D(uNoise,vW.xz*.4).g),uSea.z*.75);');
      if (f.detail) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
          float mt=floor(vD.z+.5),mtl=step(.15,vD.z-mt);hold=clamp((vD.z-mt-.3*mtl)/.12,0.,1.)*1.7;vec2 q=vD.xy;vec3 wn=texture2D(uNoise,vW.xz*.11+vW.y*vec2(.13,.17)).rgb,vColorK=vec3(1.,.70,.46);float gl=0.;
          bool iron=mtl>.5&&mt<4.5,surf=mt<3.5||iron;vec2 mq=mt<.5?q*.8:mt<1.5?q*vec2(.3,1.05):mt<2.5?q*.5:mt<3.5?q*.95:q*1.6;float ml=iron?6.:min(mt,3.);
          vec4 mA=texture(uMatA,vec3(mq,ml)),mB=texture(uMatB,vec3(mq,ml));if(surf){float vl=dot(vColor.rgb,vec3(.3,.58,.12));diffuseColor.rgb=mix(vec3(vl)*vec3(1.03,1.,.95),diffuseColor.rgb,mt<.5?.9:mt<1.5?.74:mt<2.5?.84:.74);vec3 mR=mA.rgb*2.;diffuseColor.rgb*=mix(vec3(1.),mR,1.18)*mix(.5,1.,mB.a);micro=mB.a;}
          if(mt<.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.82,.55),smoothstep(.55,.72,wn.r+(.5-mA.a)*.3)*.55*smoothstep(1.6,0.,vW.y));
          else if(mt<1.5||iron){}
          else if(mt<2.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.7,.56),smoothstep(.56,.75,wn.g+(.5-mA.a)*.2)*.45);
          else if(mt<3.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.09),smoothstep(.62,.8,wn.r*.8+(1.-mA.a)*.3)*.45);
          else if(mt>5.5){gl=1.+.2*sin(uT*9.+vW.x*3.)*sin(uT*5.3);float fn=texture2D(uNoise,vec2(q.y*1.1+floor(vW.x*3.)*.17,q.x*1.05-uT*.8)).g*.7+texture2D(uNoise,vec2(q.y*.5,q.x*.5-uT*.45)).r*.3;if(fn<smoothstep(.1,.46,q.x)*.66)discard;}
          else if(mt>4.5&&mtl>.5){float on=step(vColor.b,vColor.r);vec3 vd=normalize(cameraPosition-vW);vec2 rm=vec2(vW.x+vW.z,vW.y)-vec2(vd.x+vd.z,vd.y)*.5;float ro=texture2D(uNoise,rm*vec2(.33,.42)).r,tp=smoothstep(.32,.68,ro+.16*sin(rm.y*4.2-.8));gl=on*(.08+uLamp*mix(.13,.66,tp))+.0001;diffuseColor.rgb=mix(vec3(.05,.075,.1),vec3(.2,.12,.06),on*.7)*2.;}
          else if(mt>4.5){float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);gl=.2+uLamp*(.06+.34*nv*nv);diffuseColor.rgb*=.5;vColorK=mix(vec3(1.,.55,.26),vec3(1.,.78,.5),nv*nv);}
          diffuseColor.rgb*=.84+.3*wn.r;${f.base ? '' : `
          if(vW.y<.55&&vW.y>-.12&&mt<4.6){vec3 sp=texture2D(uSplat,${uvS}).rgb,sn=vec3(wn.g,surf?mA.a:wn.g,0.);float fo=(1.-smoothstep(.85,.95,sp.b))*smoothstep(.36,-.02,vW.y+(sn.g-.5)*.5+(wn.r-.5)*.25)*(1.-.55*smoothstep(.2,.6,sp.r));float lu=dot(diffuseColor.rgb,vec3(.35,.5,.15));
          vec3 mo=mix(vec3(.40,.44,.17),vec3(.46,.33,.19),smoothstep(.42,.6,sn.r+sp.b*.12));diffuseColor.rgb=mix(diffuseColor.rgb,mo*(.22+1.35*lu),fo*.72*(1.-uSnow*.6));}
          diffuseColor.rgb*=mix(.76,1.,smoothstep(-.05,.4,vW.y));`}if(gl>0.)diffuseColor.rgb*=mt>5.5?.04:.5;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(surf){if(vViewPosition.z<13.){float nk=smoothstep(13.,7.,vViewPosition.z);vec4 fB=texture(uMatB,vec3(mq*3.7+.31,ml));mB.rg+=(fB.rg-.5)*.6*nk;diffuseColor.rgb*=mix(1.,.62+.42*fB.a,nk);}normal=dent(normal,mq,(mB.rg*2.-1.)*(iron?.4:mt>1.5&&mt<2.5?.62:1.));roughnessFactor=mB.b;}if(mtl>.5&&mt>4.5)roughnessFactor=.12;else if(mtl>.5){vec3 rn=(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz;diffuseColor.rgb*=.5+1.25*smoothstep(-.35,.2,rn.y)*(1.-.45*smoothstep(.35,.9,rn.y));}\n//WX').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(mt>5.5){float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float fh=clamp(vD.x*2.6,0.,1.);totalEmissiveRadiance+=mix(mix(vec3(.95,.07,.001),vec3(1.6,.30,.018),nv*nv),mix(vec3(.5,.022,.001),vec3(1.05,.09,.002),nv),fh)*gl;}else totalEmissiveRadiance+=vColor.rgb*(vColor.r>vColor.b?vColorK:vec3(1.))*gl*(1.-snK*.8);if(mt>4.5&&mtl>.5){vec3 vd=normalize(vViewPosition);float fz=pow(1.-clamp(dot(normal,vd),0.,1.),2.5);vec3 rn=(vec4(reflect(-vd,normal),0.)*viewMatrix).xyz;float st=(vW.x+vW.z)*2.3+vW.y*3.1+dot(rn,vec3(2.,1.,2.)),bn=smoothstep(.1,.5,sin(st)*.6+sin(st*2.7+1.)*.4);totalEmissiveRadiance+=uSky*vec3(.6,.86,1.05)*(.03+.5*fz+.15*bn)*(1.-.85*uLamp);}\n//LAMP');
      if (f.ground) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 sp=texture2D(uSplat,${uvS}).rgb;if(max(abs(vW.x-16.),abs(vW.z-16.))>19.96)sp=vec3(0.,smoothstep(-.02,-.3,vW.y),0.);vec3 n1=texture2D(uNoise,vW.xz*.045).rgb,n2=texture2D(uNoise,vW.xz*.31).rgb;vec2 gu=vW.xz*.62,gv=mat2(.80,.60,-.60,.80)*vW.xz*.39+.4;
          vec4 gA=texture(uMatA,vec3(gu,5.)),gB=texture(uMatA,vec3(gv,5.)),sA=texture(uMatA,vec3(vW.xz*.55,4.));float gm=smoothstep(.35,.65,n2.r+(gB.a-gA.a)*.7);vec4 gt=mix(gA,gB,gm);
          vec3 gr=gt.rgb*2.*vec3(.180,.222,.082);gr*=mix(vec3(.58,.74,.68),vec3(1.05,.98,.84),smoothstep(.3,.7,n1.r));gr=mix(gr,dot(gr,vec3(.3,.6,.1))*vec3(1.62,1.12,.52),smoothstep(.54,.74,n1.g*.6+n2.g*.4+(gt.a-.5)*.25)*.6);gr*=.82+.36*n1.r;gr*=uSea.x*vec3(.92,1.12,.8)+uSea.y+uSea.z*vec3(1.34,.98,.58)+uSea.w*mix(vec3(1.02,.80,.86),vec3(1.62,1.06,.98),smoothstep(.35,.62,n2.r*.6+n1.g*.4));
          float ed=(n2.r-.5)*.55+(sA.a-gt.a)*.34+.05;float ea=smoothstep(.44,.56,sp.r+ed),wr=smoothstep(.12,.5,sp.r+ed*.8),bd=smoothstep(.34,.7,sp.b+ed),wt=smoothstep(.3,.5,sp.g+ed*.35);
          vec3 soil=mix(vec3(.27,.195,.118),vec3(.39,.30,.19),n2.g*.7+n1.g*.3)*sA.rgb*2.;
          vec3 c=mix(gr,gr*vec3(1.05,.88,.62),wr*.6);c=mix(c,soil,ea);c=mix(c,mix(soil*.72,gr*.6,.3),bd*.85);vec3 mud=vec3(.43,.38,.26)*mix(vec3(1.),sA.rgb*2.,.6);c=mix(c,mud,wt);if(uSea.z>.01){vec3 lv=texture2D(uNoise,vW.xz*.9+.37).rgb;float on=smoothstep(.56,.62,lv.g)*smoothstep(.12,.5,sp.b+(n2.r-.5)*.3)*(1.-wt)*uSea.z;c=mix(c,mix(vec3(.42,.13,.02),vec3(.62,.34,.05),smoothstep(.35,.65,lv.r)),on*.9);}if(uSea.x>.01){float on=smoothstep(.7,.74,texture2D(uNoise,vW.xz*1.3).g)*smoothstep(.4,.6,n1.r)*(1.-ea)*(1.-wt);c=mix(c,vec3(.95,.8,.84),on*uSea.x*.7);}
          float bare=max(max(ea,bd),wt);vec4 gN=texture(uMatB,bare>.5?vec3(vW.xz*.55,4.):gm>.5?vec3(gv,5.):vec3(gu,5.));vec2 gd=gN.rg*2.-1.;if(bare<=.5&&gm>.5)gd=gd*mat2(.80,.60,-.60,.80);c*=mix(.66,1.,gN.a);
          c*=mix(1.,.36,smoothstep(-.1,-.55,vW.y));diffuseColor.rgb=c;hold=ea*.95+sp.b*.3;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*vec3(gd.x*mix(.62,.9,bare)+(n1.g-.5)*.34+(n2.g-.5)*.2,0.,gd.y*mix(.62,.9,bare)+(n1.r-.5)*.34+(n2.r-.5)*.2));roughnessFactor=gN.b;micro=gN.a;\n//WX
          if(uPud>.01&&vW.y>-.06){vec3 pn=texture2D(uNoise,vW.xz*.1+.3).rgb;float lo=pn.r*.75+n1.r*.3+(n2.r-.5)*.07+ea*.1+bd*.05;puK=smoothstep(0.,.045,lo-(.98-.36*uPud))*(1.-wt)*smoothstep(.5,1.,ex)*(1.-smoothstep(.35,.8,uSnow));if(puK>0.){vec2 rp=rip(vW.xz*4.5)*uRain*.45;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.3,.32,.34),puK);roughnessFactor=mix(roughnessFactor,.06,puK);normal=normalize(mix(normal,normalize((viewMatrix*vec4(rp.x,1.,rp.y,0.)).xyz),puK));}}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n//LAMP');
      if (f.water) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
          float wt=max(abs(vW.x-16.),abs(vW.z-16.))>19.9?1.:texture2D(uSplat,${uvS}).g;vec2 w1=vW.xz*.19+vec2(.011,.04)*uT,w2=vW.zx*.52+vec2(-.05,.02)*uT+.4;float r1=texture2D(uNoise,w1).r,r2=texture2D(uNoise,w2).r;vec2 wg=vec2(texture2D(uNoise,w1+vec2(.02,0.)).r-r1,texture2D(uNoise,w1+vec2(0.,.02)).r-r1)+vec2(texture2D(uNoise,w2+vec2(0.,.02)).r-r2,texture2D(uNoise,w2+vec2(.02,0.)).r-r2);
          float dp=smoothstep(.42,1.,wt);diffuseColor.rgb=mix(vec3(.13,.20,.13),vec3(.012,.052,.056),dp);diffuseColor.a=mix(.28,.88,dp);{float ca=pow(1.-abs(r1+r2-1.)*1.7,9.);diffuseColor.rgb+=vec3(.20,.24,.16)*ca*(1.-dp)*uDay;}float fo=smoothstep(.1,0.,abs(wt-.47-.06*sin(uT*.9+vW.x*1.3+vW.z*.9)-(r2-.5)*.25))*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.82,.76),fo);diffuseColor.a=mix(diffuseColor.a,.8,fo);
          if(uRain>.01)wg+=rip(vW.xz*3.6)*uRain*.4;float ice=0.;if(uSnow>.3){vec3 fn=texture2D(uNoise,vW.xz*.09).rgb,fk=mix(texture2D(uNoise,vW.xz*.41).rgb,texture2D(uNoise,mat2(.6,.8,-.8,.6)*vW.xz*.153+fn.rg*.3).rgb,.55);ice=smoothstep(.0,.07,uSnow*1.35-.42-dp*.5-fn.r*.35);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.42,.58,.64),vec3(.8,.86,.92),smoothstep(.4,.62,fk.r*.6+fn.r*.4+uSnow*.15-dp*.12)),ice);diffuseColor.a=mix(diffuseColor.a,.94,ice);wg*=1.-ice*.95;}
          for(int i=0;i<6;i++){if(uFeet[i].w<.01)continue;vec2 d=vW.xz-uFeet[i].xy;float e=length(d);if(e>2.4)continue;float k=exp(-e*1.7)*uFeet[i].w*(1.-ice);wg+=d/max(e,.02)*cos(e*17.-uT*7.)*k*.11;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.8,.77),smoothstep(.09,.0,abs(e-.36-.05*sin(uT*6.+atan(d.x,d.y)*3.)))*.6*uFeet[i].w*(1.-ice));}
          for(int i=0;i<3;i++){if(uBoat[i].w<.5)continue;vec2 d=vW.xz-uBoat[i].xy;if(dot(d,d)>7.)continue;float a=uBoat[i].z,c=cos(a),s=sin(a);vec2 l=vec2(d.x*c-d.y*s,d.x*s+d.y*c)/vec2(.38,.98);float e=(length(l)-1.)*.62;if(e>-.2){float k=exp(-max(0.,e)*2.3)*(1.-ice);wg+=normalize(d+1e-4)*cos(e*20.-uT*2.7)*k*.05;float f1=smoothstep(.07,.0,abs(e-.05-.025*sin(uT*1.7+l.x*5.+l.y*3.)))*.45*(1.-ice);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.78,.74),f1);diffuseColor.a=mix(diffuseColor.a,.8,f1);}}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,ice);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(-wg.x*.6,1.,-wg.y*.6,0.)).xyz);wN=vec3(0.,1.,0.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);vec3 wv=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix),wm0=mix(uSky*.7,env(wv),.8);float wood=smoothstep(.40,.14,wv.y+(texture2D(uNoise,vec2(atan(wv.z,wv.x)*1.7,.3)).r-.5)*.34);wm0=mix(wm0,vec3(.030,.052,.034)*(.25+.75*uDay)+uEnvH*.10,wood*.72);totalEmissiveRadiance+=wm0*(.035+.9*fr)*(1.-ice*.7);\nfloat gm=pow(max(0.,dot(normalize(wv+vec3(wg.x,0.,wg.y)*1.6),uSunD)),90.);totalEmissiveRadiance+=vec3(.55,.68,1.)*gm*smoothstep(.45,.8,r2)*(1.-uDay)*(1.-ice)*1.4;\nif(uLamp>.01){vec2 sd=normalize(vW.xz-cameraPosition.xz);vec3 st=vec3(0.);for(int i=1;i<5;i++)st+=texture2D(uGlowT,(vW.xz+sd*float(i)*.55+wg*2.+4.)/40.).rgb*(1.-float(i)*.16);totalEmissiveRadiance+=st*st*(.05+.9*fr)*uLamp*.55*(1.-ice*.6);}\n//LAMP');
      if (f.leaf || f.mini) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n//WX').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${f.mini ? 'totalEmissiveRadiance*=(.85+.15*uDay)*(1.-snK);' : ''}\n//LAMP`);
      if (f.mini) fs = fs.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,uSat);diffuseColor.rgb+=(vec3(.5)*.055+diffuseColor.rgb*.6)*smoothstep(.12,.0,lu)*(1.-.55*uDay);}');
      if (f.die) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + DIE.color).replace('//WX', DIE.normal + '\n//WX').replace('//LAMP', DIE.glow + '\n//LAMP');
      // Creases: the four nearest half-size samples that lie at this pixel's own depth.
      if (!f.leaf && !f.water) fs = fs.replace('#include <aomap_fragment>', `if(uAOk>.5){vec2 q=gl_FragCoord.xy*uAOs-.5;ivec2 b=ivec2(floor(q)),m=textureSize(uAO,0)-1;vec2 t=fract(q);float sw=1e-4,sa=1e-4;for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1);vec2 s=texelFetch(uAO,clamp(b+o,ivec2(0),m),0).rg;float k=(o.x==1?t.x:1.-t.x)*(o.y==1?t.y:1.-t.y)+.02;k*=exp(-abs(s.g-vViewPosition.z)*14./(1.+vViewPosition.z*.08))+1e-4;sa+=s.r*k;sw+=k;}
          float ao=clamp(sa/sw,0.,1.);${f.detail ? 'if(vD.z>4.9)ao=1.;' : ''}vec3 ac=pow(vec3(ao),vec3(.92,1.04,1.1));reflectedLight.indirectDiffuse*=mix(vec3(.34),vec3(1.),ac*ac);reflectedLight.indirectSpecular*=ac;reflectedLight.directDiffuse*=mix(vec3(1.),ac,.45);totalEmissiveRadiance*=mix(vec3(1.),ac,.75);}`);
      fs = fs.replace('#include <shadowmap_pars_fragment>', SHADOW).replace(!f.leaf && !f.water ? 'if(uAOk>.5){vec2 q=' : '#include <aomap_fragment>', s => ambience(f) + (s[0] === '#' ? '' : s));
      // Rain darkens and glosses whatever the sky can see; snow settles on what faces up. On minis it leaves out what is white already
      // (hair, beards, fur, a snow golem), where it only looked like dirt, and skin, so that faces stay faces.
      fs = fs.replace('//WX', `wN=inverseTransformDirection(${std ? 'nonPerturbedNormal' : 'normal'},viewMatrix);float ex=1.;if(uIn>.5){vec2 ip=vW.xz+wN.xz*.1;inK=smoothstep(.9,.98,texture2D(uSplat,(ip-(${LO}.))/${SPAN}.).b)*smoothstep(.12,.35,texture2D(uCover,vec2(ip.x+4.,36.-ip.y)/40.).r*12.-1.-vW.y);}
          if(uWet+uSnow>.001){vec2 cu=vec2(vW.x+wN.x*.3+4.,36.-vW.z-wN.z*.3)/40.;${f.leaf || f.mini ? 'ex=1.-smoothstep(.12,.4,texture2D(uCover,cu).r*12.-1.-vW.y);' : f.ground ? 'vec3 cn=texture2D(uNoise,vW.xz*.9).rgb-.5;vec3 ch=vec3(texture2D(uCover,cu+cn.xy*.008+vec2(.0014,.0012)).r,texture2D(uCover,cu+cn.yz*.011+vec2(-.0022,.0004)).r,texture2D(uCover,cu-cn.zx*.009+vec2(.0008,-.0018)).r)*12.-1.-vW.y;ex=1.-dot(smoothstep(.12,.4,ch),vec3(.3334));' : 'vec2 cn=texture2D(uNoise,vW.xz*.9).rg-.5;vec2 ch=vec2(texture2D(uCover,cu+cn*.007).r,texture2D(uCover,cu-cn.yx*.01).r)*12.-1.-vW.y;ex=1.-dot(smoothstep(.12,.4,ch),vec2(.5));'}wtK=uWet*ex*(.45+.55*clamp(wN.y+.3,0.,1.));diffuseColor.rgb*=1.-${f.mini ? '.3' : f.leaf ? '.22' : '.4'}*wtK;
          ${f.ground ? SNOW : `if(uSnow>${f.die ? '9.' : '.001'}){vec3 sn=mix(texture2D(uNoise,vW.xz*.37).rgb,texture2D(uNoise,mat2(.74,.67,-.67,.74)*vW.xz*.137+.3).rgb,.5);${f.detail ? 'if(wN.y<.93)sn=mix(sn,texture2D(uNoise,vec2(vW.x+vW.z,vW.y*1.4+vW.x-vW.z)*.42).rgb,.75);' : ''}float am=uSnow*ex*1.25-(1.-wN.y)*${f.mini ? '2.6' : f.leaf ? '1.25' : '1.1'}-(sn.r*.6+sn.g*.4)*.45${std ? '-hold' : ''};snK=smoothstep(0.,${f.mini ? '.4' : '.22'},am);${f.mini ? 'vec3 dc=diffuseColor.rgb;float lo=min(dc.r,min(dc.g,dc.b)),hi=max(dc.r,max(dc.g,dc.b));snK*=(1.-smoothstep(.2,.42,lo))*(1.-smoothstep(.26,.4,dc.r)*smoothstep(.36,.5,dc.g/max(hi,.01))*step(dc.b,dc.g)*step(dc.g,dc.r)*smoothstep(.2,.32,dc.b/max(hi,.01)));' : ''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.585,.67)*(.84+.3*sn.g)*(1.+.35*(1.-uDay)),snK);}`}
          ${std ? `roughnessFactor=mix(roughnessFactor,.27,wtK*.85);roughnessFactor=mix(roughnessFactor,.86,snK);${f.ground ? '' : 'normal=normalize(mix(normal,nonPerturbedNormal,snK*.75));'}` : ''}}`)
        .replace('//LAMP', `${std && !f.water ? 'if(wtK+puK>.01){float fz=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);vec3 wr=env(inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix));totalEmissiveRadiance+=wr*(1.-snK)*(wtK*(.015+.3*fz)*max(wN.y,0.)+puK*(.2+.8*fz));}' : ''}
          if(uLamp>.01){vec3 gw=texture2D(uGlowT,(vW.xz+wN.xz*.4+4.)/40.).rgb*2.;${f.leaf || f.water ? '' : 'vec3 lsL=vec3(0.);gw=lampShade(vW,wN,gw,lsL);'}{float gL=max(gw.r,max(gw.g,gw.b));gw/=1.+.3*gL*gL;}vec2 gp=(vW.xz+wN.xz*.4+4.)/40.;const vec3 GL=vec3(.42,.3,.28);float g0=dot(texture2D(uGlowT,gp).rgb,GL)*1.5;vec2 gd2=vec2(dot(texture2D(uGlowT,gp+vec2(.0085,0.)).rgb,GL),dot(texture2D(uGlowT,gp+vec2(0.,.0085)).rgb,GL))*1.5-g0;vec3 lN=inverseTransformDirection(normal,viewMatrix),lL=normalize(vec3(gd2.x*9.,clamp(1.15-vW.y,-.7,.8)*.55+.12,gd2.y*9.));float lw=max(0.,dot(lN,lL)*.72+.28);gw*=.30+1.25*lw*lw;vec3 wm=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.4,.5,.1))*vec3(1.12,.97,.8),.6);glK=max(gw.r,max(gw.g,gw.b))*uLamp;totalEmissiveRadiance+=(wm+wtK*.05+puK*.12)*gw*sqrt(gw)*uLamp*1.12*exp(-max(0.,vW.y-1.25)*.95)*(.95+.05*sin(uT*9.+vW.x)*sin(uT*5.3));${f.leaf || f.water ? '' : 'totalEmissiveRadiance+=wm*lsL*uLamp*1.5;'}}`);
      sh.fragmentShader = fs.replace(DIT, `${DIT}
          if(uCloud>.01)gl_FragColor.rgb*=1.-uCloud*.5*smoothstep(.5,.68,texture2D(uNoise,vW.xz*.014+uT*vec2(.006,.002)).r);
          if(uDay<.99){float nl=dot(gl_FragColor.rgb,vec3(.35,.5,.15));gl_FragColor.rgb=mix(gl_FragColor.rgb,nl*vec3(.78,.98,1.42)+vec3(.006,.012,.03),(1.-uDay)*${f.mini ? '.3' : '.62'}*(1.-.9*inK)*(1.-smoothstep(.02,.45,glK))${f.detail ? '*(1.-step(4.5,vD.z)*.9)' : ''});}
          if(uHi>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.92,.84),uHi*(.8+.2*sin(uT*4.)));
          if(uFogOn>${f.die ? '9.' : '.5'}){vec2 fq=vW.xz+.16*vec2(sin(vW.z*5.+vW.x*2.),sin(vW.x*4.3-vW.z));float fg=smoothstep(.54,.74,texture2D(uFogT,fq/${W}.).r)*step(max(abs(vW.x-16.),abs(vW.z-16.)),18.);float cl=.5+.5*sin(vW.x*.9+sin(vW.z*.7)*2.)*sin(vW.z*.8+sin(vW.x*.5)*2.);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.30,.33,.43),vec3(.40,.43,.54),cl)*(.35+.65*uDay),fg*uFogA);}
          if(uMist>.005){float mi=uMist*(1.-exp(-max(0.,length(cameraPosition-vW)-uNear)*.075))+uMist*uMist*.5*smoothstep(1.9,0.,vW.y)*smoothstep(.25,.75,texture2D(uNoise,vW.xz*.035+uT*vec2(.007,.003)).r);gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,min(mi,.74));}
          vec2 hz=(vW.xz-16.)*(vW.xz-16.);float hd=sqrt(length(hz));gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,smoothstep(18.,37.,hd)*(.55+.45*smoothstep(30.,37.,hd)));${f.leaf || f.water || f.die ? '' : f.detail ? 'gl_FragColor.a=1.-clamp(gl*.62,0.,.95);' : 'gl_FragColor.a=1.;'}`);
    }; return m;
  }
  setFogMode(gm) { this.u.uFogA.value = gm ? 0.62 : 1; this.u.uSquash.value = gm ? 0 : 1; this.gm = gm; this.shadow(); }
  shadow() { this.castStale = true; this.r.shadowMap.needsUpdate = true; this.dirty = true; } // something that stands still changed its shadow
  shade() { this.r.shadowMap.needsUpdate = true; this.dirty = true; } // only minis, dice and things in the air moved
  // The shadow of everything that stands still is kept. While minis walk and dice roll only theirs are drawn, on top of a copy of it.
  splitShadow() {
    const r = this.r, R = r.shadowMap, all = R.render, still = { visible: true, children: [] }, moving = { visible: true, children: [] }; let kept = null, good = false;
    const copy = (a, b, n) => { const g = r.getContext(), f = t => r.properties.get(t).__webglFramebuffer; r.state.bindFramebuffer(g.READ_FRAMEBUFFER, f(a)); r.state.bindFramebuffer(g.DRAW_FRAMEBUFFER, f(b)); g.blitFramebuffer(0, 0, n, n, 0, 0, n, n, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST); r.state.bindFramebuffer(g.READ_FRAMEBUFFER, null); };
    R.render = (lights, scene, cam) => {
      if (!R.needsUpdate || !lights.length || scene !== this.s) return all.call(R, lights, scene, cam); const sh = this.sun.shadow, n = sh.mapSize.x, was = r.clear; still.layers = moving.layers = scene.layers; moving.children = scene.children.filter(o => o.userData.live); this.casts = (this.casts || 0) + 1;
      const base = () => { still.children = scene.children.filter(o => !o.userData.live); R.needsUpdate = true; all.call(R, lights, still, cam); };
      if (this.castStale || !sh.map) { this.castStale = good = false; base(); }
      else { if (!kept || kept.width !== n) { kept?.dispose(); kept = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); r.initRenderTarget(kept); good = false; } if (!good) { base(); copy(sh.map, kept, n); good = true; } else copy(kept, sh.map, n); }
      if (moving.children.length) { r.clear = () => {}; R.needsUpdate = true; try { all.call(R, lights, moving, cam); } finally { r.clear = was; } } R.needsUpdate = false;
    }; this.dropCast = () => { kept = null; good = false; };
  }

  resize() { const w = this.vw = innerWidth, h = this.vh = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.moveCam(); }
  moveCam() {
    const O = this.orbit, L = this.hero ? null : this.lean; O.dist = clamp(O.dist, 4.5, 58); O.x = clamp(O.x, 0, W); O.z = clamp(O.z, 0, W); const o = this.seat = L ? { x: O.x + (L.x - O.x) * L.k * 0.85, z: O.z + (L.z - O.z) * L.k * 0.85, yaw: O.yaw + L.turn, tilt: O.tilt - L.drop, dist: Math.max(4.5, O.dist * L.zoom) } : O;
    // Closer means flatter, so there is no separate tilt control to find room for.
    const base = clamp(0.42 + 0.5 * Math.min(1, (o.dist - 5) / 34) + o.tilt, 0.12, 1.5), y = this.view.level * H * 0.8 + 0.3, { cut, level } = this.view;
    // Never look out from inside a house: rise until the eye is clear of every roof.
    const eye = e => { const x = o.x + Math.sin(o.yaw) * Math.cos(e) * o.dist, z = o.z + Math.cos(o.yaw) * Math.cos(e) * o.dist, h = y + Math.sin(e) * o.dist; return !this.w.of('b').some(b => h < (cut && level < storeys(b) ? (level + 1) * H : b.h + roofRise(b)) + 0.5 && inside(b, x, z, 0.6)); };
    let want = base; while (want < 1.45 && !eye(want)) want += 0.04; this.rise = want - base; if (calm.matches || this.risen === undefined) this.risen = this.rise; const el = this.seatEl = base + this.risen;
    this.cam.position.set(o.x + Math.sin(o.yaw) * Math.cos(el) * o.dist, y + Math.sin(el) * o.dist, o.z + Math.cos(o.yaw) * Math.cos(el) * o.dist); { const q = this.hk * this.hk * (3 - 2 * this.hk), at = V2.set(o.x, y, o.z); if (q > 0 && (this.heroAt || this.minis.get(this.hero))) { const [eye2, to] = this.shoulder(); this.cam.position.lerp(eye2, q); at.lerp(to, q); } const fov = 34 + 22 * q, near = 0.5 - 0.38 * q; if (Math.abs(this.cam.fov - fov) > 0.01 && !document.body.classList.contains('film')) { this.cam.fov = fov; this.cam.near = near; this.cam.updateProjectionMatrix(); } this.cam.lookAt(at); } if (L && (L.sx || L.sy)) { this.cam.translateX(L.sx * o.dist * 0.05); this.cam.translateY(L.sy * o.dist * 0.05); } this.cam.updateMatrixWorld();
    this.camMoved = true; this.dirty = true;
  }
  settleCam() { // what follows from where the camera is: once per picture, however often it moved
    if (!this.camMoved) return; this.camMoved = false; const o = this.seat, el = this.seatEl;
    // The shadow map covers only what is on screen, so it sharpens as you move in.
    const R = o.dist < 13 && !this.hero ? 11 : o.dist < 24 ? 17 : 26, st = R / 4, sx = Math.round(o.x / st) * st, sz = Math.round(o.z / st) * st, k = [R, sx, sz].join(), sun = this.sun;
    if (k !== this.sunKey) { this.sunKey = k; this.sunBox = [R, sx, sz]; this.placeSun(); }
    this.u.uNear.value = o.dist * 0.72; for (const e of this.ents.values()) for (const m of [e.a, e.b]) { const c = m.geometry.boundingSphere?.center; if (c) m.userData.d = c.distanceToSquared(this.cam.position); }
    if (this.grove && (!this.seenAt || Math.hypot(o.x - this.seenAt[0], o.z - this.seenAt[1]) > 1.2 || Math.abs(o.yaw - this.seenAt[2]) > 0.06 || Math.abs(o.dist / this.seenAt[3] - 1) > 0.06 || el !== this.seenAt[4] && Math.abs(el - this.seenAt[4]) > 0.04)) this.recull = true;
    if (this.view.cut) { const f = this.facing(); if (f !== this.face) this.needBuild = true; } this.dirty = true;
  }
  placeSun(turned) {
    if (!this.sunBox || !this.sky) return; const [R, x, z] = this.sunBox, d = this.sky.sunDir, sun = this.sun, c = sun.shadow.camera; sun.target.position.set(x, 0, z); sun.position.set(x + d.x * 45, d.y * 45, z + d.z * 45); sun.target.updateMatrixWorld();
    this.u.uSoft.value.y = 1 / (2 * R); Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 95 }); c.updateProjectionMatrix(); this.shadow(); if (turned) this.recull = true;
  }
  facing() { const c = [Math.sin(this.orbit.yaw), Math.cos(this.orbit.yaw)]; return this.w.of('b').map(b => edges(b).map(e => +(Math.sin(e.a) * c[0] + Math.cos(e.a) * c[1] > 0.2)).join('')).join(); }
  setView(v) { Object.assign(this.view, v); this.needBuild = true; this.moveCam(); }
  queue() { this.needBuild = true; }
  // Houses with an open door show the room behind it: { house: storeys }. So do the houses joined to them, as their rooms are one.
  peeks() {
    const m = new Map(), bs = this.w.of('b'); if (this.view.cut) return m; const add = (i, f) => m.set(i, (m.get(i) || new Set()).add(f));
    for (const e of this.doors) if (!e.d.in && (e.k > 0 || this.w.open(e.d.id) || this.near(e.d))) { const b = this.w.o.get(e.d.id.split(':')[0]), f = Math.round(e.d.y / H); if (!b || b.ru) continue; add(b.id, f); for (const o of bs) if (o !== b && !o.ru && f < storeys(o) && Math.hypot(o.x - b.x, o.z - b.z) < (o.w + o.d + b.w + b.d) / 3.4 && edges(b).some(q => clipEdge(q, o))) add(o.id, f); }
    return m;
  }

  // Bring meshes in line with the scene. Each entry has a signature of everything
  // its shape depends on, so a drag only rebuilds that object and its neighbours.
  rebuild(instant) {
    this.before?.(); const w = this.w; if (w.stale) w.derive(); const { level, cut } = this.view, cam = [Math.sin(this.orbit.yaw), Math.cos(this.orbit.yaw)], bs = w.of('b'), seen = new Set(), peek = this.peek = this.peeks(), now = instant || this.fresh || calm.matches ? -1 : this.u.uT.value; this.fresh = false; const t0 = performance.now(), lazy = this.live && t0 - (this.fullAt || 0) < 170; if (!lazy) this.fullAt = t0; this.face = cut ? this.facing() : '';
    const near = o => { const q = bbox(o); return bs.filter(b => { const r = (b.w + b.d) / 2 + 0.6; return b.x > q[0] - r && b.x < q[2] + r && b.z > q[1] - r && b.z < q[3] + r; }).map(ref).join(); }, waters = w.of('water').map(ref).join(), paths = w.of('path').map(ref).join();
    const ent = (key, sig, vk, make, lead = 0) => {
      seen.add(key); let e = this.ents.get(key); if (e && (e.sig === sig && e.vk === vk || lazy && key.slice(1).split(':')[0] !== this.live)) return 0; const g = this.geo, l = this.lgeo, first = !e;
      if (!e) { const mk = (m, d) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), m); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = d; if (d === this.mats.solidD) { o.layers.enable(1); o.layers.enable(2); } this.s.add(o); return o; }; e = { a: mk(this.mats.solid, this.mats.solidD), b: mk(this.mats.leaf, this.mats.leafD) }; this.ents.set(key, e); }
      const at = !first && e.vk !== vk ? -1 : now; g.start(e.ga, at, first ? lead : 0); l.start(e.gb, at, first ? lead : 0); e.out = make(g, l); e.glows = glowsOf(g); g.to(e.a); l.to(e.b); e.ga = g.born; e.gb = l.born; e.pops = e.pops || g.pops || l.pops; e.key = key; this.skin(e); e.sig = sig; e.vk = vk; if (at >= 0) this.popEnd = this.u.uT.value + (first ? 0.7 + lead * 8 : 0.7); this.changed = true; return 1;
    };
    for (const b of bs) {
      const nb = bs.filter(o => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < (o.w + o.d + b.w + b.d) / 1.4).map(ref), st = w.of('p').filter(p => p.t === 'stairs' && inside(b, p.x, p.z)).map(ref), c = cut && level < storeys(b);
      ent('b' + b.id, [ref(b), nb, '/', st, JSON.stringify(w.openings.get(b.id))].join(), (c ? level + edges(b).map(e => +(Math.sin(e.a) * cam[0] + Math.cos(e.a) * cam[1] > 0.2)).join('') + innerWalls(b).filter(q => q.f === level).map(q => +lowIn(q, cam)).join('') : '') + (w.lit(b.id) ? '' : 'x') + (peek.has(b.id) ? 'o' + [...peek.get(b.id)] : ''), (g, l) => { if (!b.ru) return buildHouse(w, b, g, l, cut ? { level, cam } : null, peek.get(b.id)); const a = strHash(b.id), o = buildHouse(w, b, g, l, { level: 0, cam: [Math.sin(a), Math.cos(a)] }); for (let i = 0; i < g.n; i++) { const q = i * 4, v = (g.c[q] * 0.3 + g.c[q + 1] * 0.6 + g.c[q + 2] * 0.1) * 0.3; for (let k = 0; k < 3; k++) g.c[q + k] = v + g.c[q + k] * 0.08; } o.length = 0; o.doors = []; o.panes = []; l.n = 0; return o; }, 0.13);
    }
    this.doors = []; for (const b of bs) for (const d of this.ents.get('b' + b.id)?.out.doors || []) { const key = 'd' + d.id; ent(key, JSON.stringify(d), '', g => buildDoor(d, g)); const e = this.ents.get(key); if (!e) continue; e.d = d; e.k ??= w.open(d.id) ? 1 : 0; this.doors.push(e); this.leaf(e); }
    for (const f of w.of('fence')) ent('f' + f.id, [ref(f), waters, near(f), JSON.stringify([w.fences.get(f.id)].map(q => [q.runs, q.gates, q.corner, q.P[0], q.P[q.P.length - 1]]))].join(), '', (g, l) => buildFence(w, f, g, l));
    for (const p of w.of('path')) ent('s' + p.id, [ref(p), waters, near(p)].join(), '', g => buildPath(w, p, g));
    for (const q of w.of('water')) ent('k' + q.id, [ref(q), waters, paths].join(), '', (g, l) => shoreRocks(w, q, g, l));
    for (const b of w.bridges) ent('g' + b.id, b.w + b.p.map(p => p.map(v => v.toFixed(2))).join(), '', g => buildBridge(b, g));
    for (const p of w.of('p')) {
      // Furniture under a roof is not built, drawn or lit until somebody looks inside.
      const key = 'p' + p.id, old = this.ents.get(key), sf = w.surface(p.x, p.z, p.t === 'stairs' ? 0 : p.f), indoor = sf.b && !sf.deck, open = indoor && cut && level < storeys(sf.b), peep = indoor && !cut && !!peek.get(sf.b.id)?.has(sf.f), hung = open && WALLED.has(p.t) && (p.t !== 'lamp' || propContext(w, p, sf).wall) && Math.sin(p.a) * cam[0] + Math.cos(p.a) * cam[1] > 0.2;
      const hide = indoor ? !peep && !open || hung || (p.t === 'stairs' || peep ? false : sf.f !== level) : cut && sf.f > level; if (hide) { if (old) { seen.add(key); old.a.visible = old.b.visible = false; } continue; }
      if (!old && now >= 0 && key.slice(1) !== this.live && performance.now() - t0 > 14) { this.more = true; continue; } // the rest follow next frame
      const c = propContext(w, p, sf); if (p.t === 'kitchen' && open && Math.sin(p.a) * cam[0] + Math.cos(p.a) * cam[1] > 0.2) c.low = 1; const y = p.t === 'stairs' ? 0 : c.wet && p.t === 'boat' ? -0.1 : sf.y, sig = JSON.stringify(c); if (!w.lit(p.id)) c.off = 1;
      ent(key, [ref(p), y.toFixed(3), sig].join(), (p.t === 'stairs' && cut ? level : '') + (c.off ? 'x' : ''), (g, l) => buildProp(c, p, g, l, y, cut ? level : null)); const e = this.ents.get(key); if (!e.at || e.sig !== e.at.sig) e.at = { sig: e.sig, x: p.x, z: p.z, a: p.a, y }; this.shift(e, p, y); e.peep = peep; e.a.visible = true; e.b.visible = e.b.geometry.index.count > 0;
    }
    for (const [k, e] of this.ents) if (!seen.has(k)) { for (const m of [e.a, e.b]) { this.s.remove(m); m.geometry.dispose(); } this.ents.delete(k); this.changed = true; }
    this.smoke = []; this.fires = []; const lamps = []; for (const [k, e] of this.ents) if (e.out) { if (k[0] === 'b') this.smoke.push(...e.out); else if (k[0] === 'p' && e.a.visible && !e.peep) { this.fires.push(...e.out.fires); e.out.lights.forEach(([x, z, r, q, y, hue], i) => lamps.push([x, z, r, q, y, k.slice(1), k + '.' + i, hue, e.out.fires.length > 0])); } } this.lamps = lamps;
    lamps.push(...this.spells.lights, ...this.blaze.lights); this.fires.push(...this.blaze.hot); if (!lazy) { const gk = JSON.stringify(lamps) + cut + (cut && level) + bs.map(b => +w.lit(b.id)).join('') + [...peek.keys()] + this.doors.map(e => +w.open(e.d.id)).join('') + bs.map(ref).join() + [...w.openings.values()].map(l => l.length).join(); if (gk !== this.glowKey) { this.glowKey = gk; this.lamplight(lamps); } this.roofs(cut, level, bs); }
    const land = waters + '/' + paths; if (!lazy && land !== this.landKey) { this.landKey = land; this.shape(); } const lay = land + '/' + bs.map(ref).join() + '/' + w.of('t').map(ref).join() + '/' + w.of('fence').map(ref).join() + '/' + w.of('p').filter(p => !p.h && !p.f).map(ref).join(); if (!lazy && lay !== this.layKey) { this.layKey = lay; this.paint(); this.strewn = null; } const strewn = w.of('p').filter(p => !p.h && !p.f).map(ref).join(); if (!lazy && strewn !== this.strewn) { this.strewn = strewn; this.plant(now); }
    { const H = [], cutH = cut ? (level + 1) * 1.5 + 0.1 : 99; for (const [k, e] of this.ents) if (e.glows?.length && e.a.visible && !e.peep) { const m = e.a; for (const [x, y, z, r, kd] of e.glows) { if (y > cutH || !kd && cut) continue; V1.set(x, y, z).applyMatrix4(m.matrixWorld); H.push([V1.x, V1.y, V1.z, r, kd]); } } for (const [x, y, z, on] of this.fires) H.push([x, y - 0.12, z, 0.95, 2]); this.halos.set(H); }
    this.coverDirty = true; this.hiKey = ''; this.cost = performance.now() - t0; this.builtAt = performance.now(); this.shadow(); if (this.more) { this.more = false; this.needBuild = true; }
  }
  // Between rebuilds a piece follows its house by moving the finished mesh.
  shift(e, p, y) { const q = e.at, da = p.a - q.a, c = Math.cos(da), s = Math.sin(da); for (const m of [e.a, e.b]) { m.rotation.y = da; m.position.set(p.x - q.x * c - q.z * s, y - q.y, p.z + q.x * s - q.z * c); m.updateMatrixWorld(); } }
  leaf(e) { const d = e.d; e.at = { x: d.x, z: d.z, a: 0, y: 0 }; this.shift(e, { x: d.x, z: d.z, a: -1.8 * e.k }, 0); }
  // A soft top-down map of warm light, so any number of lamps costs one lookup.
  lamplight(lamps) {
    const c = this.glowC.getContext('2d'), S = 512 / SPAN, at = v => (v - LO) * S, blob = (x, z, r, k, y, id, key, hue) => { const g = c.createRadialGradient(at(x), at(z), 0, at(x), at(z), r * S), q = a => `rgb(${(hue || LAMP).map(v => Math.min(255, v * k * a) | 0).join()})`; g.addColorStop(0, q(0.8)); g.addColorStop(0.25, q(0.55)); g.addColorStop(0.6, q(0.2)); g.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = g; c.fillRect(at(x - r), at(z - r), 2 * r * S, 2 * r * S); };
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.globalCompositeOperation = 'lighter';
    for (const e of this.doors) if (!e.d.in && this.w.open(e.d.id) && this.w.lit(e.d.id.split(':')[0])) blob(e.d.cx + Math.sin(e.d.a) * 1.1, e.d.cz + Math.cos(e.d.a) * 1.1, 1.7, 0.7);
    for (const b of this.w.of('b')) if (this.w.lit(b.id)) { blob(b.x, b.z, Math.max(b.w, b.d) * 0.62, 0.55); const es = edges(b); for (const o of this.w.openings.get(b.id) || []) if (o.k !== 'none' && o.f < 2) { const e = es[o.e], q = 0.55 + o.f * 0.5; blob(e.x + Math.cos(e.a) * o.u + Math.sin(e.a) * q, e.z - Math.sin(e.a) * o.u + Math.cos(e.a) * q, 1.25 + o.f * 0.5, o.f ? 0.32 : 0.6); } } for (const l of lamps) { blob(...l); if (l[8]) blob(l[0], l[1], 1.7, l[3] * 0.85, 0, 0, 0, EMBER); }
    for (const b of this.w.of('b')) if (this.w.lit(b.id) && (this.view.cut ? this.view.level < storeys(b) : this.peek?.has(b.id))) { c.save(); c.translate(at(b.x), at(b.z)); c.rotate(-b.a); c.fillStyle = 'rgb(56,35,17)'; c.beginPath(); if (b.rd) c.arc(0, 0, b.w / 2 * S, 0, 7); else c.rect(-b.w / 2 * S, -b.d / 2 * S, b.w * S, b.d * S); c.fill(); c.restore(); } this.glowT.needsUpdate = true;
  }
  roofs(cut, level, bs) { // opened houses still keep the weather out
    const g = this.geo; g.reset(); if (cut) for (const b of bs) if (level < storeys(b) && !b.ru) { g.frame(b.x, 0, b.z, b.a); const h = (level + 1) * H + 0.6; if (b.rd) g.lathe(0, h, 0, [[b.w / 2 - 0.05, 0], [0, 0.01]], 0, 16); else g.box(0, h, 0, b.w - 0.1, 0.05, b.d - 0.1, 0, { b: 0 }); } g.to(this.proxy);
  }
  undress(on) { // plain depth materials for the contact-shading pass, then the real ones again
    if (on) { const l = this.bare = []; this.s.traverseVisible(o => { if (o.isMesh && o.layers.mask & 4) { l.push([o, o.material]); o.material = o.customDepthMaterial || o.userData.dm; } }); } else { for (const [o, m] of this.bare || []) o.material = m; this.bare = null; }
  }
  coverPass() { // height of the topmost surface, seen from above: what rain and snow can reach
    const r = this.r, q = r.shadowMap.needsUpdate, s = this.s; this.coverDirty = false; this.coverAt = performance.now(); r.shadowMap.needsUpdate = false; s.overrideMaterial = this.coverMat; r.setRenderTarget(this.coverRT); r.setClearColor(0, 1); r.clear(); r.render(s, this.coverCam); r.setRenderTarget(null); s.overrideMaterial = null; r.shadowMap.needsUpdate = q;
  }
  skin(e) { const on = this.hi && e.key.slice(1).split(':')[0] === this.hi && e.key[0] !== 'k'; e.a.material = on ? this.mats.solidHi : this.mats.solid; e.b.material = on ? this.mats.leafHi : this.mats.leaf; }
  highlight(o) { // glow on the picked thing; lines also get a ribbon along their course
    const k = o ? ref(o) + '' : '-'; if (k === this.hiKey) return; this.hiKey = k; this.hi = o?.id || null; for (const e of this.ents.values()) this.skin(e); const line = o && (o.k === 'path' || o.k === 'water' || o.k === 'fence'); this.ribbon.visible = !!line;
    if (line) { const c = curve(o), P = [], ix = [], r = Math.max(o.w / 2, 0.25); c.forEach(([x, z], i) => { const n = c.length - 1, a = c[i ? i - 1 : c.ring ? n - 1 : 0], b = c[i < n ? i + 1 : c.ring ? 1 : n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * r, nz = -(b[0] - a[0]) / l * r; P.push(x + nx, 0.09, z + nz, x - nx, 0.09, z - nz); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); this.ribbon.geometry.dispose(); this.ribbon.geometry = g; this.ribbon.material.side = THREE.DoubleSide; }
    this.dirty = true;
  }
  thumbs(types, make, n = 112) { // little portraits of the real models for the prop picker
    const r = this.r, rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), a = new THREE.Mesh(new THREE.BufferGeometry(), this.mats.thumb), b = new THREE.Mesh(new THREE.BufferGeometry(), this.mats.thumbL), sun = new THREE.DirectionalLight(0xfff0d8, 2.6), px = new Uint8Array(n * n * 4), out = {}, enc = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.min(1, (i / 255) ** 0.4545))), was = r.getClearAlpha(); a.frustumCulled = b.frustumCulled = false; sun.position.set(-2, 4, -3); s.add(a, b, sun, new THREE.HemisphereLight(0xe8f0ff, 0x9a8c74, 2.4)); const q = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    for (const t of types) { const g = this.geo, l = this.lgeo; g.reset(); l.reset(); if (make) make(t, g, l); else buildProp({ t, s: 5, b: ['garden', 'lamp', 'well', 'stall', 'cart', 'boat', 'rock', 'barrels', 'crates', 'fire', 'yuletree', 'snowman', 'sleigh'].includes(t) ? 0 : t === 'throne' ? 3 : 1, pal: 1, near: t === 'shelf' ? ['table'] : [], front: 1, back: 1, L: 0, R: 0, wall: +['art', 'banner', ...HANG].includes(t), n: 1, top: H, ns: 1, path: 0 }, { x: 0, z: 0, a: 0 }, g, l, 0, null); g.to(a); l.to(b); const c = a.geometry.boundingSphere, R = c.radius * (make ? 0.52 : 0.86); cam.position.set(c.center.x - R * 2.2, c.center.y + R * 2.1, c.center.z - R * 3.3); cam.lookAt(c.center); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, px); const [cv, x] = canvas(n, n), im = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const f = ((n - 1 - j) * n + i) * 4, d = (j * n + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = enc[px[f + k]]; im.data[d + 3] = px[f + 3]; } x.putImageData(im, 0, 0); out[t] = cv.toDataURL(); }
    r.setRenderTarget(null); r.setClearColor(0, was); r.shadowMap.needsUpdate = q; rt.dispose(); a.geometry.dispose(); b.geometry.dispose(); this.dirty = true; return out;
  }
  // Distance fields around water and paths, then the riverbed itself
  shape() {
    const w = this.w, stamp = (A, list, pad) => { A.fill(9); for (const o of list) { const r = o.w / 2 + pad; for (const [x, z] of curve(o)) { const i0 = Math.max(0, Math.ceil((x - r - LO) / CELL)), i1 = Math.min(GN - 1, Math.floor((x + r - LO) / CELL)), j0 = Math.max(0, Math.ceil((z - r - LO) / CELL)), j1 = Math.min(GN - 1, Math.floor((z + r - LO) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(LO + i * CELL - x, LO + j * CELL - z) - o.w / 2, k = j * GN + i; if (d < A[k]) A[k] = d; } } } };
    stamp(this.wetAt, w.of('water'), 0.9); stamp(this.pathAt, w.of('path'), 0.6); const po = this.ground.geometry.attributes.position, n = this.ax.length, c0 = this.ax.indexOf(LO);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const d = this.wetAt[j * GN + i], t = clamp((0.28 - d) / 0.8, 0, 1), p = clamp(-this.pathAt[j * GN + i] / 0.3, 0, 1); po.setY((j + c0) * n + i + c0, -0.6 * t * t * (3 - 2 * t) - (d > 0.3 ? p * 0.02 : 0)); }
    // A river that leaves the board runs on into the haze.
    const far = this.beyond = []; for (const o of w.of('water')) { const q = curve(o), n = q.length; if (n < 2 || q.ring) continue; for (const [a, b] of [[q[0], q[Math.min(3, n - 1)]], [q[n - 1], q[Math.max(0, n - 4)]]]) { if (Math.max(Math.abs(a[0] - 16), Math.abs(a[1] - 16)) < 18.5) continue; const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; far.push([a[0], a[1], a[0] + (a[0] - b[0]) / l * 46, a[1] + (a[1] - b[1]) / l * 46, o.w / 2]); } for (let i = 1; i < n; i++) if (Math.max(Math.abs(q[i][0] - 16), Math.abs(q[i][1] - 16)) > 19) far.push([...q[i - 1], ...q[i], o.w / 2]); }
    const c1 = c0 + GN; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (i >= c0 && i < c1 && j >= c0 && j < c1) continue; const d = this.offshore(this.ax[i], this.ax[j]), t = clamp((0.5 - d) / 1, 0, 1); po.setY(j * n + i, -0.6 * t * t * (3 - 2 * t)); }
    po.needsUpdate = true; this.ground.geometry.setIndex(this.fine); this.ground.geometry.computeVertexNormals(); this.water.visible = w.of('water').length > 0; this.planes();
  }
  // Most of the ground is flat. A flat block is drawn as a fan round its middle: the same picture with a tenth of the triangles. All points on
  // its rim stay, so it meets its neighbours without a gap. Snow lies uneven, so then every point is used.
  planes() {
    const g = this.ground.geometry, P = g.attributes.position, N = g.attributes.normal, n = this.ax.length, B = 14, ix = [], flat = k => P.getY(k) === 0 && N.getY(k) > 0.99999;
    for (let j0 = 0; j0 < n - 1; j0 += B) for (let i0 = 0; i0 < n - 1; i0 += B) { const j1 = Math.min(n - 1, j0 + B), i1 = Math.min(n - 1, i0 + B); let ok = true; for (let j = j0; j <= j1 && ok; j++) for (let i = i0; i <= i1; i++) if (!flat(j * n + i)) { ok = false; break; }
      if (!ok) { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } continue; }
      const c = ((j0 + j1) >> 1) * n + ((i0 + i1) >> 1), rim = []; for (let i = i0; i < i1; i++) rim.push(j0 * n + i); for (let j = j0; j < j1; j++) rim.push(j * n + i1); for (let i = i1; i > i0; i--) rim.push(j1 * n + i); for (let j = j1; j > j0; j--) rim.push(j * n + i0); rim.forEach((a, i) => ix.push(c, rim[(i + 1) % rim.length], a)); }
    this.plain.array.set(ix); this.plain.clearUpdateRanges(); this.plain.addUpdateRange(0, ix.length); this.plain.needsUpdate = true; this.plains = ix.length; this.pave();
  }
  pave() { const lean = this.plains && !(this.u.uSnow.value > 0), g = this.ground.geometry, want = lean ? this.plain : this.fine; if (g.index !== want || lean && g.drawRange.count !== this.plains) { g.setIndex(want); g.setDrawRange(0, lean ? this.plains : Infinity); } }
  offshore(x, z) { let d = 9; for (const [a, b, c, e, r] of this.beyond || []) { const u = c - a, v = e - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1); d = Math.min(d, Math.hypot(a + u * t - x, b + v * t - z) - r); } return d; } // how far from a river outside the board
  // Snow lifts the ground (see `li` in patch), so whoever stands on it is lifted as well. The same sums as in the shader.
  snowAt(x, z) {
    const T = this.u.uNoise.value.image, n = T.width, at = v => ((v % n) + n) % n, a = ((0.42 * x - 0.91 * z) * 0.031 + 0.2) * n - 0.5, b = ((0.91 * x + 0.42 * z) * 0.031 + 0.2) * n - 0.5, i = Math.floor(a), j = Math.floor(b), q = (p, r) => T.data[(at(r) * n + at(p)) * 4] / 255, u = a - i, v = b - j, r = (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v, p = clamp((this.far(this.pathAt, x, z) + 0.05) / 0.35, 0, 1);
    return this.u.uSnow.value * 0.06 * (0.35 + 0.65 * r) * p;
  }
  snowed() {
    const s = this.u.uSnow.value; for (const e of this.minis.values()) { const p = e.root.position, k = s && p.y > -0.05 && p.y < 0.03 ? `${p.x.toFixed(2)},${p.z.toFixed(2)},${s.toFixed(2)},${this.w.bd},${this.w.v}` : ''; if (k === e.snowKey) continue; e.snowKey = k; let h = 0; if (k) for (const [x, z] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) h = Math.max(h, this.snowAt(p.x + x, p.z + z)); e.tip.parent.position.y = h; }
  }
  far(A, x, z) { const i = Math.round((x - LO) / CELL), j = Math.round((z - LO) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? 9 : A[j * GN + i]; }
  paint() { // splat map: red path, green water, blue worn earth. Soft ramps; the shader roughens them.
    const c = this.gc.getContext('2d'), S = 1024 / SPAN, w = this.w, at = v => (v - LO) * S; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    const ramp = (list, ch) => { for (const o of list) { const q = curve(o); c.beginPath(); q.forEach(([x, z], i) => i ? c.lineTo(at(x), at(z)) : c.moveTo(at(x), at(z))); for (let k = 0; k < 8; k++) { c.strokeStyle = `rgb(${ch.map(v => v * 32).join()})`; c.lineWidth = Math.max(1, (o.w + 0.62 - k * 0.17) * S); c.stroke(); } } };
    ramp(w.of('path'), [1, 0, 0]); ramp(w.of('water'), [0, 1, 0]);
    for (const b of w.of('b')) for (let k = 0; k < 6; k++) { const g = 0.62 - k * 0.12; c.save(); c.translate(at(b.x), at(b.z)); c.rotate(-b.a); c.fillStyle = 'rgb(0,0,42)'; c.beginPath(); if (b.rd) c.arc(0, 0, (b.w / 2 + g) * S, 0, 7); else c.rect((-b.w / 2 - g) * S, (-b.d / 2 - g) * S, (b.w + 2 * g) * S, (b.d + 2 * g) * S); c.fill(); c.restore(); }
    for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) { const x = at(t.p[i]), z = at(t.p[i + 1]), r = 0.95 * t.p[i + 2] * S, g = c.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, 'rgb(0,0,115)'); g.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = g; c.fillRect(x - r, z - r, 2 * r, 2 * r); }
    for (const o of w.of('fence')) { const q = curve(o); c.beginPath(); q.forEach(([x, z], i) => i ? c.lineTo(at(x), at(z)) : c.moveTo(at(x), at(z))); for (let k = 0; k < 4; k++) { c.strokeStyle = 'rgb(0,0,32)'; c.lineWidth = (o.w + 0.42 - k * 0.12) * S; c.stroke(); } }
    for (const p of w.of('p')) if (!p.h && !p.f && !FLAT.has(p.t)) { const [a, b] = SIZE[p.t] || [0.3, 0.3]; c.save(); c.translate(at(p.x), at(p.z)); c.rotate(-p.a); for (let k = 0; k < 5; k++) { const e = 0.26 - k * 0.07; c.fillStyle = 'rgb(0,0,30)'; c.beginPath(); c.ellipse(0, 0, Math.max(0.03, a * 0.95 + e) * S, Math.max(0.03, b * 0.95 + e) * S, 0, 0, 7); c.fill(); } c.restore(); }
    this.splat.needsUpdate = true;
  }
  flora() { // instanced plants
    const g = new Geo(), l = new Geo(true), core = new Geo(), take = (q, m, d, cap) => { const t = new THREE.Mesh(); q.to(t); const o = new THREE.InstancedMesh(t.geometry, m, cap); o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.s.add(o); return o; };
    this.trees = [0, 1, 2, 3, 4].map(k => { treeModel(k, g, l, core); const tr = take(g, this.mats.solidI, this.mats.solidDI, 700); tr.layers.enable(1); tr.layers.enable(2); if (k % 2) return [tr, take(l, this.mats.leafI, this.mats.leafDI, 700)]; const lv = take(l, this.mats.treeL, this.mats.treeLD, 700), co = take(core, this.mats.core, this.mats.coreD, 700); co.layers.enable(1); co.layers.enable(2); { const tn = new THREE.InstancedBufferAttribute(new Float32Array(700), 1); lv.geometry.setAttribute('tone', tn); co.geometry.setAttribute('tone', tn); } return [tr, lv, co]; }); this.treeBorn = new Map();
    const tuft = (cards, hex, n) => { l.reset(); cards(l); const o = take(l, n > 999 ? this.mats.grass : this.mats.leafI, this.mats.leafDI, n); o.castShadow = false; return o; }, blades = (q, s, c) => { for (let i = 0; i < 3; i++) { const a = i * 1.05 + 0.2; q.card(0, s * 0.42, 0, s, [Math.sin(a), 0.25, Math.cos(a)], [0, 1, 0], c, 1, 1); } };
    this.tufts = [tuft(q => blades(q, 0.3, 0x86964a), 0, 8600), ...[0xe9c65a, 0xf3efe4, 0xc98bb5].map(c => tuft(q => { blades(q, 0.2, 0x7b9644); for (let i = 0; i < 4; i++) q.card(Math.sin(i * 1.7) * 0.09, 0.15 + i * 0.022, Math.cos(i * 1.7) * 0.09, 0.075, [Math.sin(i) * 0.4, 1, 0.4], [0, 1, 0], c, 3, 1.05); }, 0, 260))];
    // Small things on the ground, each with its own idea of where it likes to be.
    const bit = (f, cap, shade, leafy) => { const q = leafy ? l : g; q.reset(); f(q); const o = take(q, leafy ? this.mats.leafI : this.mats.solidC, leafy ? this.mats.leafDI : this.mats.solidDI, cap); o.castShadow = shade; if (!leafy) o.layers.enable(2); return o; };
    this.tufts.push(bit(q => { for (const [u, w, r] of [[0, 0, 0.17], [0.15, 0.07, 0.12], [-0.06, 0.15, 0.1]]) q.puff(u, r * 0.55, w, r, u ? 0x7f9c48 : 0x6b8b40, 16); }, 420, false, true),
      bit(q => { q.mat = M.plain; for (const [u, w, r, h, c] of [[0, 0, 0.06, 0.1, 0xb8503c], [0.09, 0.05, 0.042, 0.065, 0xc05c42], [-0.05, 0.09, 0.034, 0.05, 0xb04a38]]) { q.lathe(u, 0, w, [[r * 0.34, 0], [r * 0.24, h * 0.5], [r * 0.3, h]], 0xe9dfc8, 7); q.lathe(u, h - 0.01, w, [[0, 0.004], [r, 0], [r, 0], [r * 0.9, r * 0.45], [r * 0.5, r * 0.8], [0, r * 0.9]], c, 10); for (let i = 0; i < 4; i++) q.rock(u + Math.sin(i * 1.7) * r * 0.62, h + r * 0.62, w + Math.cos(i * 1.7) * r * 0.62, r * 0.13, r * 0.08, r * 0.13, 0xf4ead6); } }, 200, false),
      bit(q => { q.mat = M.stone; for (const [u, w, r] of [[0, 0, 0.075], [0.13, 0.05, 0.045], [0.02, 0.13, 0.035], [-0.11, 0.06, 0.03]]) { q.seed = r * 999 | 0; q.rock(u, r * 0.3, w, r, r * 0.62, r * 0.85, 0xa39c8d); } }, 500, false),
      bit(q => { q.mat = M.plain; for (const [u, w, r, t] of [[0, 0, 0.13, 0.4], [0.21, 0.09, 0.1, 2.6], [-0.04, 0.22, 0.085, 4.4]]) { q.piece(u, 0, w); q.need(12, 30); const s = q.n; q.v(u, 0.012, w, 0, 1, 0, [0.2, 0.36, 0.11]); for (let i = 0; i <= 10; i++) { const a = t + 0.22 + i / 10 * 5.84; q.v(u + Math.sin(a) * r, 0.016, w + Math.cos(a) * r, Math.sin(a) * 0.2, 1, Math.cos(a) * 0.2, [0.15, 0.3, 0.09]); } for (let i = 1; i <= 10; i++) q.i(s, s + i, s + i + 1); } for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const a = i * 1.047 + r * 0.5; q.box(0.2 + Math.sin(a) * (0.045 - r * 0.018), 0.02 + r * 0.012, 0.09 + Math.cos(a) * (0.045 - r * 0.018), 0.026, 0.012, 0.058, r ? 0xf7e6ec : 0xe9a9bf, { ry: a, rx: -0.55 - r * 0.4, b: 0.004 }); } q.rock(0.2, 0.045, 0.09, 0.014, 0.012, 0.014, 0xe8bc52); }, 160, false),
      bit(q => { q.mat = M.plain; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + i * 0.011; q.box(Math.sin(a) * r, -0.1, Math.cos(a) * r, 0.022, 0.42 + (i * 7 % 5) * 0.06, 0.008, i % 2 ? 0x6f8a42 : 0x86994e, { ry: a, rx: 0.1 + r * 1.6, taper: 0.25, b: 0.003 }); } for (const [u, w, h] of [[0.03, 0.02, 0.56], [-0.05, 0.05, 0.47], [0.05, -0.06, 0.42]]) { q.lathe(u, -0.1, w, [[0.007, 0], [0.006, h]], 0x7d8a4a, 5); q.lathe(u, h - 0.11, w, [[0, 0], [0.021, 0.012], [0.023, 0.1], [0, 0.125]], 0x6b4429, 7); q.lathe(u, h, w, [[0.004, 0], [0.002, 0.07]], 0xa58a56, 4); } }, 160, true));
    // Forest beyond the board, so the world does not end where building does.
    this.wild = []; for (let i = 0; i < 900 && this.wild.length < 230; i++) { const a = hash(i, 201) * 6.283, r = 21.5 + hash(i, 202) ** 0.8 * 17, x = 16 + Math.sin(a) * r, z = 16 + Math.cos(a) * r, h = hash(i, 203), f = Math.sin(x * 0.31 + 1) + Math.cos(z * 0.27) * 0.9 + r / 16; if (x > -4 && x < 36 && z > -4 && z < 36 || f < 1.05 || this.wild.some(q => Math.hypot(q.x - x, q.z - z) < 1.1)) continue; const pine = hash(i, 204) < 0.68; this.wild.push({ x, z, s: 1.05 + h * 0.75, k: (pine ? 1 : 0) + (h > 0.5 ? 2 : 0), b: -9, a: h * 40, h, tone: (h * 7.31) % 1 }); }
    this.spots = Array.from({ length: 3600 }, (_, i) => { const x = -4 + hash(i, 51) * 40, z = -4 + hash(i, 52) * 40, f = Math.sin(x * 0.7) + Math.cos(z * 0.6 + x * 0.2); return { x, z, a: hash(i, 53) * 6.28, s: 0.6 + hash(i, 54) * 0.75, k: f > 0.9 && hash(i, 55) < 0.4 ? 1 + ((hash(i, 56) + f) * 1.4 | 0) % 3 : 0 }; });
    // Grass grows in clumps: most tufts have a few shorter ones huddled round them.
    for (let i = 0; i < 2900; i++) { const q = this.spots[i], a = hash(i, 57) * 6.28, d = 0.13 + hash(i, 58) * 0.16; if (hash(q.x * 0.35 | 0, q.z * 0.35 | 0, 59) > 0.25) this.spots.push({ x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d, a: a * 3, s: q.s * (0.45 + hash(i, 60) * 0.3), k: 0 }); }
  }
  plant(now) {
    const w = this.w, bs = w.of('b'), c = new THREE.Color(), covered = (x, z, g) => bs.some(b => inside(b, x, z, g)) || this.blaze.bare(x, z); this.sward = [];
    for (let i = 0; i < this.spots.length; i++) { const q = this.spots[i]; if (this.far(this.wetAt, q.x, q.z) < 0.14 || this.far(this.pathAt, q.x, q.z) < 0.02 || covered(q.x, q.z, 0.18)) continue; if (!q.m) { q.m = new THREE.Matrix4().makeRotationY(q.a).scale(V1.set(q.s, q.s, q.s)).setPosition(q.x, -0.01, q.z).elements; c.setHSL(0.19 + hash(i, 61) * 0.05 + 0.05 * Math.sin(q.x * 0.5 + 2) * Math.cos(q.z * 0.43), 0.2, 0.8 + hash(i, 62) * 0.22); q.c = [c.r, c.g, c.b]; } this.sward.push(q); }
    const born = new Map(); this.grove = []; for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) { const [x, z, s, k] = t.p.slice(i, i + 4); if (this.far(this.wetAt, x, z) < 0.3 || this.far(this.pathAt, x, z) < 0.25 || covered(x, z, 0.42)) continue; const id = t.id + i / 4, h = hash(strHash(t.id), i); let b = this.treeBorn.get(id); if (b === undefined) { b = now < 0 ? -9 : now + h * 0.15; if (now >= 0) this.popEnd = Math.max(this.popEnd, now + 0.9); } born.set(id, b); this.grove.push({ x, z, s, k: !(k & 1) && h > 0.78 ? 4 : (k & 1) + (h > 0.5 ? 2 : 0), b, a: h * 40, h, tone: !(k & 1) && h > 0.78 ? 0.4 + h * 0.25 : (h * 7.31) % 1 }); } this.sky?.shed(this.grove); this.grove.push(...this.wild.filter(t => this.offshore(t.x, t.z) > 0.7)); this.treeBorn = born; this.scatter(covered); this.sky?.settle(this.sward); this.recull = true;
  }
  scatter(built) {
    const C = new THREE.Color(), lawn = (i, x, z, k) => { C.setHSL(0.19 + hash(i, 61) * 0.05 + 0.05 * Math.sin(x * 0.5 + 2) * Math.cos(z * 0.43), 0.2, (0.8 + hash(i, 62) * 0.22) * k); return [C.r, C.g, C.b]; };
    const things = this.w.of('p').filter(p => !p.h && !p.f), covered = (x, z, g) => built(x, z, g) || things.some(p => { const [a, b] = SIZE[p.t] || [0.3, 0.3], [u, v] = toLocal(p, x, z); return (u / (a + 0.04)) ** 2 + (v / (b + 0.04)) ** 2 < 1; });
    const wet = (x, z) => this.far(this.wetAt, x, z), path = (x, z) => this.far(this.pathAt, x, z), seen = this.bits || new Map(), bits = this.bits = new Map(), put = (k, i, x, z, s, y = 0, green = 0) => { const id = `${k}.${i}`; let q = seen.get(id); if (!q || q.x !== x || q.z !== z) { const v = 0.82 + hash(i, k, 71) * 0.3; q = { x, z, k, a: hash(i, k, 73), m: new THREE.Matrix4().makeRotationY(hash(i, k, 72) * 6.28).scale(V1.set(s, s, s)).setPosition(x, y, z).elements, c: green ? lawn(i, x, z, 0.92) : [v, v, v] }; } bits.set(id, q); this.sward.push(q); };
    // Grass gathers where feet and scythes do not reach: along walls and fences, round the foot of things.
    const skirt = (i, x, z, s) => { if (hash(i, 86) < 0.72 && wet(x, z) > 0.14 && path(x, z) > 0.07 && !covered(x, z, 0.02)) put(hash(i, 85) < 0.09 ? 6 : 0, i, x, z, s * (0.6 + hash(i, 87) * 0.7), -0.012, 1); };
    for (const b of this.w.of('b')) { const ops = this.w.openings.get(b.id) || [], sd = strHash(b.id); for (const e of edges(b)) for (let n = 0, u = -e.L / 2; u <= e.L / 2; u += 0.13, n++) { if (ops.some(o => o.e === e.i && o.k === 'door' && Math.abs(o.u - u) < 0.5)) continue; const i = sd + e.i * 997 + n, f = Math.sin(u * 2.7 + e.i * 2 + sd % 7) + Math.sin(u * 6.1 + sd % 5); if (f < -0.7) continue; const d = 0.14 + hash(i, 88) * 0.13; skirt(i, e.x + Math.cos(e.a) * u + Math.sin(e.a) * d, e.z - Math.sin(e.a) * u + Math.cos(e.a) * d, 0.62 + f * 0.16); } }
    for (const o of this.w.of('fence')) { const q = curve(o), sd = strHash(o.id); for (let k = 1; k < q.length; k++) for (const sg of [-1, 1]) { const [x, z] = q[k], dx = x - q[k - 1][0], dz = z - q[k - 1][1], l = Math.hypot(dx, dz) || 1, i = sd + k * 2 + (sg > 0), d = (o.w / 2 + 0.05 + hash(i, 89) * 0.1) * sg; if (Math.sin(k * 0.6 + sg + sd % 9) > -0.45) skirt(i, x + dz / l * d, z - dx / l * d, 0.66); } }
    for (const p of things) if (!FLAT.has(p.t)) { const [a, b] = SIZE[p.t] || [0.3, 0.3], n = Math.round((a + b) * 11), sd = strHash(p.id); for (let k = 0; k < n; k++) { const i = sd + k, t = (k + hash(i, 90)) / n * 6.283, c = Math.cos(p.a), s = Math.sin(p.a), u = Math.sin(t) * (a + 0.06), v = Math.cos(t) * (b + 0.06); skirt(i, p.x + u * c + v * s, p.z - u * s + v * c, 0.5); } }
    for (const t of this.grove) for (let n = 0; n < 5; n++) { const i = strHash(`${t.x};${t.z}`) + n, a = hash(i, 91) * 6.283, d = (0.13 + hash(i, 92) * 0.1) * t.s; skirt(i, t.x + Math.sin(a) * d, t.z + Math.cos(a) * d, 0.7); }
    for (const t of this.grove) for (let n = 0; n < 2; n++) { const i = strHash(`${t.x},${t.z}`) + n, q = hash(i, 74), a = hash(i, 75) * 6.28, r = (0.32 + hash(i, 76) * 0.4) * t.s, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r; if (q < 0.62 && wet(x, z) > 0.15 && path(x, z) > 0.1 && !covered(x, z, 0.3)) put(q < 0.42 ? 4 : 5, i, x, z, 0.7 + hash(i, 77) * 0.6); }
    for (let i = 0; i < 2400; i++) { const x = -4 + hash(i, 81) * 40, z = -4 + hash(i, 82) * 40, w = wet(x, z), p = path(x, z), h = hash(i, 83), f = Math.sin(x * 1.3 + z * 0.4) + Math.cos(z * 1.1 - x * 0.5); if (w < -0.18 && w > -0.62) { if (f > 0.7 && h < 0.5) put(7, i, x, z, 0.8 + h, -0.148); } else if (w < 0.08 && w > -0.1) { if (f < -0.35 && h < 0.62) put(8, i, x, z, 0.8 + h * 0.6, -0.05); } else if (w > 0.12 && !covered(x, z, 0.12) && p > 0.03 && (p < 0.3 && h < 0.5 || h < 0.06)) put(6, i, x, z, 0.5 + hash(i, 84) * 0.7); else if (w > 0.3 && p > 0.3 && f > 1.35 && h > 0.72 && !covered(x, z, 0.3)) put(4, i, x, z, 0.6 + h * 0.5); }
  }
  // Only plants in view, or able to throw a shadow into it, are sent to the graphics chip.
  cull() {
    this.recull = false; const o = this.seat || this.orbit, el = Math.asin(clamp((this.cam.position.y - 0.3) / o.dist, 0, 1)); this.seenAt = [o.x, o.z, o.yaw, o.dist, el]; const q = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([a, b]) => { const v = this.ray(a * this.vw, b * this.vh), p = this.cam.position, t = Math.min(v.y < -0.02 ? -p.y / v.y : 1e9, 75 / Math.max(0.01, Math.hypot(v.x, v.z))); return [p.x + v.x * t, p.z + v.z * t]; }), E = q.map((a, i) => { const b = q[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0], a[1], (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), sg = Math.sign(E.reduce((s, e) => s + (o.x - e[0]) * e[2] + (o.z - e[1]) * e[3], 0)) || 1, seen = (x, z, m) => E.every(e => ((x - e[0]) * e[2] + (z - e[1]) * e[3]) * sg > -m);
    const up = (o, n) => { o.count = n; const a = o.instanceMatrix, c = o.instanceColor; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; if (c) { c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true; } }; this.upload = up;
    const feet = [...this.w.minis.values()].filter(m => this.gm || !m.cd || !this.w.hidden(m, this.me)), n = this.tufts.map(() => 0), cold = this.sky?.sea[3] > 0.5; for (const s of this.sward) { if (s.k && s.k < 4 && (s.a * 1.7) % 1 > (this.bloom ?? 1) || this.grass < 1 && (!s.k || s.k === 6) && (s.a * 7.3) % 1 > this.grass || cold && (s.k === 5 || s.k === 7) || !seen(s.x, s.z, 1.8) || feet.some(m => Math.abs(m.x - s.x) < 0.45 && Math.abs(m.z - s.z) < 0.45 && Math.hypot(m.x - s.x, m.z - s.z) < 0.45)) continue; const o = this.tufts[s.k], i = n[s.k]; if (i >= o.instanceMatrix.count) continue; n[s.k]++; o.instanceMatrix.array.set(s.m, i * 16); o.instanceColor ||= new THREE.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3), 3); o.instanceColor.array.set(s.c, i * 3); } this.tufts.forEach((o, k) => up(o, n[k]));
    const reach = 3.5 + Math.min(9, 2.4 / Math.tan(Math.asin(this.sky.sunDir.y || 1))); { const l = this.grove.filter(t => seen(t.x, t.z, reach)), was = this.stand; this.stand = l; this.dirty = true; if (was && was.length === l.length && was.every((t, i) => t === l[i])) return false; } this.grow(); return true; // only another set of trees throws other shadows
  }
  grow() { // write tree matrices; saplings spring up
    const n = [0, 0, 0, 0, 0], M = new THREE.Matrix4(), c = new THREE.Color(), t = this.u.uT.value; let live = false;
    for (const q of this.stand) { const i = n[q.k]; if (i >= 700) continue; n[q.k]++; const a = clamp((t - q.b) / 0.7, 0, 1), e = a >= 1 ? 1 : Math.max(0.001, 1 - Math.cos(a * 9) * (1 - a) ** 2); if (a < 1) live = true; M.makeRotationY(q.a).scale(V1.set(q.s * (2 - e) * Math.min(1, a * 4 + 0.01), q.s * e * (0.9 + q.h * 0.25), q.s * (2 - e) * Math.min(1, a * 4 + 0.01))).setPosition(q.x, 0, q.z); c.setHSL(0.19 + q.h * 0.09, 0.25, 0.72 + ((q.h * 7) % 1) * 0.14); this.trees[q.k].forEach((o, j) => { o.setMatrixAt(i, M); if (j === 1) { o.setColorAt(i, c); const tn = o.geometry.attributes.tone; if (tn) tn.array[i] = q.tone; } }); }
    this.trees.forEach((p, k) => p.forEach(o => { this.upload(o, n[k]); const tn = o.geometry.attributes.tone; if (tn) tn.needsUpdate = true; })); this.sprouting = live;
  }

  // Minis -------------------------------------------------------------------
  loadModels(list = FIRST) {
    const L = new GLTFLoader().register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img' }; }); /* plain images also load under strict embed policies */ let left = list.length; this.asked ||= new Set();
    for (const k of list) { this.asked.add(k); L.load(`${import.meta.env.BASE_URL}minis/${k}.glb`, g => {
      const m = g.scene, box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const [tall, wide = 1.15] = TALL[k] || [1.15], sc = Math.min(tall / size.y, wide / Math.max(size.x, size.z)); m.position.set(-mid.x, -box.min.y, -mid.z); const wrap = new THREE.Group(); wrap.add(m); wrap.scale.setScalar(sc);
      const [lit, sat] = TONE[k] || [1.25, 1]; m.traverse(o => { if (o.isMesh) { const t = o.material.map; weld(o.geometry); o.material = this.patch(new THREE.MeshLambertMaterial({ map: t, color: new THREE.Color(lit, lit, lit), emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22 }), { mini: 1 }, 0, sat); o.material.userData.sat = sat; o.castShadow = o.receiveShadow = true; o.layers.enable(2); o.userData.dm = this.mats.miniD; } });
      this.models[k] = wrap; for (const e of this.minis.values()) if (e.kind === k) this.dress(e); this.shade(); this.dirty = true; if (!--left && !this.ready) { this.ready = true; this.r.compileAsync(this.s, this.cam).catch(() => {}); }
    }, undefined, e => { this.asked.delete(k); console.warn('mini failed to load', k, e); }); }
  }
  baseMesh(k) { // each kind of base is modelled once and shared
    const T = (this.stands ||= [])[k] ||= (() => { const g = new Geo(), l = new Geo(true), a = new THREE.Mesh(), b = new THREE.Mesh(); buildBase(k, g, l); g.to(a); l.to(b); return [a.geometry, b.geometry]; })(), a = new THREE.Mesh(T[0], this.mats.base), b = new THREE.Mesh(T[1], this.mats.leaf), o = new THREE.Group();
    a.customDepthMaterial = this.mats.solidD; b.customDepthMaterial = this.mats.leafD; a.castShadow = a.receiveShadow = b.receiveShadow = true; a.layers.enable(2); b.visible = T[1].index.count > 0; o.add(a, b); return o;
  }
  remodel(k, g) { this.models[k] = g; for (const e of this.minis.values()) if (e.kind === k) this.dress(e); this.syncMinis(); } // a kind got its picture
  dress(e) { if (e.body) e.piece.remove(e.body, e.shade); const m = this.models[e.kind]; if (!m && Object.hasOwn(KINDS, e.kind) && this.asked && !this.asked.has(e.kind)) this.loadModels([e.kind]); if (m) { e.body = m.clone(); e.body.position.y = 0.07; e.body.traverse(o => { o.renderOrder = 1; }); e.piece.add(e.body); e.shade = this.shadeOf(m, e); e.piece.add(e.shade); this.outline(e); const q = this.w.minis.get(e.id); if (q) this.ills.put(e, q, sizeOf(e.kind)); } }
  // What shows of a mini behind a roof or a tree: hatching in its colour. It is drawn after the world and before the minis, wherever something nearer is already there.
  shadeOf(m, e) {
    const c = e.base.material.color, mat = map => { const q = new THREE.MeshBasicMaterial({ color: c, map: map?.alphaTest ? map.map : null, alphaTest: map?.alphaTest || 0, side: map?.side ?? THREE.FrontSide, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false }); q.onBeforeCompile = sh => { sh.uniforms.uTint = { value: c }; sh.uniforms.uDot = { get value() { return devicePixelRatio; } }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;uniform float uDot;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif(fract((gl_FragCoord.x+gl_FragCoord.y)/(5.*uDot))>.6)discard;diffuseColor.rgb=mix(uTint,vec3(1.),.25);'); }; q.customProgramCacheKey = () => 'shade'; return q; }, plain = mat();
    const o = m.clone(); o.position.y = 0.07; o.traverse(q => { if (!q.isMesh) return; q.material = [q.material].flat()[0].alphaTest ? mat([q.material].flat()[0]) : plain; q.castShadow = q.receiveShadow = false; q.renderOrder = 0.5; q.layers.set(0); }); o.visible = false; return o;
  }
  outline(e) { // yours always; the picked one and whoever is up only where everybody may see them
    if (!e.shade) return; const m = this.w.minis.get(e.id), s = m && this.w.surface(m.x, m.z, m.f), own = m && m.o && (m.o === this.me || this.gm); e.shade.visible = !!m && (own || (this.selected === e.id || this.upNow === e.id) && (this.gm || !s.b || s.deck));
  }
  pending(id) { for (const e of this.minis.values()) if (e.act && e.act.id === id && !e.act.hit || e.next?.[0] === id) return true; return this.bolts.some(q => q.h.id === id); } // a blow that has yet to land
  puff(x, y, z, n, s = 0.22) { if (this.damp || !this.air) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 0.25 + Math.random() * 0.5; this.air.add({ x: x + Math.sin(a) * 0.2, y: y + 0.06, z: z + Math.cos(a) * 0.2, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 0.2, life: 0.5 + Math.random() * 0.4, s, g: 0.6, c: [0.78, 0.7, 0.55], a: 0.32 }); } }
  syncMinis() {
    if (this.w.stale) this.w.derive(); const seen = new Set();
    for (const m of this.w.minis.values()) {
      seen.add(m.id); let e = this.minis.get(m.id);
      if (!e) {
        const root = new THREE.Group(), tip = new THREE.Group(), piece = new THREE.Group(), base = new THREE.Mesh(BASE, this.patch(new THREE.MeshLambertMaterial({ color: m.c }), { mini: 1, ring: 1 })); base.position.y = 0.036; base.receiveShadow = true; base.renderOrder = 1; piece.add(base); tip.add(piece); const rise = new THREE.Group(); rise.add(tip); root.add(rise); root.userData.live = true; this.s.add(root);
        const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false; rise.add(ring);
        e = { id: m.id, kind: m.k, root, tip, piece, base, ring, hp: m.hp, owed: 0, fresh: true }; this.minis.set(m.id, e); this.dress(e);
      }
      { const k = baseOf(m); if (e.style !== k) { e.style = k; if (e.stand) e.piece.remove(e.stand); e.stand = this.baseMesh(k); for (const o of e.stand.children) o.renderOrder = 1; e.piece.add(e.stand); } }
      const sf = this.w.surface(m.x, m.z, m.f), to = new THREE.Vector3(m.x, sf.y, m.z), was = e.f; e.f = sf.f;
      if (e.fresh || this.held === m.id) { if (e.fresh) { e.root.position.copy(to); if (m.a !== undefined) e.tip.rotation.y = m.a; } e.fresh = false; }
      else if (e.root.position.distanceTo(to) > 0.01 && !(e.to && e.to.equals(to))) this.send(e, m, to, was);
      const hid = !this.gm && this.w.hidden(m, this.me); e.root.visible = !hid && (!this.view.cut || sf.f <= this.view.level);
      e.a = m.a; if (e.gaze === undefined && e.a !== undefined && !e.walk && this.held !== m.id && Math.abs(away(e.a, e.tip.rotation.y)) > 0.01) { if (calm.matches) e.tip.rotation.y = e.a; else this.anim.add(e); }
      if (e.hp !== m.hp) { e.owed += m.hp - e.hp; e.hp = m.hp; }
      const down = m.hp <= 0 || !!m.cd?.includes(8); if (e.down === undefined || calm.matches && e.down !== down) lie(e.piece, down ? 1 : 0, tallness(m.k)); else if (e.down !== down) { e.fall = { t: 0 }; this.anim.add(e); } e.down = down;
      this.ills.put(e, m, sizeOf(m.k)); this.outline(e); e.ring.visible = this.selected === m.id || [this.spells.draft || this.w.fx.get(this.spells.picked)].some(q => q && within(q, m.x, m.z) && sf.f === q.f);
    }
    if (this.held === undefined || !this.held) this.recull = true; // grass gives way to bases
    for (const [id, e] of this.minis) if (!seen.has(id)) { this.s.remove(e.root); this.ills.put(e, null, [1, 1]); this.minis.delete(id); this.anim.delete(e); }
    this.shade();
  }
  // Send a mini on foot. Up and down stairs, or a nudge, is a hop instead.
  send(e, m, to, was) {
    const p = e.root.position, far = Math.hypot(to.x - p.x, to.z - p.z), r = far < 0.35 || calm.matches || was !== undefined && was !== e.f ? null : route(this.w, { x: p.x, z: p.z, f: e.f }, { x: m.x, z: m.z, f: m.f }); e.to = to; this.anim.add(e);
    if (!r) { e.walk = { hop: 1, a: p.clone(), s: 0, t: clamp(far / 6, 0.33, 0.8) }; if (far > 0.3) e.tip.rotation.y = Math.atan2(to.x - p.x, to.z - p.z); return; }
    const l = [0]; for (let i = 1; i < r.length; i++) l.push(l[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); const len = l[l.length - 1]; e.walk = { r, l, len, s: 0, v: Math.max(2.5, len / 3.2) * (GAIT[e.kind]?.pace || 1), f: e.f, n: 0 };
  }
  stride(e, dt) { // one frame of walking, striking and being struck; false once at rest
    if (e.next && !e.walk && !e.act) { const n = e.next; e.next = null; if (n[0]) this.strike(e.id, ...n); else this.swing(e.id, n[1].x, n[1].z); }
    const p = e.root.position, T = e.tip, q = e.walk, G = GAIT[e.kind] ? { ...STEP, ...GAIT[e.kind] } : STEP; T.rotation.order = 'YXZ'; let ox = 0, oz = 0, oy = 0, rx = 0, rz = 0; const turn = (a, k) => { const d = away(a, T.rotation.y); T.rotation.y += d * Math.min(1, k); return Math.abs(d); };
    if (q?.hop) { q.s = Math.min(1, q.s + dt / q.t); const k = q.s * q.s * (3 - 2 * q.s); p.lerpVectors(q.a, e.to, k); p.y += Math.sin(q.s * Math.PI) * 0.35; if (q.s >= 1) e.walk = e.to = null; }
    else if (q) {
      q.s = Math.min(q.len, q.s + dt * q.v); let i = 1; while (i < q.l.length - 1 && q.l[i] < q.s) i++; const A = q.r[i - 1], B = q.r[i], t = clamp((q.s - q.l[i - 1]) / (q.l[i] - q.l[i - 1] || 1), 0, 1), dir = Math.atan2(B[0] - A[0], B[1] - A[1]); p.x = A[0] + (B[0] - A[0]) * t; p.z = A[1] + (B[1] - A[1]) * t;
      const sf = this.w.surface(p.x, p.z, q.f), ph = q.s / G.step * Math.PI, ease = clamp(Math.min(q.s, q.len - q.s) * 5, 0, 1), n = Math.floor(q.s / G.step), sn = this.u.uSnow.value; p.y += (sf.y - p.y) * Math.min(1, dt * 14); turn(dir, dt * 11); oy = (Math.abs(Math.sin(ph)) * G.bob + G.hover * (1 + 0.25 * Math.sin(ph * 0.4))) * ease; rz = Math.sin(ph) * G.sway * ease; rx = (G.lean + (G.bound || 0) * Math.sin(ph * 2)) * ease;
      if (n !== q.n) { q.n = n; if (e.root.visible && !G.hover && !G.stomp) this.snd('step', { x: p.x, z: p.z, v: 0.16, gap: 0.12 }); const wade = e.root.visible && !G.hover && !sf.bridge && this.far(this.wetAt, p.x, p.z) < -0.05 && this.w.wet(p.x, p.z); if (wade) { q.wet = 1; this.snd('splash', { x: p.x, z: p.z, v: 0.3, rate: 1.2, gap: 0.25 }); for (let i = 0; i < 6; i++) this.air.add({ x: p.x, y: -0.12, z: p.z, vx: Math.cos(i * 1.05) * 0.6, vz: Math.sin(i * 1.05) * 0.6, vy: 0.9, life: 0.4, s: 0.06, g: 0.1, c: [0.85, 0.92, 0.95], a: 0.65 }); } else if (!G.hover && e.root.visible && !sf.b && !sf.bridge && (q.wet || this.u.uWet.value > 0.45 && this.far(this.pathAt, p.x, p.z) < 0.1) && sn < 0.15) { q.wet = q.wet ? q.wet + 1 : 0; if (q.wet > 14) q.wet = 0; const k = n & 1 ? 0.1 : -0.1; this.prints.add(p.x + Math.cos(dir) * k, p.z - Math.sin(dir) * k, dir, 0.03, 1); } if (G.stomp && e.root.visible && ease > 0.9) { this.puff(p.x, p.y, p.z, 3); this.snd('place', { x: p.x, z: p.z, v: 0.22, rate: 0.55, gap: 0.12 }); } const k = n & 1 ? 0.1 : -0.1; if (!G.hover && sn > 0.15 && e.root.visible && !sf.b && !sf.bridge && sf.y > -0.1) this.prints.add(p.x + Math.cos(dir) * k, p.z - Math.sin(dir) * k, dir, 0.022 + (this.far(this.pathAt, p.x, p.z) > 0.1 ? sn * 0.06 : 0)); }
      if (q.s >= q.len) { p.copy(e.to); e.walk = e.to = null; }
    }
    const h = e.act; if (h) { // wind up, strike, step back
      const o = this.minis.get(h.id); h.t += dt / h.d; const k = h.t, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, go = h.far ? 0.12 : clamp(d - 0.78, 0.1, 1.55); turn(Math.atan2(dx, dz), dt * 16); const s = k < 0.3 ? -0.14 * Math.sin(k / 0.3 * 1.57) : k < 0.45 ? -0.14 + (go + 0.14) * ((k - 0.3) / 0.15) ** 2 : go * (1 - smooth((k - 0.5) / 0.5)); ox += dx / d * s; oz += dz / d * s; rx += k < 0.3 ? -0.3 * k / 0.3 : k < 0.45 ? -0.3 + 0.85 * (k - 0.3) / 0.15 : 0.55 * (1 - smooth((k - 0.45) / 0.4)); if (!h.far && k < 0.5 && k > 0.28) oy += Math.sin((k - 0.28) / 0.22 * Math.PI) * (h.how.beast ? 0.34 : 0.16);
      if (k >= 0.45 && !h.hit) { h.hit = true; const [sn, rate] = h.how.snd || ['sword', 1], at = e.root.visible ? { x: p.x, z: p.z } : {}; if (h.miss && !h.far) this.snd('sword', { ...at, v: 0.28, rate: 1.75 }); else this.snd(sn, { ...at, v: 0.7, rate }); if (h.far) this.bolt(e, h); else if (o) h.miss ? this.dodge(o, dx / d, dz / d) : this.hurt(o, dx / d, dz / d, [1, 0.8, 0.35], h.crit); } if (k >= 1) e.act = null;
    }
    const fl = e.fall; if (fl && !(e.down && this.pending(e.id))) { // over it goes, base and all, or up again
      fl.t = Math.min(1, fl.t + dt / 0.6); const k = fl.t, L = tallness(e.kind); if (e.down) { if (k >= 0.6 && !fl.hit) { fl.hit = true; if (e.root.visible) { this.snd('place', { x: p.x, z: p.z, v: 0.9, rate: 0.5 }); this.puff(p.x, p.y, p.z, 9, 0.3); this.director.kick(0.05); } } lie(e.piece, k < 0.6 ? (k / 0.6) ** 2 : 1 - Math.sin((k - 0.6) / 0.4 * Math.PI) * 0.09, L); } else lie(e.piece, 1 - smooth(k), L); if (k >= 1) e.fall = null; }
    const u = e.ouch; if (u?.dodge) { u.t += dt / 0.5; const k = Math.sin(Math.min(1, u.t) * Math.PI); ox += u.x * k * 0.46; oz += u.z * k * 0.46; oy += k * 0.06; rz += k * 0.2; if (u.t >= 1) e.ouch = null; }
    else if (u) { u.t += dt / 0.5; const k = Math.sin(Math.min(1, u.t) * Math.PI) * (1 - u.t * 0.4); ox += u.x * k * 0.24 * u.big; oz += u.z * k * 0.24 * u.big; oy += k * 0.05 * u.big; rz += Math.sin(u.t * 26) * 0.16 * (1 - u.t); if (u.t >= 1) e.ouch = null; }
    const live = !!(e.walk || e.act || e.ouch || e.fall || e.next); T.position.set(live ? ox : 0, live ? oy : 0, live ? oz : 0); T.rotation.x = live ? rx : 0; T.rotation.z = live ? rz : 0; { const to = e.gaze ?? e.a; return (!e.walk && !e.act && to !== undefined && turn(to, dt * (e.gaze === undefined && !e.eased ? 13 : 5)) > 0.01) || live; } // ends up facing the way it was turned
  }
  // a attacks b: only a show, hit points are kept elsewhere. o: miss, crit
  strike(a, b, o = {}) {
    const A = this.minis.get(a), B = this.minis.get(b); if (!A || !B || A === B || A.act) return; if (A.walk) { A.next = [b, o]; return; } // first arrive, then strike
    const t = B.to || B.root.position, d = Math.hypot(t.x - A.root.position.x, t.z - A.root.position.z), own = BLOW[A.kind] || {}, far = !!own.shot || d > REACH, how = far && !own.shot ? { shot: 'knife', snd: ['sword', 1.5] } : own, M = this.w.minis.get(a); if (M && d > 0.01) M.a = A.a = Math.round(Math.atan2(t.x - A.root.position.x, t.z - A.root.position.z) * 1000) / 1000; A.act = { id: b, t: 0, d: far ? 0.8 : 0.75 + Math.min(0.5, d * 0.05), x: t.x, z: t.z, far, how, miss: !!o.miss, crit: !!o.crit }; this.anim.add(A); if (A.root.visible && B.root.visible) this.director.strike(A, B);
  }
  swing(a, x, z) { const A = this.minis.get(a); if (!A || A.act) return; const how = BLOW[A.kind] || {}, p = A.root.position; if (A.walk) { A.next = [null, { x, z }]; return; } const M = this.w.minis.get(a); A.a = Math.round(Math.atan2(x - p.x, z - p.z) * 1000) / 1000; if (M) M.a = A.a; A.act = { id: '', t: 0, d: 0.75, x, z, far: !!how.shot, how }; this.anim.add(A); }
  missile(how) { // what flies: a ball of light, an arrow, a knife, or only the fire itself
    const T = this.shots ||= {}, k = how.shot + (how.c || ''), wood = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 }); if (!T[k]) { const g = T[k] = new THREE.Group(), add = (geo, m, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.z = z; g.add(q); };
      if (how.shot === 'magic') add(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: how.c, toneMapped: false })); else if (how.shot === 'arrow') { add(new THREE.BoxGeometry(0.022, 0.022, 0.56), wood(0xb58a55)); add(new THREE.ConeGeometry(0.036, 0.1, 4).rotateX(Math.PI / 2), wood(0xc9ced6), 0.32); add(new THREE.BoxGeometry(0.1, 0.012, 0.12), wood(0xe9dfc8), -0.24); add(new THREE.BoxGeometry(0.012, 0.1, 0.12), wood(0xe9dfc8), -0.24); }
      else if (how.shot === 'knife') { add(new THREE.BoxGeometry(0.05, 0.014, 0.24), wood(0xd3d8e0), 0.1); add(new THREE.BoxGeometry(0.035, 0.03, 0.13), wood(0x6b4429), -0.08); } }
    return T[k].clone();
  }
  bolt(e, h) { const a = e.root.position, seen = e.root.visible, n = h.how.shot === 'fire' ? 5 : 1, d = Math.hypot(h.x - a.x, h.z - a.z), fast = { arrow: 17, knife: 13, fire: 9 }[h.how.shot] || 10; for (let i = 0; i < n; i++) { const o = this.missile(h.how); o.visible = seen; this.s.add(o); this.bolts.push({ o, h, seen, last: i === n - 1, t: 0, wait: i * 0.05, d: Math.max(0.15, d / fast), a: [a.x, a.y + (h.how.shot === 'fire' ? tallness(e.kind) * 0.7 : 0.75), a.z], x: (h.x - a.x) / (d || 1), z: (h.z - a.z) / (d || 1) }); } }
  fly(dt) {
    this.bolts = this.bolts.filter(q => {
      if (q.wait > 0) { q.wait -= dt; q.o.visible = false; return true; } q.o.visible = q.seen; const shot = q.h.how.shot, end = q.h.miss ? 1 + 1.6 / Math.max(1, q.d * 10) : 1; q.t = Math.min(end, q.t + dt / q.d); const e = this.minis.get(q.h.id), y = (e ? e.root.position.y : 0) + 0.6, side = q.h.miss ? 0.28 * q.t : 0, x = q.a[0] + (q.h.x - q.a[0]) * q.t + q.z * side, z = q.a[2] + (q.h.z - q.a[2]) * q.t - q.x * side, far = Math.hypot(q.h.x - q.a[0], q.h.z - q.a[2]), Y = q.a[1] + (y - q.a[1]) * q.t + (shot === 'arrow' || shot === 'knife' ? Math.sin(Math.min(1, q.t) * Math.PI) * far * 0.07 : 0);
      q.o.position.set(x, Y, z); q.o.rotation.set(shot === 'knife' ? q.t * q.d * 34 : 0, Math.atan2(q.x, q.z), 0, 'YXZ');
      if (q.seen && shot === 'magic') this.air.add({ x, y: Y, z, vx: 0, vz: 0, vy: 0.05, life: 0.4, s: 0.16, g: -0.2, c: q.h.how.p, a: 0.8 }); if (q.seen && shot === 'fire') for (let i = 0; i < 3; i++) this.air.add({ x: x + (Math.random() - 0.5) * 0.3 * q.t, y: Y + (Math.random() - 0.5) * 0.3 * q.t, z: z + (Math.random() - 0.5) * 0.3 * q.t, vx: q.x * 0.8, vz: q.z * 0.8, vy: 0.4, life: 0.4 + Math.random() * 0.2, s: 0.16 + 0.22 * q.t, g: 0.3, c: [1, 0.35 + Math.random() * 0.35, 0.08], a: 0.75 });
      if (q.h.miss && q.last && q.t >= 0.8 && !q.gone) { q.gone = true; if (e) this.dodge(e, q.x, q.z); } if (q.t < end) return true; this.s.remove(q.o); if (e && q.last && !q.h.miss) this.hurt(e, q.x, q.z, q.h.how.p || [1, 0.8, 0.35], q.h.crit); return false; }); this.dirty = true;
  }
  dodge(e, x, z) { e.ouch = { dodge: 1, t: 0, x: z, z: -x }; this.anim.add(e); if (e.root.visible) this.onMiss(e.id); }
  hurt(e, x, z, c, big) { this.snd('hit', { ...(e.root.visible ? { x: e.root.position.x, z: e.root.position.z } : {}), v: big ? 1 : 0.8 }); this.director.kick(big ? 0.17 : 0.09); e.ouch = { t: 0, x, z, big: big ? 2 : 1 }; this.anim.add(e); if (!e.root.visible) return; const p = e.root.position; for (let i = 0; i < (big ? 26 : 14); i++) { const a = Math.random() * 6.28, v = (0.5 + Math.random() * 1.1) * (big ? 1.5 : 1); this.air.add({ x: p.x - x * 0.15, y: p.y + 0.55 + Math.random() * 0.2, z: p.z - z * 0.15, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: Math.random() * 1.4 - 0.3, life: 0.35 + Math.random() * 0.25, s: 0.09, g: -0.12, c, a: 1 }); } }
  // The world takes notice: grass gives way, water rings, and people look up when a hero comes near.
  stir(dt) {
    const F = this.u.uFeet.value, o = this.orbit, l = [...this.minis.values()].filter(e => e.root.visible).sort((a, b) => Math.hypot(a.root.position.x - o.x, a.root.position.z - o.z) - Math.hypot(b.root.position.x - o.x, b.root.position.z - o.z)).slice(0, 6);
    for (let i = 0; i < 6; i++) { const e = l[i], p = e?.root.position; if (!p) { F[i].set(0, 0, 0, 0); continue; } const low = p.y < 0.3, wade = low && p.y < -0.15 && this.w.wet(p.x, p.z); e.sway = (e.sway ?? 1) + ((e.walk ? 1.5 : 1) - (e.sway ?? 1)) * Math.min(1, dt * 5); F[i].set(p.x, p.z, low ? e.sway : 0, wade ? e.walk ? 1 : 0.35 : 0); }
    if ((this.stirT = (this.stirT || 0) - dt) > 0) return; this.stirT = 0.3; const heroes = [...this.w.minis.values()].filter(m => m.o && m.hp > 0);
    for (const m of this.w.minis.values()) { const e = this.minis.get(m.id); if (!e || m.o || !PEOPLE.has(m.k)) continue; let to; if (m.hp > 0 && !this.upNow && !e.walk && !e.act) { let bd = 2.8; for (const h of heroes) { const q = this.minis.get(h.id)?.root.position; if (!q || h.f !== m.f) continue; const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < bd && d > 0.2) { bd = d; to = Math.atan2(q.x - m.x, q.z - m.z); } } } if (e.gaze === undefined && to === undefined) continue; if (e.gaze !== undefined && to !== undefined && Math.abs(away(e.gaze, to)) < 0.1) continue; if (e.a === undefined) e.a = e.tip.rotation.y; e.eased = true; e.gaze = to; if (calm.matches) e.tip.rotation.y = to ?? e.a; else this.anim.add(e); this.shade(); }
    for (const h of heroes) { const e = this.minis.get(h.id); if (e?.walk && e.root.visible) this.folk.shy(e.root.position); } if (this.spooked) { this.sky.birds.scare(...this.spooked); this.spooked = null; }
  }
  // Hero view: zoomed all the way in on a mini, the camera stands behind it and goes where it goes.
  // The camera has some weight: let go in the middle of a swipe and it runs out, and a turn of the wheel eases in.
  coast(dt) {
    const g = this.glide, O = this.orbit; if (g) { const k = Math.exp(-dt * 5); O.x += g.x * dt; O.z += g.z * dt; O.yaw += g.yaw * dt; g.x *= k; g.z *= k; g.yaw *= k; if (Math.hypot(g.x, g.z) < 0.05 && Math.abs(g.yaw) < 0.01) this.glide = null; this.moveCam(); }
    if (this.zoomTo) { const d = this.zoomTo - O.dist; if (Math.abs(d) < 0.01 * O.dist) this.zoomTo = 0; O.dist += d * (this.zoomTo ? 1 - Math.exp(-dt * 13) : 1); this.moveCam(); }
  }
  shoots(k) { return !!BLOW[k]?.shot; }
  model(t, s = 5, size = 0.45) { // a small copy of a prop, to carry or to throw
    const K = this.copies ||= {}, k = t + s; if (!K[k]) { const g = this.geo, l = this.lgeo, a = new THREE.Mesh(), b = new THREE.Mesh(); g.reset(); l.reset(); buildProp({ t, s, b: 0, pal: 1, near: [], front: 1, back: 1, L: 0, R: 0, wall: 0, n: 1, top: H, ns: 1, path: 0 }, { x: 0, z: 0, a: 0, t }, g, l, 0, null); g.to(a); l.to(b); K[k] = [a.geometry, b.geometry]; } const [A, B] = K[k], o = new THREE.Group(), c = A.boundingSphere, i = new THREE.Group(), add = (q, m, d) => { const e = new THREE.Mesh(q, m); e.customDepthMaterial = d; e.castShadow = true; e.renderOrder = 1; e.layers.enable(2); i.add(e); }; add(A, this.mats.base, this.mats.solidD); if (B.index?.count) add(B, this.mats.leaf, this.mats.leafD); const z = size / 2 / (c?.radius || 0.5); i.scale.setScalar(z); if (c) i.position.set(-c.center.x * z, -c.center.y * z + size * 0.35, -c.center.z * z); o.add(i); return o;
  }
  behold(id) { this.hero = id; if (id) this.heroT = 0; this.risen = 0; if (calm.matches) this.hk = id ? 1 : 0; this.moveCam(); }
  follow(dt) {
    if (!this.hero && this.hk <= 0) return; const e = this.hero && this.minis.get(this.hero), want = e?.root.visible ? 1 : 0; if (this.hero && !want) { this.hero = null; this.onHero(null); }
    if (e) { this.heroAt = e; const O = this.orbit, p = e.root.position; O.x = p.x; O.z = p.z; if (e.walk && !e.walk.hop) { const d = away(e.tip.rotation.y + Math.PI, O.yaw); if (Math.abs(d) < 2.4) O.yaw += d * Math.min(1, dt * 1.7); } }
    const k = this.hk; this.hk = want ? Math.min(1, k + dt / 0.7) : Math.max(0, k - dt / 0.5); const p = this.heroAt?.root.position, key = p && [p.x, p.y, p.z, this.orbit.yaw].map(v => v.toFixed(3)).join(); if (this.hk !== k || key !== this.heroKey) { this.heroKey = key; this.moveCam(); } if (!this.hero && !this.hk) this.heroAt = null;
  }
  shoulder() { // where the eye is in hero view, and what it looks at
    const e = this.heroAt || this.minis.get(this.hero), p = e.root.position, tall = tallness(e.kind), O = this.orbit, s = Math.sin(O.yaw), c = Math.cos(O.yaw), t = clamp(O.tilt, -0.32, 0.5), up = tall + 0.42 + t * 1.6, bs = this.w.of('b'); let d = 2.15 + tall * 0.35 + t;
    for (let q = 0.5; q < d; q += 0.12) if (bs.some(b => !b.ru && !(this.view.cut && this.view.level < storeys(b)) && inside(b, p.x + s * q, p.z + c * q, 0.25) && p.y + up < b.h + roofRise(b))) { d = Math.max(0.55, q - 0.15); break; }
    return [new THREE.Vector3(p.x + s * d, p.y + up, p.z + c * d), new THREE.Vector3(p.x - s * 2.2, p.y + tall * 0.5 - t * 0.9, p.z - c * 2.2)];
  }
  near(d) { for (const e of this.anim) if (e.walk && !e.walk.hop && Math.hypot(e.root.position.x - d.cx, e.root.position.z - d.cz) < 0.95 && Math.abs(e.root.position.y - d.y) < 0.6) return true; return false; }
  // A door, a lamp or a window under the finger, if nothing stands in front of it
  pickSwitch(px, py) {
    const { cut, level } = this.view, cam = this.cam.position, hb = this.pickBuilding(px, py), wall = hb ? cam.distanceTo(V1.set(hb.x, hb.y, hb.z)) : 1e9; let best = null; const offer = (id, k, x, y, z, r, a) => { if (!this.gm && this.w.fog[this.w.fogI(x, z)]) return; if (a !== undefined && Math.sin(a) * (cam.x - x) + Math.cos(a) * (cam.z - z) < 0.1 && !cut) return; const q = this.project({ x, y, z }), d = Math.hypot(q.x - px, q.y - py); if (d > r || best && d >= best.d || cam.distanceTo(V1.set(x, y, z)) > wall + 0.9) return; best = { id, k, d }; }, size = 300 / this.orbit.dist;
    for (const e of this.doors) if (e.a.visible) offer(e.d.id, 'door', e.d.cx, e.d.y + 0.5, e.d.cz, clamp(size, 20, 40), e.d.a);
    for (const [k, e] of this.ents) if (k[0] === 'b') for (const [x, y, z, a] of e.out.panes) offer(k.slice(1), 'light', x, y, z, clamp(size * 0.7, 12, 26), a);
    const h = this.pick(px, py, ['p']), e = h && this.ents.get('p' + h.id); if (e?.out.sw && h.d < wall + 0.9 && !(best && best.k === 'door' && best.d < 12)) return { id: h.id, k: 'light', d: 0 }; return best;
  }
  pickMini(px, py) { // generous finger-sized target
    let best = null, bd = 28;
    for (const e of this.minis.values()) if (e.root.visible) { const at = e.to || e.root.position, a = this.project(at), b = this.project(at, 1), k = Math.min(1, Math.max(0, (py - a.y) / (b.y - a.y || 1))), d = Math.hypot(a.x + (b.x - a.x) * k - px, a.y + (b.y - a.y) * k - py); if (d < bd) { bd = d; best = e.id; } }
    return best;
  }
  project(v, up = 0) { const p = V3.set(v.x, v.y + up, v.z).project(this.cam); return { x: (p.x + 1) / 2 * this.vw, y: (1 - p.y) / 2 * this.vh, z: p.z }; }
  ray(px, py) { return new THREE.Vector3(px / this.vw * 2 - 1, 1 - py / this.vh * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); }
  hit(px, py, y) { const v = this.ray(px, py); if (v.y > -0.01) return null; const t = (y - this.cam.position.y) / v.y, p = this.cam.position; return { x: p.x + v.x * t, z: p.z + v.z * t }; }
  // Walk down the ray until `test` accepts a point
  march(px, py, test, step = 0.05) { const v = this.ray(px, py), p = this.cam.position; if (v.y > -0.01) return null; const t0 = Math.max(0, (13 - p.y) / v.y), t1 = (-0.3 - p.y) / v.y; for (let t = t0; t < t1; t += step) { const r = test(p.x + v.x * t, p.y + v.y * t, p.z + v.z * t); if (r) return r; } return null; }
  onFence(o, px, py) { // where on a wall, fence or hedge a finger lands, from its top down
    const h = fenceH(o); for (let y = h; y > 0.4; y -= 0.2) { const q = this.hit(px, py, y); if (q && nearCurve(o, q.x, q.z) < 0.24) return { ...q, y }; } const q = this.hit(px, py, 0.35); return q && nearCurve(o, q.x, q.z) < 0.42 ? { ...q, y: 0.35 } : null;
  }
  pickBuilding(px, py) {
    const { cut, level } = this.view, bs = this.w.of('b'); return this.march(px, py, (x, y, z) => { if (y < 0) return null; for (const b of bs) { if (!inside(b, x, z, 0.1)) continue; const c = cut && level < storeys(b); let top = c ? level * H + 0.35 : b.h; if (!c && b.rf !== 'flat') { const [u, w] = toLocal(b, x, z), S = Math.min(b.w, b.d) / 2, v = b.rd ? Math.hypot(u, w) : b.rf === 'hip' ? Math.max(b.w >= b.d ? Math.abs(w) : Math.abs(u), Math.max(Math.abs(u) - b.w / 2, Math.abs(w) - b.d / 2) + S) : b.w >= b.d ? Math.abs(w) : Math.abs(u); top += roofRise(b) * clamp(1 - v / S, 0, 1); } if (y < top) return { b, x, y, z }; } return null; });
  }

  // Whatever is under a finger. Small things win over the house or road they sit on.
  pick(px, py, kinds) {
    const w = this.w, { cut, level } = this.view, ray = new THREE.Raycaster(this.cam.position.clone(), this.ray(px, py)), at = this.cam.position; let best = null; const offer = (o, d, i) => { if (!best || d < best.d) best = { o, d, i, id: o.id }; }, want = k => !kinds || kinds.includes(k), px2 = (a, b) => { const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, t = l ? clamp(((px - a.x) * (b.x - a.x) + (py - a.y) * (b.y - a.y)) / l, 0, 1) : 0; return Math.hypot(a.x + (b.x - a.x) * t - px, a.y + (b.y - a.y) * t - py); };
    const hb = this.pickBuilding(px, py), bd = hb ? at.distanceTo(V1.set(hb.x, hb.y, hb.z)) : 1e9; if (hb && want('b')) { offer(hb.b, bd); best.hit = hb; }
    if (want('p')) for (const p of w.of('p')) { const e = this.ents.get('p' + p.id), s = w.surface(p.x, p.z, p.f); if (!e || !e.a.visible || e.peep) continue; const h = ray.intersectObject(e.a, false)[0]; if (h) { offer(p, h.distance - 1.4); continue; } const c = e.a.geometry.boundingSphere, q = c && this.project(c.center), d = q ? Math.hypot(q.x - px, q.y - py) : 99; if (d < 24) offer(p, at.distanceTo(c.center) - 1 + d * 0.02); }
    if (want('t')) for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) { const x = t.p[i], z = t.p[i + 1], s = t.p[i + 2]; if (this.far(this.wetAt, x, z) < 0.3 || this.far(this.pathAt, x, z) < 0.25) continue; const a = this.project({ x, y: 0, z }), b = this.project({ x, y: 1.8 * s, z }); if (V1.set(x, 1, z).applyMatrix4(this.cam.matrixWorldInverse).z > -1.5) continue; const r = Math.hypot(b.x - a.x, b.y - a.y) * 0.24; if (px2(a, b) < Math.max(13, r)) offer(t, at.distanceTo(V1.set(x, 0.9, z)) - 0.3, i); }
    const g = this.hit(px, py, 0); if (g) for (const o of w.k.path.concat(w.k.water, w.k.fence)) { if (!want(o.k)) continue; const fence = o.k === 'fence', q = fence ? this.onFence(o, px, py) : g; if (!q || !fence && nearCurve(o, q.x, q.z) > o.w / 2 + 0.12) continue; const d = at.distanceTo(V1.set(q.x, 0, q.z)); if (d < bd + 0.4) offer(o, d - (fence ? 0.6 : o.k === 'path' ? 0.2 : 0)); }
    return best;
  }

  frame(t) {
    const raw = t - this.last, real = Math.min(0.05, raw / 1000), pace = this.pace = this.director.tick(real), dt = real * pace, ambient = !calm.matches, drew = this.drawn === this.last, built = this.built; this.built = false; this.last = t; this.u.uT.value += dt; const now = this.u.uT.value; if (this.sky.tick(Math.min(0.25, raw / 1000), calm.matches)) this.dirty = true;
    this.coast(real); if (Math.abs(this.rise - this.risen) > 0.004) { this.risen += (this.rise - this.risen) * (1 - Math.exp(-real * 9)); this.moveCam(); }
    this.settleCam(); if (this.needBuild && !(this.live && performance.now() - this.builtAt < this.cost * 0.8)) { this.needBuild = false; this.built = true; this.rebuild(); this.syncMinis(); }
    if (now < this.popEnd) { this.shadow(); this.popping = true; } else if (this.popping && !this.live) { this.popping = false; for (const e of this.ents.values()) if (e.pops) { e.pops = false; settle(e.a); settle(e.b); for (const m of [e.ga, e.gb]) for (const k of m.keys()) m.set(k, -9); } this.coverDirty = true; this.shadow(); } if (this.recull && this.grove && this.cull()) this.shadow(); if (this.sprouting) { this.grow(); this.shadow(); }
    for (const e of this.anim) { if (!this.stride(e, dt)) this.anim.delete(e); this.shade(); } if (this.bolts.length) this.fly(dt);
    for (const e of this.minis.values()) if (e.owed && !this.pending(e.id)) { const n = e.owed; e.owed = 0; if (!e.root.visible) continue; if (n < 0 && !e.ouch && !e.fall && !calm.matches) { e.ouch = { t: 0, x: 0, z: 0, big: 1 }; this.anim.add(e); } this.onHp(e.id, n); }
    this.stir(dt); this.follow(dt);
    for (const e of this.doors) { const go = this.w.open(e.d.id) || this.near(e.d) ? 1 : 0; if (e.was !== undefined && e.was !== go) this.snd(go ? 'door1' : 'door2', { x: e.d.cx, z: e.d.cz, v: go ? 0.4 : 0.5, rate: go ? 1.25 : 1, wait: go ? 0 : 0.35 }); e.was = go; if (go !== e.k) { e.k = calm.matches ? go : go > e.k ? Math.min(go, e.k + dt * 2.6) : Math.max(go, e.k - dt * 2); const k = e.k; e.k = k * k * (3 - 2 * k); this.leaf(e); e.k = k; this.shadow(); } }
    { const k = [...this.peeks()].map(([i, f]) => i + [...f]).join(), was = [...(this.peek || [])].map(([i, f]) => i + [...f]).join(); if (k !== was) this.needBuild = true; }
    this.spells.frame(); this.ills.frame(); this.blaze.frame(dt);
    let moving = false; const d = this.fogTex.image.data;
    for (let i = 0; i < FOG * FOG; i++) { const a = this.w.fog[i] ? 1 : 0, b = this.fogNow[i]; if (a !== b) { this.fogNow[i] = Math.abs(a - b) < 0.04 ? a : b + (a - b) * Math.min(1, dt * 7); d[i] = this.fogNow[i] * 255; moving = true; } }
    { let on = 0; for (let i = 0; i < FOG * FOG && !on; i++) if (d[i]) on = 1; if (on !== this.u.uFogOn.value) { this.u.uFogOn.value = on; this.dirty = true; } }
    if (moving) { this.fogTex.needsUpdate = true; this.shadow(); }
    const rolling = this.dice.update(dt); if (rolling) this.shade();
    // Wind, water and smoke run at 30 frames a second when nothing else is happening.
    this.settleCam(); if (!this.dirty && !rolling && !(ambient && t - this.drawn > (this.quiet ? 62 : 30))) return;
    { const q = Math.min(0.1, (t - this.drawn) / 1000) * pace; this.folk.update(q); if (this.lampsh.tick(q, this.lamps)) this.dirty = true; }
    if (ambient || this.air.busy) this.air.update(Math.min(0.1, (t - this.drawn) / 1000) * pace, ambient ? this.smoke : [], ambient ? this.fires : [], this);
    // Slow device: see quality.js. Only a frame that follows a drawn one says anything, and not while the board is loading or being rebuilt.
    if (this.gov && this.ready && t > 5000 && drew && !built) { const q = this.gov.feed(raw); if (q !== this.tier) { this.setTier(q); this.onTier(q); } }
    const stale = this.dirty; this.drawn = t; this.dirty = false; const u = this.u; this.pave(); this.snowed(); this.s.updateMatrixWorld(); this.s.matrixWorldAutoUpdate = false; /* once for all passes of this picture */ u.uIn.value = this.view.cut ? 1 : 0; if (this.coverDirty && (this.view.cut ? 1 : 0) + u.uWet.value + u.uSnow.value + u.uRain.value + this.sky.k[2] > 0.001 && performance.now() - (this.coverAt || 0) > 220) this.coverPass(); this.lampsh.draw(this.r.shadowMap.needsUpdate || this.folk.list.some(e => e.path && e.root.visible && this.lampsh.now.some(q => q.l && Math.hypot(q.l[0] - e.x, q.l[1] - e.z) < q.l[2]))); this.ao.draw(this.s, this.cam, on => this.undress(on), stale); if (this.lens.draw()) this.dirty = true; this.s.matrixWorldAutoUpdate = true;
    this.onFrame();
  }
}
// The files of the minis leave out which way their surface faces. Points that share a place share it, so no seam shows.
function weld(g) {
  const p = g.attributes.position, ix = g.index, n = p.count, id = new Int32Array(n), at = new Map(), sum = []; for (let i = 0; i < n; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = at.get(k); if (j === undefined) { at.set(k, j = at.size); sum.push(0, 0, 0); } id[i] = j; }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), m = ix ? ix.count : n; for (let i = 0; i < m; i += 3) { const t = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j); A.fromBufferAttribute(p, t[0]); B.fromBufferAttribute(p, t[1]).sub(A); C.fromBufferAttribute(p, t[2]).sub(A); B.cross(C); for (const v of t) { const j = id[v] * 3; sum[j] += B.x; sum[j + 1] += B.y; sum[j + 2] += B.z; } }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = id[i] * 3; A.set(sum[j], sum[j + 1], sum[j + 2]); if (A.lengthSq()) A.normalize(); else A.y = 1; N.set([A.x, A.y, A.z], i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}
// A piece that is knocked over: it tips sideways over the edge of its base until the head rests on the ground, and lies across its own spot.
function lie(g, k, tall) { const a = (1.57 + Math.atan(0.28 / tall)) * k, r = 0.42; g.rotation.z = a; g.position.set(-r + r * Math.cos(a) + (r + tall * 0.5) * k, r * Math.sin(a), 0); }
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// How each season paints leaves and grass. tone is a tree's own number, so neighbours differ.
const SEASON = {
  tree: 'float lu=dot(vColor.rgb,vec3(.3,.6,.1));vec3 au=tone<.35?vec3(2.1,.72,.1):tone<.7?vec3(2.2,1.3,.18):vec3(1.6,.34,.12);vec3 sg=tone>.66?(tone>.84?vec3(5.6,4.9,4.7):vec3(6.0,2.7,3.6)):vec3(1.15,1.75,.45);vColor.rgb=mix(vColor.rgb,sg*lu,uSea.x);vColor.rgb=mix(vColor.rgb,au*lu,smoothstep(0.,1.,clamp(uSea.z*1.5-fract(tone*5.)*.5,0.,1.)));',
  tuft: 'float lu=dot(vColor.rgb,vec3(.3,.6,.1));vColor.rgb=lu*(uSea.x*vec3(.95,1.4,.42)+uSea.z*vec3(1.65,1.05,.34)+uSea.w*vec3(1.5,1.2,.72))+vColor.rgb*uSea.y;',
  core: 'float lu=dot(vColor.rgb,vec3(.3,.6,.1));vColor.rgb=mix(vColor.rgb,tone>.66?(tone>.84?vec3(.66,.5,.49):vec3(.55,.2,.28)):vec3(.13,.2,.05),uSea.x);vColor.rgb=mix(vColor.rgb,lu*(tone<.35?vec3(2.2,.75,.12):tone<.7?vec3(2.4,1.3,.2):vec3(1.7,.4,.15)),uSea.z);',
};
const V3 = new THREE.Vector3(), V2 = new THREE.Vector3(), PEOPLE = new Set(['farmer', 'villager', 'innkeeper', 'merchant', 'guard', 'bard', 'priest', 'queen', 'santa']), V1 = new THREE.Vector3(), BASE = new THREE.CylinderGeometry(0.394, 0.426, 0.032, 36), RING = new THREE.RingGeometry(0.44, 0.53, 32);

// Chimney smoke, sparks and building dust
class Air {
  constructor(s) {
    const n = this.n = 160, g = this.g = new THREE.BufferGeometry(); this.list = []; this.clock = 0; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setDrawRange(0, 0);
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, tone: { value: 1 } }, vertexShader: 'attribute vec4 look;attribute float size;uniform float px;varying vec4 c;void main(){c=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*px/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec4 c;uniform float tone;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb*(c.r>.95?1.:tone),c.a*smoothstep(1.,.15,d));}' })); this.m.frustumCulled = false; this.m.renderOrder = 3; s.add(this.m);
  }
  get busy() { return this.list.length > 0; }
  add(p) { if (this.list.length < this.n) this.list.push({ t: 0, vx: 0, vz: 0, vy: 0.3, ...p }); }
  dust(b) { if (this.damp) return; for (const e of edges(b)) for (let i = 0; i < (b.rd ? 1 : 5); i++) { const u = (Math.random() - 0.5) * e.L; this.add({ x: e.x + Math.cos(e.a) * u, y: 0.08, z: e.z - Math.sin(e.a) * u, vx: Math.sin(e.a) * 0.7, vz: Math.cos(e.a) * 0.7, vy: 0.25, life: 0.8 + Math.random() * 0.4, s: 0.35, g: 0.9, c: [0.78, 0.7, 0.55], a: 0.38 }); } }
  update(dt, smoke, fires, st) {
    st.damp = this.damp = st.u.uWet.value + st.u.uSnow.value > 0.3; this.m.material.uniforms.tone.value = 0.25 + 0.75 * st.u.uDay.value; const wx = st.u.uWind.value; this.clock += dt; if (this.clock > 0.32) { this.clock = 0; const hid = (x, z) => !st.gm && st.w.fog[st.w.fogI(x, z)]; for (const [x, y, z] of smoke) if (!hid(x, z)) this.add({ x, y, z, vx: 0.13 * wx * wx, vz: 0.05 * wx, vy: 0.42, life: 3.4, s: 0.16, g: 0.3, c: [0.88, 0.87, 0.85], a: 0.34 }); for (const [x, y, z] of fires) if (!hid(x, z)) { this.add({ x, y: y + 0.1, z, vy: 0.6, vx: 0.1, life: 1.8, s: 0.14, g: 0.24, c: [0.5, 0.48, 0.46], a: 0.3 }); this.add({ x: x + (Math.random() - 0.5) * 0.15, y, z, vy: 0.9, vx: (Math.random() - 0.5) * 0.3, life: 0.8, s: 0.05, g: -0.03, c: [1, 0.6, 0.2], a: 0.95 }); } }
    const p = this.g.attributes.position, l = this.g.attributes.look, s = this.g.attributes.size; this.list = this.list.filter(q => (q.t += dt) < q.life); this.list.forEach((q, i) => { const k = q.t / q.life, d = Math.exp(-q.t * 0.7); p.setXYZ(i, q.x + q.vx * q.t, q.y + q.vy * q.t * (0.5 + d * 0.5), q.z + q.vz * q.t); l.setXYZW(i, ...q.c, q.a * Math.min(1, k * 8) * (1 - k)); s.setX(i, Math.max(0.02, q.s + q.g * q.t)); }); p.needsUpdate = l.needsUpdate = s.needsUpdate = true; this.g.setDrawRange(0, this.list.length); this.m.material.uniforms.px.value = st.r.domElement.height / (2 * Math.tan(st.cam.fov * Math.PI / 360));
  }
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function noiseTile() { // tileable fractal noise: red broad, green fine, blue and alpha the slope of red
  const n = 256, d = new Uint8Array(n * n * 4), oct = (p, sd) => { const v = Float32Array.from({ length: p * p }, (_, i) => hash(i, sd)); return (x, y) => { const a = x / n * p, b = y / n * p, i = a | 0, j = b | 0, u = a - i, w = b - j, s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), i1 = (i + 1) % p, j1 = (j + 1) % p; return (v[j * p + i] * (1 - s) + v[j * p + i1] * s) * (1 - t) + (v[j1 * p + i] * (1 - s) + v[j1 * p + i1] * s) * t; }; };
  const R = [[4, 0.42], [8, 0.27], [16, 0.17], [32, 0.09], [64, 0.05]].map(([p, a], i) => [oct(p, i + 1), a]), G = [[16, 0.2], [32, 0.26], [64, 0.28], [128, 0.26]].map(([p, a], i) => [oct(p, i + 11), a]), hi = (v, k) => clamp((v - 0.5) * k + 0.5, 0, 1) * 255;
  const H0 = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = hi(H0[y * n + x] = R.reduce((s, [f, a]) => s + f(x, y) * a, 0), 1.6); d[o + 1] = hi(G.reduce((s, [f, a]) => s + f(x, y) * a, 0), 1.7); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, at = (i, j) => H0[((y + j) & 255) * n + ((x + i) & 255)]; let gx = 0, gy = 0; for (let k = -4; k <= 4; k++) { gx += at(4, k) - at(-4, k); gy += at(k, 4) - at(k, -4); } d[o + 2] = clamp(128 + gx * 130, 0, 255); d[o + 3] = clamp(128 + gy * 130, 0, 255); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function leafAtlas() { // 2x2: leaf spray, grass tuft, pine bough, blossom. White, so vertex colour sets the hue.
  const [c, x] = canvas(512, 512), leaf = (a, b, r, l, w, g) => { x.save(); x.translate(a, b); x.rotate(r); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * 0.45, 0, -l); x.quadraticCurveTo(-w, -l * 0.45, 0, 0); x.fill(); x.restore(); };
  for (let i = 0; i < 120; i++) { const a = i * 2.4 + hash(i, 45), r = Math.sqrt(1 - i / 120) * (84 + hash(i, 43) * 22), q = a + 1.57 + (hash(i, 41) - 0.5) * 4.4; leaf(128 + Math.cos(a) * r - Math.sin(q) * 14, 128 + Math.sin(a) * r + Math.cos(q) * 14, q, 30 + hash(i, 44) * 12, 16, 118 + hash(i, 46) * 62 + (i / 120) * 75 | 0); }
  for (let i = 0; i < 15; i++) { const u = (i - 7) / 7, l = 150 + hash(i, 42) * 80 - Math.abs(u) * 50; x.save(); x.translate(384 + u * 62, 254); x.rotate(u * 0.42); const g = x.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, '#dcdcdc'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.beginPath(); x.moveTo(-9, 0); x.quadraticCurveTo(-7, -l * 0.6, u * 18, -l); x.quadraticCurveTo(9, -l * 0.6, 9, 0); x.fill(); x.restore(); }
  for (let r = 0; r < 10; r++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) leaf(128, 282 + r * 20, Math.PI - s * (0.3 + k * 0.3 + hash(r, k, 47) * 0.14), 96 - r * 3 - k * 9, 10, 168 + r * 6 + (k % 2) * 24);
  for (let i = 0; i < 6; i++) leaf(384, 384, i * 1.047, 108, 58, 240 + (i % 2) * 15); x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(384, 384, 24, 0, 7); x.fill();
  // Clear pixels are black in a canvas and would outline every leaf, so fill them with leaf tone first.
  const im = x.getImageData(0, 0, 512, 512), d = new Uint8Array(im.data.buffer); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) d[i] = d[i + 1] = d[i + 2] = 236;
  const t = new THREE.DataTexture(d, 512, 512); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

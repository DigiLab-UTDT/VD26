/* ═══════════════════════════════════════════════════════
   Accesibilidad (reduced-motion) + gating global de animaciones (__viz)
   ═══════════════════════════════════════════════════════ */
/* ══ ACCESIBILIDAD: detección de movimiento reducido ══ */
window.prefersReducedMotion = false;
(function(){
  try{
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    window.prefersReducedMotion = mq.matches;
    mq.addEventListener('change', e => { window.prefersReducedMotion = e.matches; });
  }catch(_){}
})();

/* ══ GLOBAL ANIMATION GATING ══
   Pause per-section rAF loops when their section is off-screen,
   and pause everything when the tab is hidden. Big CPU/GPU saver. */
window.__viz = (function(){
  let pageVisible = !document.hidden;
  const gates = {};               // id -> bool (section on screen)
  document.addEventListener('visibilitychange', ()=>{
    pageVisible = !document.hidden;
    if(pageVisible) window.dispatchEvent(new Event('__vizresume'));
  });
  // Returns true if a loop keyed by `id` should run this frame.
  function active(id){ return pageVisible && gates[id] !== false; }
  // Observe a section element; toggles gate[id] and fires resume so paused loops restart.
  function observe(el, id, margin){
    if(!el) return;
    gates[id] = true;
    if(typeof IntersectionObserver === 'undefined') return; // loop stays always-on
    const io = new IntersectionObserver((es)=>{
      const wasOff = gates[id] === false;
      gates[id] = es[0].isIntersecting;
      if(gates[id] && wasOff) window.dispatchEvent(new Event('__vizresume'));
    }, { rootMargin: margin || '120px' });
    io.observe(el);
  }
  return { active, observe };
})();

/* ═══════════════════════════════════════════════════════
   Barra de progreso de scroll (gProgress)
   ═══════════════════════════════════════════════════════ */
(function(){
  const el=document.getElementById('gProgress');
  let ticking=false;
  function updateGP(){
    ticking=false;
    const d=document.documentElement;
    const pct=(d.scrollTop||document.body.scrollTop)/(d.scrollHeight-d.clientHeight)*100;
    if(el) el.style.width=Math.min(100,pct).toFixed(1)+'%';
  }
  window.addEventListener('scroll',()=>{
    if(!ticking){ ticking=true; requestAnimationFrame(updateGP); }
  },{passive:true});
})();

/* ═══════════════════════════════════════════════════════
   Sección 1/2 — Starfield + escena de dinosaurios (scene-svg, cielo, viewBox responsivo)
   ═══════════════════════════════════════════════════════ */
/* ══ S1: STARFIELD ══ */
const canvas=document.getElementById('starfield');
const ctx=canvas.getContext('2d');
function resizeCanvas(){canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight;drawStars();}
function drawStars(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(let i=0;i<280;i++){
    const x=Math.random()*canvas.width,y=Math.random()*canvas.height;
    const r=Math.random()*1.0,a=Math.random()*0.55+0.08;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=`rgba(200,215,240,${a})`;ctx.fill();
  }
}
resizeCanvas();window.addEventListener('resize',resizeCanvas);

/* ══ Responsive scene viewBox ══
   Builds a viewBox whose aspect ratio matches the container exactly, so the
   scene fully covers it (no empty bands) without cropping the action. The
   horizon (grass line at y≈308) is kept anchored low in frame; extra height
   is absorbed by the extended sky above and extended ground below, and extra
   width by the extended jungle/grass on the sides. */
(function(){
  const sceneSvg = document.getElementById('scene-svg');
  const wrap = document.getElementById('svgWrap');
  if(!sceneSvg || !wrap) return;

  // World bounds available after the extensions:
  //   x: -700 … 1600   (sky/ground span)
  //   y: -500 … 908    (sky top … ground bottom)
  const HORIZON = 308;          // grass line — visual anchor
  const BASE_CX = 450;          // center of original composition (900/2)
  const MIN_VB_H = 300;         // never zoom in tighter than this (keeps detail)
  const MAX_VB_H = 760;         // never zoom out further than this
  const SKY_LIMIT = -480;       // don't reveal above the sky rect
  const GROUND_LIMIT = 900;     // don't reveal below the ground rect
  const X_MIN = -680, X_MAX = 1580;

  function fitViewBox(){
    const cw = wrap.clientWidth, ch = wrap.clientHeight;
    if(!cw || !ch) return;
    const ratio = cw / ch;

    // Choose a viewBox height, then derive width from the container ratio.
    // Taller/narrower containers get a taller viewBox (more sky shown);
    // wider containers get a wider one (more landscape shown).
    let vbH = 420;
    // If the container is tall & narrow, grow height so width still covers.
    // If very wide, height can shrink a bit so we don't over-zoom-out.
    vbH = 420 * Math.max(1, (1 / ratio) * 1.15);
    vbH = Math.max(MIN_VB_H, Math.min(vbH, MAX_VB_H));
    let vbW = vbH * ratio;

    // Position vertically: keep the horizon ~72% down the frame so there's
    // always a band of grass below and plenty of sky above.
    let vbY = HORIZON - vbH * 0.72;
    // Clamp so we never reveal beyond the painted world.
    if(vbY < SKY_LIMIT) vbY = SKY_LIMIT;
    if(vbY + vbH > GROUND_LIMIT) vbY = GROUND_LIMIT - vbH;

    // Center horizontally on the original composition, clamped to world.
    let vbX = BASE_CX - vbW / 2;
    if(vbX < X_MIN) vbX = X_MIN;
    if(vbX + vbW > X_MAX) vbX = X_MAX - vbW;

    sceneSvg.setAttribute('viewBox',
      `${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`);
    // Exponer el tope vertical del viewBox para que el fondo del área de texto
    // pueda matchear el color del cielo justo en el borde superior visible de la
    // SVG (evita el escalón entre la sección de texto y la visualización).
    window.__skyVbY = vbY;
  }
  fitViewBox();
  window.addEventListener('resize', fitViewBox);
  // Re-fit after fonts/layout settle (sticky height can change on load).
  window.addEventListener('load', fitViewBox);
  setTimeout(fitViewBox, 200);
})();

/* ══ S1: ORBITAL SVG ══ */
const vis=document.getElementById('vis');
const NS='http://www.w3.org/2000/svg';
const ocx=170,ocy=170;
const oSvg=document.createElementNS(NS,'svg');
oSvg.setAttribute('viewBox','0 0 340 340');
oSvg.style.cssText='position:absolute;top:0;left:0;width:100%;height:100%;';
const d1=document.createElementNS(NS,'defs');
d1.innerHTML=`
  <radialGradient id="eg" cx="38%" cy="35%">
    <stop offset="0%" stop-color="#6dd4f8"/>
    <stop offset="55%" stop-color="#3aa4d8"/>
    <stop offset="100%" stop-color="#0d3a5c"/>
  </radialGradient>
  <radialGradient id="es" cx="50%" cy="50%">
    <stop offset="0%" stop-color="rgba(77,182,232,0.18)"/>
    <stop offset="100%" stop-color="rgba(77,182,232,0)"/>
  </radialGradient>`;
oSvg.appendChild(d1);
[45,70,95,120,148].forEach(r=>{
  const c=document.createElementNS(NS,'circle');
  c.setAttribute('cx',ocx);c.setAttribute('cy',ocy);c.setAttribute('r',r);
  c.setAttribute('fill','none');c.setAttribute('stroke','rgba(120,160,190,0.13)');c.setAttribute('stroke-width','0.8');
  oSvg.appendChild(c);
});
const dz=document.createElementNS(NS,'circle');
dz.setAttribute('cx',ocx);dz.setAttribute('cy',ocy);dz.setAttribute('r',28);
dz.setAttribute('fill','none');dz.setAttribute('stroke','rgba(232,93,55,0.2)');
dz.setAttribute('stroke-width','0.8');dz.setAttribute('stroke-dasharray','4 4');
oSvg.appendChild(dz);
const eh=document.createElementNS(NS,'circle');
eh.setAttribute('cx',ocx);eh.setAttribute('cy',ocy);eh.setAttribute('r',34);
eh.setAttribute('fill','url(#es)');oSvg.appendChild(eh);
const ee=document.createElementNS(NS,'circle');
ee.setAttribute('cx',ocx);ee.setAttribute('cy',ocy);ee.setAttribute('r',14);
ee.setAttribute('fill','url(#eg)');oSvg.appendChild(ee);
const aData=[
  {r:45,a:20,spd:0.60,d:false},{r:45,a:90,spd:0.60,d:false},
  {r:45,a:170,spd:0.60,d:true},{r:45,a:250,spd:0.60,d:false},{r:45,a:320,spd:0.60,d:false},
  {r:70,a:35,spd:0.42,d:false},{r:70,a:100,spd:0.42,d:false},{r:70,a:155,spd:0.42,d:false},
  {r:70,a:210,spd:0.42,d:true},{r:70,a:275,spd:0.42,d:false},{r:70,a:340,spd:0.42,d:false},
  {r:95,a:15,spd:0.30,d:false},{r:95,a:65,spd:0.30,d:false},{r:95,a:120,spd:0.30,d:false},
  {r:95,a:185,spd:0.30,d:false},{r:95,a:240,spd:0.30,d:true},{r:95,a:300,spd:0.30,d:false},{r:95,a:355,spd:0.30,d:false},
  {r:120,a:50,spd:0.22,d:false},{r:120,a:110,spd:0.22,d:false},{r:120,a:175,spd:0.22,d:false},
  {r:120,a:230,spd:0.22,d:false},{r:120,a:285,spd:0.22,d:true},{r:120,a:340,spd:0.22,d:false},
  {r:148,a:30,spd:0.16,d:false},{r:148,a:90,spd:0.16,d:false},{r:148,a:150,spd:0.16,d:false},
  {r:148,a:210,spd:0.16,d:false},{r:148,a:270,spd:0.16,d:true},{r:148,a:330,spd:0.16,d:false},
];
const oGrps=aData.map(a=>{
  const g=document.createElementNS(NS,'g');
  const dot=document.createElementNS(NS,'circle');
  dot.setAttribute('cx','0');dot.setAttribute('cy','0');
  dot.setAttribute('r',a.d?'4':a.r<70?'2.2':a.r<110?'1.8':'1.5');
  dot.setAttribute('fill',a.d?'#e8603a':'#d8dde8');
  if(!a.d)dot.setAttribute('opacity','0.75');
  g.appendChild(dot);
  if(a.d){const sh=document.createElementNS(NS,'circle');sh.setAttribute('cx','-1.2');sh.setAttribute('cy','-1.2');sh.setAttribute('r','1.4');sh.setAttribute('fill','rgba(255,200,170,0.28)');g.appendChild(sh);}
  oSvg.appendChild(g);
  return {el:g,...a};
});
vis.appendChild(oSvg);
let t=0, s1OrbRunning=false;
function animO(){
  if(!window.__viz.active('s1')){ s1OrbRunning=false; return; }
  s1OrbRunning=true;
  t+=0.009;
  oGrps.forEach(o=>{
    const angle=(o.a*Math.PI/180)+t*o.spd;
    o.el.setAttribute('transform',`translate(${(ocx+o.r*Math.cos(angle)).toFixed(2)},${(ocy+o.r*Math.sin(angle)).toFixed(2)})`);
  });
  requestAnimationFrame(animO);
}
window.__viz.observe(document.querySelector('.s1'),'s1');
function startS1Orb(){ if(!s1OrbRunning && window.__viz.active('s1')) animO(); }
window.addEventListener('__vizresume', startS1Orb);
startS1Orb();

/* ══ S1: MARKER ══ */
const marker=document.getElementById('marker');
let mPos=35,mTgt=52,mPause=0,s1MkRunning=false;
function animM(){
  if(!window.__viz.active('s1')){ s1MkRunning=false; return; }
  s1MkRunning=true;
  if(mPause>0)mPause--;
  else{const d=mTgt-mPos;if(Math.abs(d)<0.5){mTgt=15+Math.random()*68;mPause=~~(Math.random()*50+10);}else mPos+=d*0.025;}
  marker.style.left=mPos+'%';requestAnimationFrame(animM);
}
function startS1Mk(){ if(!s1MkRunning && window.__viz.active('s1')) animM(); }
window.addEventListener('__vizresume', startS1Mk);
startS1Mk();

/* ══ S1: FLICKER ══ */
function softFlicker(el){
  el.style.transition='opacity 1.4s ease';el.style.opacity=(0.2+Math.random()*0.3).toFixed(2);
  setTimeout(()=>{el.style.transition='opacity 1.8s ease';el.style.opacity='1';},600+Math.random()*800);
}
function schedF(el){setTimeout(()=>{softFlicker(el);schedF(el);},2000+Math.random()*3500);}
setTimeout(()=>schedF(document.getElementById('q1')),2800);
setTimeout(()=>schedF(document.getElementById('q2')),4200);





/* ══ SCROLL HELPERS ══ */
Math.clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
const eOut=t=>1-(1-t)*(1-t);
const eCub=t=>t*t*t;
function lerp(a,b,t){return a+(b-a)*t;}

/* Sky: 8-stop smooth gradient — no banding */
// Each stop: [night_r, night_g, night_b,  day_r, day_g, day_b]
const SKY_STOPS = [
  { id:'skyS0', night:[7, 16, 30],  day:[28, 95, 160] },
  { id:'skyS1', night:[7, 16, 30],  day:[30, 99, 165] },
  { id:'skyS2', night:[7, 16, 30],  day:[33,104, 171] },
  { id:'skyS3', night:[7, 16, 30],  day:[36,109, 176] },
  { id:'skyS4', night:[7, 16, 30],  day:[39,113, 181] },
  { id:'skyS5', night:[7, 16, 30],  day:[42,118, 187] },
  { id:'skyS6', night:[7, 16, 30],  day:[45,122, 192] },
  { id:'skyS7', night:[7, 16, 30],  day:[48,127, 198] },
];
const SKY_ELS = SKY_STOPS.map(s => ({
  el: document.getElementById(s.id), night: s.night, day: s.day
}));
const starsG=document.getElementById('starsG');
const sunG=document.getElementById('sunG');
const cloudsG=document.getElementById('cloudsG');
function colStr(a,b,t){
  return `rgb(${Math.round(lerp(a[0],b[0],t))},${Math.round(lerp(a[1],b[1],t))},${Math.round(lerp(a[2],b[2],t))})`;
}
// Color del cielo a una fracción vertical arbitraria (0=tope del skyRect, 1=base),
// interpolando espacialmente entre los 8 stops y luego noche→día por `ease`.
// El skyRect va de y=-500 a y=420 (alto 920); los stops están en estos offsets %.
const SKY_OFFS = [0,14,28,42,56,70,85,100];
function skyColAtFrac(frac, ease){
  const p = Math.clamp(frac,0,1)*100;
  let i=0; while(i < SKY_OFFS.length-1 && p > SKY_OFFS[i+1]) i++;
  const j = Math.min(i+1, SKY_STOPS.length-1);
  const span = (SKY_OFFS[j]-SKY_OFFS[i]) || 1;
  const tt = Math.clamp((p-SKY_OFFS[i])/span, 0, 1);
  const a = SKY_STOPS[i], b = SKY_STOPS[j];
  const night = [0,1,2].map(k=>a.night[k]+(b.night[k]-a.night[k])*tt);
  const day   = [0,1,2].map(k=>a.day[k]  +(b.day[k]  -a.day[k])  *tt);
  return colStr(night, day, ease);
}

/* ══ S2: SCROLL ══ */
const scrollScene  = document.getElementById('scrollScene');
const asteroidG    = document.getElementById('asteroidG');
const flashG       = document.getElementById('flashG');
const flashCircle  = document.getElementById('flashCircle');
const flashCore    = document.getElementById('flashCore');
const debrisG      = document.getElementById('debrisG');
const fireG        = document.getElementById('fireG');
const expAtmosG   = document.getElementById('expAtmosG');
const impactText   = document.getElementById('impactText');
const scrollHint   = document.getElementById('scrollHint');
const captionEl    = document.getElementById('captionEl');
const stickyBg     = document.getElementById('stickyCanvas');
const treesEl      = document.getElementById('jungleBg');
const frontFoliage = document.getElementById('frontFoliage');
const dinoIds      = ['d_ankylo','d_trex','d_stego','d_brachio','d_ptero'];

let s2Ticking=false, s2InView=true;
let s2Smooth=null;          // smoothed progress that eases toward the scroll target
let s2RafActive=false;      // whether the smoothing loop is currently running

// ── Cache all animated elements ONCE — looking them up every frame was the
//    main cause of jank, especially scaled up to fullscreen. ──
const S2EL = {};
['flashBloom','shockwaveG','shockRing','envGlowG','envWarmRect',
 'expA0','expA1','expA2','expA3','expA4',
 'heatB0','heatB1','heatB2','heatB3',
 'smkH0','smkH1','smkH2','ambientGlow'
].forEach(id => { S2EL[id] = document.getElementById(id); });
const dinoEls = dinoIds.map(id => document.getElementById(id));

function s2Render(){
  s2Ticking=false;
  const rect     = scrollScene.getBoundingClientRect();
  // Skip heavy DOM work entirely when the scene is far off-screen
  if(rect.bottom < -200 || rect.top > window.innerHeight + 200){ s2InView=false; s2RafActive=false; return; }
  s2InView=true;
  const total    = scrollScene.offsetHeight - window.innerHeight;
  const target   = Math.clamp(-rect.top / total, 0, 1);

  // Ease the rendered progress toward the scroll target for buttery motion.
  if(s2Smooth===null) s2Smooth=target;
  s2Smooth += (target - s2Smooth) * (window.prefersReducedMotion ? 1 : 0.18); // instant if reduced-motion
  if(Math.abs(target - s2Smooth) < 0.0008) s2Smooth = target; // snap when close enough
  const progress = s2Smooth;

  // Keep animating until the smoothed value has caught up to the target.
  if(progress !== target){
    if(!s2RafActive){ s2RafActive=true; requestAnimationFrame(()=>{ s2RafActive=false; s2Render(); }); }
  }

  /* ── PHASE 0: Space→Sky transition (0→0.30) ── */
  const skyT    = Math.clamp(progress / 0.30, 0, 1);
  const easeSky = eOut(skyT);

  // Body/canvas background
  // bg updated above in SKY_ELS.forEach block

  // Update all 8 sky gradient stops smoothly
  SKY_ELS.forEach(s => {
    if(s.el) s.el.setAttribute('stop-color', colStr(s.night, s.day, easeSky));
  });
  // Body bg matches the sky colour at the VISIBLE TOP of the SVG viewBox
  // (no longer skyS0, which sits far above the frame) so the text area and the
  // SVG sky read as one continuous celeste — sin borde brusco.
  const _vbY = (typeof window.__skyVbY === 'number') ? window.__skyVbY : 5.6;
  const bgTop = skyColAtFrac((_vbY + 500)/920, easeSky);
  // Aftermath: la banda de texto toma el MISMO tinte que el cielo de la SVG.
  // En vez de un rojo plano, compone sobre el celeste las dos capas full-frame
  // que usa la propia escena (envWarmRect + ambientGlow), con sus mismos alphas.
  // Queda sutil y termina EXACTAMENTE en el color en que queda el cielo de los
  // dinosaurios — sin escalón y sin rojo de más.
  const _impA = eOut(Math.clamp((progress - 0.54) / 0.38, 0, 1)); // = easedA
  let bgBand = bgTop;
  const _m = bgTop.match(/\d+/g);
  if(_m && _impA > 0){
    const _over = (base, c, a) => base + (c - base) * a;
    let _r = +_m[0], _g = +_m[1], _b = +_m[2];
    const _warmA = Math.clamp((progress - 0.58) / 0.20, 0, 1) * 0.18; // = envWarmRect rgba(255,90,10)
    _r = _over(_r, 255, _warmA); _g = _over(_g, 90, _warmA); _b = _over(_b, 10, _warmA);
    const _ambA = _impA * 0.12;                                       // = ambientGlow rgba(100,20,5)
    _r = _over(_r, 100, _ambA); _g = _over(_g, 20, _ambA); _b = _over(_b, 5, _ambA);
    bgBand = `rgb(${Math.round(_r)},${Math.round(_g)},${Math.round(_b)})`;
  }
  stickyBg.style.background = bgBand;

  // Stars fade out smoothly
  starsG.style.opacity  = String(Math.clamp(1 - easeSky*1.6, 0, 1));
  // Sun very subtle
  if(sunG) sunG.style.opacity = String(Math.clamp(easeSky*1.4-0.5, 0, 0.6));
  // Clouds ultra-subtle
  if(cloudsG) cloudsG.style.opacity = String(Math.clamp(easeSky*1.2-0.5, 0, 0.55));

  /* ── PHASE 1: Asteroid falls (0.15→0.55) ── */
  const app = Math.clamp((progress-0.15)/0.40, 0, 1);
  const ax  = 840+(450-840)*eCub(app);
  const ay  = -60+(310+60)*eCub(app)-60;
  asteroidG.setAttribute('transform',`translate(${ax.toFixed(1)},${ay.toFixed(1)})`);
  scrollHint.style.opacity=String(Math.clamp(1-app*3,0,1));

  if(progress<0.14){captionEl.textContent='↓ scrolleá para ver el impacto';captionEl.style.opacity='1';}
  else if(progress<0.50){captionEl.textContent='hace 66 millones de años, algo se acercaba…';captionEl.style.opacity='1';}
  else captionEl.style.opacity='0';

  /* ── PHASE 2: Flash & Shockwave (0.55→0.70) ── */
  const impP = Math.clamp((progress-0.55)/0.15, 0, 1);
  asteroidG.style.opacity = impP > 0 ? String(Math.clamp(1-eOut(impP*3), 0, 1)) : '1';

  // Flash: sharp peak then decay
  const flashPeak = Math.sin(impP * Math.PI);
  flashG.style.opacity = impP > 0 ? String(flashPeak) : '0';
  if(impP > 0){
    const fBloom  = S2EL.flashBloom;
    if(fBloom)  fBloom.setAttribute('r',  (320 * eOut(impP)).toFixed(1));
    flashCircle.setAttribute('r', (210 * eOut(impP)).toFixed(1));
    flashCore.setAttribute('r',   (75  * eOut(impP)).toFixed(1));
  }

  // Shockwave ring expands fast then fades
  const swaveEl  = S2EL.shockwaveG;
  const shockRing = S2EL.shockRing;
  if(swaveEl && shockRing){
    const swP = Math.clamp((progress-0.55)/0.20, 0, 1);
    swaveEl.style.opacity = String(Math.clamp(1 - swP*1.8, 0, 1) * Math.clamp(swP*4, 0, 1));
    shockRing.setAttribute('rx', (480 * eOut(swP)).toFixed(1));
    shockRing.setAttribute('ry', (90  * eOut(swP)).toFixed(1));
  }

  /* ── PHASE 3: Smoke+Fire build up (0.60→0.85) ── */
  const destP = Math.clamp((progress-0.60)/0.25, 0, 1);
  // Smoke rises in with slight delay after flash
  debrisG.style.opacity = String(eOut(destP));
  // Fire slightly faster
  const fireP = Math.clamp((progress-0.58)/0.22, 0, 1);
  fireG.style.opacity = String(eOut(fireP));

  // Environmental glow peaks mid-impact then slightly dims
  const envGlowEl = S2EL.envGlowG;
  const envWarmRect = S2EL.envWarmRect;
  if(envGlowEl){
    const envP = Math.clamp((progress-0.56)/0.18, 0, 1);
    envGlowEl.style.opacity = String(eOut(envP) * 0.9);
  }
  if(envWarmRect){
    const warmAlpha = Math.clamp((progress-0.58)/0.20, 0, 1) * 0.18;
    envWarmRect.setAttribute('fill', `rgba(255,80,10,${warmAlpha.toFixed(2)})`);
  }

  /* ── PHASE 4: Dinos fade (0.68→0.86) ── */
  const dOp=String(1-eOut(Math.clamp((progress-0.68)/0.18,0,1)));
  dinoEls.forEach(el=>{ if(el) el.style.opacity=dOp; });

  /* ── Volumetric explosion atmosphere (0.54→0.92) ── */
  const skyA = Math.clamp((progress - 0.54) / 0.38, 0, 1);
  const easedA = eOut(skyA);

  if(expAtmosG) expAtmosG.style.opacity = String(Math.clamp(easedA * 1.1, 0, 1));

  // Drive each gradient stop independently for smooth, unbounded diffusion
  // Core atmosphere: orange/red bleeds outward from impact
  const a0 = (easedA * 0.72).toFixed(2);
  const a1 = (easedA * 0.52).toFixed(2);
  const a2 = (easedA * 0.34).toFixed(2);
  const a3 = (easedA * 0.18).toFixed(2);
  const a4 = (easedA * 0.07).toFixed(2);
  const expA0El = S2EL.expA0;
  const expA1El = S2EL.expA1;
  const expA2El = S2EL.expA2;
  const expA3El = S2EL.expA3;
  const expA4El = S2EL.expA4;
  if(expA0El) expA0El.setAttribute('stop-color', `rgba(255,140,30,${a0})`);
  if(expA1El) expA1El.setAttribute('stop-color', `rgba(220,60,10,${a1})`);
  if(expA2El) expA2El.setAttribute('stop-color', `rgba(160,30,5,${a2})`);
  if(expA3El) expA3El.setAttribute('stop-color', `rgba(90,15,3,${a3})`);
  if(expA4El) expA4El.setAttribute('stop-color', `rgba(20,4,1,${a4})`);

  // Heat bleed: wide atmospheric fill, softer
  const hb0 = (easedA * 0.55).toFixed(2);
  const hb1 = (easedA * 0.32).toFixed(2);
  const hb2 = (easedA * 0.15).toFixed(2);
  const hb3 = (easedA * 0.05).toFixed(2);
  const hB0El = S2EL.heatB0;
  const hB1El = S2EL.heatB1;
  const hB2El = S2EL.heatB2;
  const hB3El = S2EL.heatB3;
  if(hB0El) hB0El.setAttribute('stop-color', `rgba(255,100,20,${hb0})`);
  if(hB1El) hB1El.setAttribute('stop-color', `rgba(180,40,8,${hb1})`);
  if(hB2El) hB2El.setAttribute('stop-color', `rgba(80,15,3,${hb2})`);
  if(hB3El) hB3El.setAttribute('stop-color', `rgba(10,2,0,${hb3})`);

  // Smoke-heat mix upper dissolve
  const sh0 = (easedA * 0.40).toFixed(2);
  const sh1 = (easedA * 0.22).toFixed(2);
  const sh2 = (easedA * 0.08).toFixed(2);
  const smkH0El = S2EL.smkH0;
  const smkH1El = S2EL.smkH1;
  const smkH2El = S2EL.smkH2;
  if(smkH0El) smkH0El.setAttribute('stop-color', `rgba(120,40,10,${sh0})`);
  if(smkH1El) smkH1El.setAttribute('stop-color', `rgba(60,18,5,${sh1})`);
  if(smkH2El) smkH2El.setAttribute('stop-color', `rgba(10,3,0,${sh2})`);

  // Ambient glow — barely visible, entire sky warmth
  const ambEl = S2EL.ambientGlow;
  if(ambEl) ambEl.setAttribute('fill', `rgba(100,20,5,${(easedA*0.12).toFixed(2)})`);

  /* ── Jungle darkens (0.63→0.82) ── */
  if(treesEl)    treesEl.style.opacity   =String(0.55*(1-eOut(destP)*0.9));
  if(frontFoliage) frontFoliage.style.opacity=String(1-eOut(destP)*0.88);

  /* ── Final text (0.87→1.0) ── */
  impactText.style.opacity=String(eOut(Math.clamp((progress-0.87)/0.13,0,1)));
}
window.addEventListener('scroll',()=>{
  if(!s2Ticking){ s2Ticking=true; requestAnimationFrame(s2Render); }
},{passive:true});
s2Render();

/* ═══════════════════════════════════════════════════════
   Sección 2.5 — Línea de tiempo / zoom temporal (stlbg + reveals)
   ═══════════════════════════════════════════════════════ */
(function(){
  // ── Background starfield (static, matches house style) ──
  const bg = document.getElementById('stlbg');
  if(bg){
    function drawStl(){
      bg.width = bg.offsetWidth; bg.height = bg.offsetHeight;
      const xc = bg.getContext('2d'), W = bg.width, H = bg.height;
      xc.clearRect(0,0,W,H);
      const n = Math.min(520, Math.round(W*H/9000));
      for(let i=0;i<n;i++){
        xc.beginPath();
        xc.arc(Math.random()*W, Math.random()*H, Math.random()*.5+.1, 0, Math.PI*2);
        xc.fillStyle = `rgba(200,215,245,${Math.random()*.13+.03})`;
        xc.fill();
      }
    }
    drawStl();
    window.addEventListener('resize', drawStl);
    window.addEventListener('load', drawStl);
  }

  // ── Reveal beats as they enter the viewport (no scroll-lock) ──
  const items = document.querySelectorAll('#sTimeline .stl-reveal');
  if(typeof IntersectionObserver !== 'undefined' && !window.prefersReducedMotion){
    const io = new IntersectionObserver((es)=>{
      es.forEach(e=>{
        if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold:0.18, rootMargin:'0px 0px -8% 0px' });
    items.forEach(el=>io.observe(el));
  } else {
    items.forEach(el=>el.classList.add('in'));
  }
})();

/* ═══════════════════════════════════════════════════════
   Sección 3 — Cisne Negro (s3stars, transición desde la escena)
   ═══════════════════════════════════════════════════════ */
(function(){
  const c = document.getElementById('s3stars');
  if(!c) return;

  // Always use full window dimensions — not canvas.offsetWidth which can be 0
  function resize(){
    c.width  = window.innerWidth;
    c.height = window.innerHeight;
    draw();
  }

  // EXCLUSION ZONE: upper-left 25% x 25% of screen gets ZERO stars
  function ok(fx, fy){ return !(fx < 0.25 && fy < 0.25); }

  let s1=[], s2=[], s3x=[];
  const heroPos=[
    // Deliberately placed AWAY from upper-left corner
    {fx:.40,fy:.05},{fx:.60,fy:.09},{fx:.76,fy:.13},{fx:.88,fy:.07},{fx:.96,fy:.18},
    {fx:.26,fy:.30},{fx:.48,fy:.24},{fx:.70,fy:.32},{fx:.86,fy:.44},{fx:.97,fy:.36},
    {fx:.12,fy:.48},{fx:.32,fy:.54},{fx:.56,fy:.50},{fx:.74,fy:.58},{fx:.90,fy:.64},
    {fx:.08,fy:.70},{fx:.28,fy:.78},{fx:.52,fy:.84},{fx:.72,fy:.90},{fx:.92,fy:.80},
  ];

  function gen(){
    s1=[]; s2=[]; s3x=[];
    let att;
    att=0; while(s1.length<760 && att<5000){ att++;
      const fx=Math.random(), fy=Math.random();
      if(ok(fx,fy)) s1.push({fx,fy,r:Math.random()*.45+.12,a:Math.random()*.14+.03});
    }
    att=0; while(s2.length<320 && att<3000){ att++;
      const fx=Math.random(), fy=Math.random();
      if(ok(fx,fy)) s2.push({fx,fy,r:Math.random()*.70+.22,a:Math.random()*.22+.06,v:Math.random()>.82});
    }
    att=0; while(s3x.length<72 && att<1500){ att++;
      const fx=Math.random(), fy=Math.random();
      if(ok(fx,fy)) s3x.push({fx,fy,r:Math.random()*.90+.50,a:Math.random()*.25+.15,v:Math.random()>.64});
    }
  }
  gen();

  function draw(){
    const ctx=c.getContext('2d'), W=c.width, H=c.height;
    ctx.clearRect(0,0,W,H);

    // Layer 1: micro-stars
    s1.forEach(s=>{
      ctx.beginPath(); ctx.arc(s.fx*W,s.fy*H,s.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(202,215,242,${s.a})`; ctx.fill();
    });
    // Layer 2: mid stars
    s2.forEach(s=>{
      ctx.beginPath(); ctx.arc(s.fx*W,s.fy*H,s.r,0,Math.PI*2);
      ctx.fillStyle=s.v?`rgba(192,162,255,${s.a})`:`rgba(215,226,248,${s.a})`; ctx.fill();
    });
    // Layer 3: glow stars
    s3x.forEach(s=>{
      const x=s.fx*W, y=s.fy*H, col=s.v?[178,142,255]:[222,232,255];
      const g=ctx.createRadialGradient(x,y,0,x,y,s.r*5.5);
      g.addColorStop(0,`rgba(${col},${(s.a*.58).toFixed(2)})`);
      g.addColorStop(1,`rgba(${col},0)`);
      ctx.fillStyle=g; ctx.fillRect(x-s.r*5.5,y-s.r*5.5,s.r*11,s.r*11);
      ctx.beginPath(); ctx.arc(x,y,s.r,0,Math.PI*2);
      ctx.fillStyle=s.v?`rgba(208,182,255,${s.a})`:`rgba(240,246,255,${s.a})`; ctx.fill();
    });

    // Layer 4: hero stars with diffraction cross — all outside exclusion zone
    heroPos.forEach(({fx,fy})=>{
      const x=fx*W, y=fy*H, v=Math.random()>.5;
      const col=v?[185,150,255]:[230,240,255];
      const sz=Math.random()*1.5+1.2;
      const bloom=ctx.createRadialGradient(x,y,0,x,y,sz*15);
      bloom.addColorStop(0,`rgba(${col},.10)`); bloom.addColorStop(1,`rgba(${col},0)`);
      ctx.fillStyle=bloom; ctx.fillRect(x-sz*15,y-sz*15,sz*30,sz*30);
      [[x-sz*13,y,x+sz*13,y],[x,y-sz*13,x,y+sz*13]].forEach(([x0,y0,x1,y1])=>{
        const lg=ctx.createLinearGradient(x0,y0,x1,y1);
        lg.addColorStop(0,`rgba(${col},0)`); lg.addColorStop(.5,`rgba(${col},.28)`); lg.addColorStop(1,`rgba(${col},0)`);
        ctx.strokeStyle=lg; ctx.lineWidth=.85;
        ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
      });
      ctx.beginPath(); ctx.arc(x,y,sz,0,Math.PI*2); ctx.fillStyle=`rgba(255,253,255,.96)`; ctx.fill();
    });

    // Nebula veils — none near upper-left
    [{fx:.68,fy:.22,r:.32,c:'52,18,155',a:.03},
     {fx:.22,fy:.60,r:.26,c:'38,12,115',a:.025},
     {fx:.50,fy:.80,r:.28,c:'32,10,108',a:.02},
     {fx:.85,fy:.65,r:.22,c:'28,8,95', a:.02},
     {fx:.45,fy:.40,r:.20,c:'46,15,135',a:.02}
    ].forEach(v=>{
      const g=ctx.createRadialGradient(v.fx*W,v.fy*H,0,v.fx*W,v.fy*H,v.r*W);
      g.addColorStop(0,`rgba(${v.c},${v.a})`);
      g.addColorStop(.6,`rgba(${v.c},${(v.a*.28).toFixed(3)})`);
      g.addColorStop(1,`rgba(${v.c},0)`);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    });
  }

  resize();
  window.addEventListener('resize', resize);
  // Full redraw every 12s for variety
  setInterval(()=>{ gen(); draw(); }, 12000);

  // ── TWINKLE: randomly flicker individual stars every ~80ms ──
  // We overdraw a handful of stars each tick with slightly shifted alpha
  // without clearing the canvas — giving a gentle independent flicker
  (function twinkle(){
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    // Pick 6-10 random stars from s1+s2 and redraw with new alpha
    const pool = [...s1, ...s2];
    const count = 6 + Math.floor(Math.random() * 5);
    for(let i = 0; i < count; i++){
      const s = pool[Math.floor(Math.random() * pool.length)];
      if(!s) continue;
      const x = s.fx * W, y = s.fy * H;
      // Erase the old pixel
      ctx.clearRect(x - s.r - 1, y - s.r - 1, s.r * 2 + 2, s.r * 2 + 2);
      // Redraw with new alpha (oscillates between dim and bright)
      const newA = Math.random() * (s.a * 2.2);  // can go brighter or darker
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2);
      const violet = s.v;
      ctx.fillStyle = violet
        ? `rgba(192,162,255,${Math.min(newA, 0.55).toFixed(2)})`
        : `rgba(215,226,248,${Math.min(newA, 0.55).toFixed(2)})`;
      ctx.fill();
    }
    // Also flicker a couple of glow stars more dramatically
    if(s3x.length){
      const gs = s3x[Math.floor(Math.random() * s3x.length)];
      const x = gs.fx * W, y = gs.fy * H;
      ctx.clearRect(x - gs.r * 6, y - gs.r * 6, gs.r * 12, gs.r * 12);
      const na = (Math.random() > 0.5 ? gs.a * 1.6 : gs.a * 0.4);
      const col = gs.v ? [178,142,255] : [222,232,255];
      const g = ctx.createRadialGradient(x,y,0,x,y,gs.r*5.5);
      g.addColorStop(0, `rgba(${col},${Math.min(na*.58,0.45).toFixed(2)})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x-gs.r*5.5,y-gs.r*5.5,gs.r*11,gs.r*11);
      ctx.beginPath(); ctx.arc(x,y,gs.r,0,Math.PI*2);
      ctx.fillStyle = gs.v
        ? `rgba(208,182,255,${Math.min(na,0.55).toFixed(2)})`
        : `rgba(240,246,255,${Math.min(na,0.55).toFixed(2)})`;
      ctx.fill();
    }
    setTimeout(twinkle, 60 + Math.random() * 100);
  })();
  window.__viz.observe(document.getElementById('s3'),'s3','100px');
})();

/* ═══════════════════════════════════════════════════════
   Sección 4 — Sistema de asteroides / órbitas (s4bg, orbCanvas)
   ═══════════════════════════════════════════════════════ */
(function(){
  /* ── Background stars ── */
  const bg = document.getElementById('s4bg');
  function drawBg(){
    bg.width = window.innerWidth; bg.height = window.innerHeight;
    const ctx = bg.getContext('2d'), W=bg.width, H=bg.height;
    ctx.clearRect(0,0,W,H);
    for(let i=0;i<420;i++){
      const x=Math.random()*W, y=Math.random()*H;
      const r=Math.random()*.48+.10, a=Math.random()*.14+.03;
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle=`rgba(200,215,245,${a})`; ctx.fill();
    }
  }
  drawBg();
  window.addEventListener('resize', drawBg);

  /* ── Orbital animation ── */
  const orb = document.getElementById('orbCanvas');
  const ctx  = orb.getContext('2d');

  // Orbit radii (% of min canvas dimension / 2)
  const ORBIT_R_FRAC = [0.195, 0.330, 0.455, 0.570, 0.685];

  // Distance labels for each orbit
  const ORBIT_LABELS = [
    '0 – 500.000 km',
    '500.001 – 2M km',
    '2 – 5M km',
    '5 – 10M km',
    '10M+ km',
  ];

  // Real asteroid data from NASA close approaches CSV (100 asteroids)
  const ASTEROID_DATA = [{"name": "137108 (1999 AN10", "orbit": 0, "angle": 0.27, "speed": 0.558, "r": 5.5, "haz": true, "dist": 389855, "mag": 18.1, "size": "medium"}, {"name": "99942 Apophis (2004 MN4", "orbit": 0, "angle": 0.484, "speed": 0.562, "r": 5.5, "haz": true, "dist": 38011, "mag": 19.1, "size": "medium"}, {"name": "153814 (2001 WN5", "orbit": 0, "angle": 0.823, "speed": 0.576, "r": 5.5, "haz": true, "dist": 248711, "mag": 18.3, "size": "medium"}, {"name": "2015 TB145", "orbit": 0, "angle": 1.169, "speed": 0.551, "r": 5.5, "haz": true, "dist": 486807, "mag": 20.0, "size": "medium"}, {"name": "2024 QP2", "orbit": 0, "angle": 1.458, "speed": 0.567, "r": 5.5, "haz": true, "dist": 220532, "mag": 21.5, "size": "medium"}, {"name": "2024 VK3", "orbit": 0, "angle": 1.803, "speed": 0.572, "r": 2.2, "haz": false, "dist": 438812, "mag": 27.4, "size": "small"}, {"name": "2022 GC", "orbit": 0, "angle": 2.149, "speed": 0.557, "r": 2.2, "haz": false, "dist": 52900, "mag": 29.0, "size": "small"}, {"name": "2024 RX13", "orbit": 0, "angle": 2.369, "speed": 0.562, "r": 2.2, "haz": false, "dist": 85724, "mag": 31.1, "size": "small"}, {"name": "2020 XE1", "orbit": 0, "angle": 2.727, "speed": 0.559, "r": 2.2, "haz": false, "dist": 326695, "mag": 26.7, "size": "small"}, {"name": "2020 UV", "orbit": 0, "angle": 3.041, "speed": 0.559, "r": 2.2, "haz": false, "dist": 483661, "mag": 27.4, "size": "small"}, {"name": "2026 BP7", "orbit": 0, "angle": 3.324, "speed": 0.574, "r": 2.2, "haz": false, "dist": 419637, "mag": 31.0, "size": "small"}, {"name": "2020 VP1", "orbit": 0, "angle": 3.676, "speed": 0.55, "r": 2.2, "haz": false, "dist": 183264, "mag": 27.7, "size": "small"}, {"name": "2018 WZ1", "orbit": 0, "angle": 3.933, "speed": 0.561, "r": 2.2, "haz": false, "dist": 109075, "mag": 29.4, "size": "small"}, {"name": "2020 SN5", "orbit": 0, "angle": 4.304, "speed": 0.56, "r": 2.2, "haz": false, "dist": 201550, "mag": 28.1, "size": "small"}, {"name": "2016 GO134", "orbit": 0, "angle": 4.587, "speed": 0.555, "r": 2.2, "haz": false, "dist": 331932, "mag": 27.6, "size": "small"}, {"name": "2021 RG6", "orbit": 0, "angle": 4.876, "speed": 0.561, "r": 2.2, "haz": false, "dist": 85051, "mag": 28.9, "size": "small"}, {"name": "2023 HT", "orbit": 0, "angle": 5.209, "speed": 0.554, "r": 2.2, "haz": false, "dist": 177830, "mag": 30.0, "size": "small"}, {"name": "2021 VK3", "orbit": 0, "angle": 5.598, "speed": 0.556, "r": 2.2, "haz": false, "dist": 84883, "mag": 30.5, "size": "small"}, {"name": "2022 CG7", "orbit": 0, "angle": 5.875, "speed": 0.55, "r": 2.2, "haz": false, "dist": 50990, "mag": 28.6, "size": "small"}, {"name": "2025 FC2", "orbit": 0, "angle": 6.132, "speed": 0.571, "r": 2.2, "haz": false, "dist": 252897, "mag": 28.4, "size": "small"}, {"name": "2022 UD9", "orbit": 1, "angle": 0.8, "speed": 0.382, "r": 5.5, "haz": true, "dist": 1778553, "mag": 21.8, "size": "medium"}, {"name": "35396 (1997 XF11", "orbit": 1, "angle": 1.152, "speed": 0.378, "r": 11.0, "haz": true, "dist": 929228, "mag": 17.0, "size": "large"}, {"name": "357439 (2004 BL86", "orbit": 1, "angle": 1.441, "speed": 0.364, "r": 5.5, "haz": true, "dist": 1199593, "mag": 19.3, "size": "medium"}, {"name": "292220 (2006 SU49", "orbit": 1, "angle": 1.755, "speed": 0.374, "r": 5.5, "haz": true, "dist": 1225431, "mag": 19.4, "size": "medium"}, {"name": "826936 (1998 HH49", "orbit": 1, "angle": 2.088, "speed": 0.367, "r": 5.5, "haz": true, "dist": 1173362, "mag": 21.4, "size": "medium"}, {"name": "745311 (2010 XC15", "orbit": 1, "angle": 2.415, "speed": 0.389, "r": 5.5, "haz": true, "dist": 772315, "mag": 21.5, "size": "medium"}, {"name": "2020 BK13", "orbit": 1, "angle": 2.71, "speed": 0.386, "r": 2.2, "haz": false, "dist": 579408, "mag": 28.5, "size": "small"}, {"name": "2022 KK2", "orbit": 1, "angle": 2.986, "speed": 0.37, "r": 2.2, "haz": false, "dist": 1661798, "mag": 28.4, "size": "small"}, {"name": "2018 LR2", "orbit": 1, "angle": 3.357, "speed": 0.369, "r": 2.2, "haz": false, "dist": 1509121, "mag": 26.0, "size": "small"}, {"name": "2024 UT11", "orbit": 1, "angle": 3.615, "speed": 0.37, "r": 2.2, "haz": false, "dist": 1793352, "mag": 25.9, "size": "small"}, {"name": "2022 FB", "orbit": 1, "angle": 3.96, "speed": 0.385, "r": 2.2, "haz": false, "dist": 871653, "mag": 26.5, "size": "small"}, {"name": "2016 WG7", "orbit": 1, "angle": 4.255, "speed": 0.372, "r": 2.2, "haz": false, "dist": 1001877, "mag": 26.0, "size": "small"}, {"name": "2016 EN156", "orbit": 1, "angle": 4.645, "speed": 0.384, "r": 2.2, "haz": false, "dist": 601800, "mag": 27.8, "size": "small"}, {"name": "2021 TT4", "orbit": 1, "angle": 4.972, "speed": 0.376, "r": 2.2, "haz": false, "dist": 1951953, "mag": 28.1, "size": "small"}, {"name": "2025 SW20", "orbit": 1, "angle": 5.229, "speed": 0.367, "r": 2.2, "haz": false, "dist": 659955, "mag": 26.7, "size": "small"}, {"name": "2008 WS62", "orbit": 1, "angle": 5.5, "speed": 0.38, "r": 2.2, "haz": false, "dist": 1975407, "mag": 25.1, "size": "small"}, {"name": "2019 JY1", "orbit": 1, "angle": 5.826, "speed": 0.362, "r": 2.2, "haz": false, "dist": 1129248, "mag": 28.2, "size": "small"}, {"name": "2024 XN7", "orbit": 1, "angle": 6.197, "speed": 0.361, "r": 2.2, "haz": false, "dist": 587004, "mag": 27.2, "size": "small"}, {"name": "2017 XW61", "orbit": 1, "angle": 0.259, "speed": 0.376, "r": 2.2, "haz": false, "dist": 1196948, "mag": 25.5, "size": "small"}, {"name": "2022 YC4", "orbit": 1, "angle": 0.523, "speed": 0.378, "r": 2.2, "haz": false, "dist": 667883, "mag": 27.9, "size": "small"}, {"name": "1999 UR", "orbit": 2, "angle": 1.383, "speed": 0.241, "r": 5.5, "haz": true, "dist": 3666904, "mag": 21.5, "size": "medium"}, {"name": "2022 UU11", "orbit": 2, "angle": 1.71, "speed": 0.253, "r": 5.5, "haz": true, "dist": 4711258, "mag": 21.1, "size": "medium"}, {"name": "875163 (1998 SH2", "orbit": 2, "angle": 2.018, "speed": 0.242, "r": 5.5, "haz": true, "dist": 3108484, "mag": 20.9, "size": "medium"}, {"name": "2021 XL6", "orbit": 2, "angle": 2.389, "speed": 0.261, "r": 5.5, "haz": true, "dist": 2248279, "mag": 21.2, "size": "medium"}, {"name": "441987 (2010 NY65", "orbit": 2, "angle": 2.64, "speed": 0.251, "r": 5.5, "haz": true, "dist": 4118103, "mag": 21.4, "size": "medium"}, {"name": "2011 GA", "orbit": 2, "angle": 2.961, "speed": 0.262, "r": 5.5, "haz": true, "dist": 2607992, "mag": 20.7, "size": "medium"}, {"name": "2025 TJ11", "orbit": 2, "angle": 3.35, "speed": 0.244, "r": 2.2, "haz": false, "dist": 2744612, "mag": 25.8, "size": "small"}, {"name": "2021 BK3", "orbit": 2, "angle": 3.677, "speed": 0.246, "r": 2.2, "haz": false, "dist": 3183270, "mag": 24.8, "size": "small"}, {"name": "2021 EF", "orbit": 2, "angle": 4.01, "speed": 0.269, "r": 2.2, "haz": false, "dist": 4516084, "mag": 26.9, "size": "small"}, {"name": "2025 YY2", "orbit": 2, "angle": 4.23, "speed": 0.244, "r": 2.2, "haz": false, "dist": 2705622, "mag": 28.2, "size": "small"}, {"name": "2019 AU", "orbit": 2, "angle": 4.582, "speed": 0.24, "r": 2.2, "haz": false, "dist": 2987687, "mag": 26.7, "size": "small"}, {"name": "2015 VC2", "orbit": 2, "angle": 4.833, "speed": 0.24, "r": 2.2, "haz": false, "dist": 2230333, "mag": 27.4, "size": "small"}, {"name": "2018 CB2", "orbit": 2, "angle": 5.222, "speed": 0.262, "r": 2.2, "haz": false, "dist": 2497040, "mag": 25.0, "size": "small"}, {"name": "2024 YU5", "orbit": 2, "angle": 5.461, "speed": 0.26, "r": 2.2, "haz": false, "dist": 4531853, "mag": 24.9, "size": "small"}, {"name": "2017 GR6", "orbit": 2, "angle": 5.801, "speed": 0.254, "r": 2.2, "haz": false, "dist": 4596219, "mag": 26.4, "size": "small"}, {"name": "2022 DT3", "orbit": 2, "angle": 6.196, "speed": 0.247, "r": 2.2, "haz": false, "dist": 3744263, "mag": 26.1, "size": "small"}, {"name": "2024 EB3", "orbit": 2, "angle": 0.139, "speed": 0.243, "r": 2.2, "haz": false, "dist": 4766168, "mag": 24.5, "size": "small"}, {"name": "2021 XQ2", "orbit": 2, "angle": 0.447, "speed": 0.242, "r": 2.2, "haz": false, "dist": 3846990, "mag": 25.4, "size": "small"}, {"name": "2014 JU15", "orbit": 2, "angle": 0.837, "speed": 0.264, "r": 2.2, "haz": false, "dist": 4318898, "mag": 24.8, "size": "small"}, {"name": "2022 YU3", "orbit": 2, "angle": 1.082, "speed": 0.253, "r": 2.2, "haz": false, "dist": 3768530, "mag": 25.9, "size": "small"}, {"name": "2024 EK1", "orbit": 3, "angle": 0.66, "speed": 0.178, "r": 5.5, "haz": true, "dist": 7766176, "mag": 21.9, "size": "medium"}, {"name": "2016 GB1", "orbit": 3, "angle": 0.88, "speed": 0.163, "r": 5.5, "haz": true, "dist": 9590520, "mag": 21.6, "size": "medium"}, {"name": "2017 TN6", "orbit": 3, "angle": 1.238, "speed": 0.17, "r": 5.5, "haz": true, "dist": 9889857, "mag": 21.2, "size": "medium"}, {"name": "2022 UE28", "orbit": 3, "angle": 1.49, "speed": 0.17, "r": 5.5, "haz": true, "dist": 8975179, "mag": 21.3, "size": "medium"}, {"name": "226514 (2003 UX34", "orbit": 3, "angle": 1.911, "speed": 0.167, "r": 5.5, "haz": true, "dist": 7315012, "mag": 20.2, "size": "medium"}, {"name": "445305 (2010 DM56", "orbit": 3, "angle": 2.206, "speed": 0.174, "r": 5.5, "haz": true, "dist": 8879453, "mag": 19.8, "size": "medium"}, {"name": "2021 JR6", "orbit": 3, "angle": 2.526, "speed": 0.165, "r": 2.2, "haz": false, "dist": 8395506, "mag": 24.6, "size": "small"}, {"name": "2023 WA", "orbit": 3, "angle": 2.759, "speed": 0.182, "r": 2.2, "haz": false, "dist": 6835160, "mag": 28.5, "size": "small"}, {"name": "2020 HX1", "orbit": 3, "angle": 3.098, "speed": 0.186, "r": 2.2, "haz": false, "dist": 5014871, "mag": 24.0, "size": "small"}, {"name": "2020 VY1", "orbit": 3, "angle": 3.375, "speed": 0.18, "r": 2.2, "haz": false, "dist": 5068015, "mag": 25.8, "size": "small"}, {"name": "2016 SN3", "orbit": 3, "angle": 3.77, "speed": 0.173, "r": 2.2, "haz": false, "dist": 5538529, "mag": 23.3, "size": "small"}, {"name": "2025 DV3", "orbit": 3, "angle": 4.003, "speed": 0.18, "r": 2.2, "haz": false, "dist": 6875805, "mag": 25.9, "size": "small"}, {"name": "2025 VE2", "orbit": 3, "angle": 4.361, "speed": 0.167, "r": 2.2, "haz": false, "dist": 5271752, "mag": 27.1, "size": "small"}, {"name": "2019 XZ2", "orbit": 3, "angle": 4.682, "speed": 0.168, "r": 2.2, "haz": false, "dist": 9043981, "mag": 24.7, "size": "small"}, {"name": "2020 TS4", "orbit": 3, "angle": 5.008, "speed": 0.16, "r": 2.2, "haz": false, "dist": 7655895, "mag": 27.9, "size": "small"}, {"name": "2016 EX202", "orbit": 3, "angle": 5.322, "speed": 0.17, "r": 2.2, "haz": false, "dist": 7173453, "mag": 25.6, "size": "small"}, {"name": "2020 UG4", "orbit": 3, "angle": 5.649, "speed": 0.172, "r": 2.2, "haz": false, "dist": 6911219, "mag": 24.6, "size": "small"}, {"name": "2021 GQ4", "orbit": 3, "angle": 5.938, "speed": 0.188, "r": 2.2, "haz": false, "dist": 5184460, "mag": 25.6, "size": "small"}, {"name": "2025 XJ4", "orbit": 3, "angle": 6.265, "speed": 0.18, "r": 2.2, "haz": false, "dist": 5503326, "mag": 25.0, "size": "small"}, {"name": "2018 DE1", "orbit": 3, "angle": 0.283, "speed": 0.178, "r": 2.2, "haz": false, "dist": 7539424, "mag": 25.5, "size": "small"}, {"name": "612901 (2004 XP14", "orbit": 4, "angle": 1.107, "speed": 0.128, "r": 5.5, "haz": true, "dist": 10937303, "mag": 19.8, "size": "medium"}, {"name": "2024 FP2", "orbit": 4, "angle": 1.453, "speed": 0.123, "r": 5.5, "haz": true, "dist": 12802208, "mag": 21.3, "size": "medium"}, {"name": "518640 (2008 KZ5", "orbit": 4, "angle": 1.723, "speed": 0.116, "r": 5.5, "haz": true, "dist": 11257087, "mag": 20.1, "size": "medium"}, {"name": "2016 CZ135", "orbit": 4, "angle": 2.106, "speed": 0.127, "r": 5.5, "haz": true, "dist": 14563034, "mag": 20.6, "size": "medium"}, {"name": "2021 PN26", "orbit": 4, "angle": 2.433, "speed": 0.129, "r": 5.5, "haz": true, "dist": 11964618, "mag": 20.4, "size": "medium"}, {"name": "162474 (2000 LB16", "orbit": 4, "angle": 2.697, "speed": 0.121, "r": 5.5, "haz": true, "dist": 14690299, "mag": 18.6, "size": "medium"}, {"name": "2026 EL1", "orbit": 4, "angle": 2.974, "speed": 0.125, "r": 2.2, "haz": false, "dist": 14399772, "mag": 28.1, "size": "small"}, {"name": "2025 WC16", "orbit": 4, "angle": 3.319, "speed": 0.11, "r": 2.2, "haz": false, "dist": 13176078, "mag": 25.4, "size": "small"}, {"name": "2020 YB", "orbit": 4, "angle": 3.633, "speed": 0.12, "r": 2.2, "haz": false, "dist": 14255717, "mag": 28.9, "size": "small"}, {"name": "2023 ME6", "orbit": 4, "angle": 3.922, "speed": 0.106, "r": 2.2, "haz": false, "dist": 14500997, "mag": 22.4, "size": "small"}, {"name": "2016 TQ54", "orbit": 4, "angle": 4.293, "speed": 0.105, "r": 2.2, "haz": false, "dist": 12809774, "mag": 27.2, "size": "small"}, {"name": "2020 PP4", "orbit": 4, "angle": 4.551, "speed": 0.106, "r": 2.2, "haz": false, "dist": 11055311, "mag": 25.0, "size": "small"}, {"name": "2020 DQ4", "orbit": 4, "angle": 4.915, "speed": 0.124, "r": 2.2, "haz": false, "dist": 12860911, "mag": 25.9, "size": "small"}, {"name": "2014 FA7", "orbit": 4, "angle": 5.242, "speed": 0.126, "r": 2.2, "haz": false, "dist": 10868699, "mag": 26.7, "size": "small"}, {"name": "2024 JO", "orbit": 4, "angle": 5.468, "speed": 0.122, "r": 2.2, "haz": false, "dist": 10554170, "mag": 25.5, "size": "small"}, {"name": "2019 UM9", "orbit": 4, "angle": 5.883, "speed": 0.118, "r": 2.2, "haz": false, "dist": 10789395, "mag": 27.3, "size": "small"}, {"name": "2025 PN7", "orbit": 4, "angle": 6.153, "speed": 0.121, "r": 2.2, "haz": false, "dist": 12534882, "mag": 26.4, "size": "small"}, {"name": "2017 KU4", "orbit": 4, "angle": 0.121, "speed": 0.121, "r": 2.2, "haz": false, "dist": 10564343, "mag": 23.8, "size": "small"}, {"name": "2022 AB6", "orbit": 4, "angle": 0.441, "speed": 0.112, "r": 2.2, "haz": false, "dist": 10833752, "mag": 22.9, "size": "small"}, {"name": "2020 HB5", "orbit": 4, "angle": 0.806, "speed": 0.12, "r": 2.2, "haz": false, "dist": 11914603, "mag": 24.0, "size": "small"}, {"name": "99942 Apophis", "orbit": 0, "angle": 1.1, "speed": 0.552, "r": 5.0, "haz": true, "dist": 38011, "mag": 19.1, "size": "medium", "named": true, "namedId": "apophis", "namedColor": "#e83820", "namedRgb": "232,56,32"}, {"name": "4953 (1990 MU)", "orbit": 2, "angle": 3.8, "speed": 0.243, "r": 5.0, "haz": true, "dist": 4612131, "mag": 14.9, "size": "large", "named": true, "namedId": "1990mu", "namedColor": "#f0b429", "namedRgb": "240,180,41"}, {"name": "3122 Florence", "orbit": 3, "angle": 5.2, "speed": 0.162, "r": 5.0, "haz": true, "dist": 7066521, "mag": 14.1, "size": "large", "named": true, "namedId": "florence", "namedColor": "#4db8e8", "namedRgb": "77,184,232"}, {"name": "3200 Phaethon", "orbit": 4, "angle": 2.4, "speed": 0.101, "r": 5.0, "haz": true, "dist": 10312034, "mag": 14.4, "size": "large", "named": true, "namedId": "phaethon", "namedColor": "#4ac8a0", "namedRgb": "74,200,160"}, {"name": "887 Alinda", "orbit": 4, "angle": 4.9, "speed": 0.102, "r": 5.0, "haz": true, "dist": 12296605, "mag": 13.8, "size": "large", "named": true, "namedId": "alinda", "namedColor": "#9b7fe8", "namedRgb": "155,127,232"}];

  // Convert to animation-friendly format — named top-5 get extra fields
  const ASTEROIDS = ASTEROID_DATA.map(a => ({
    orbit: a.orbit, angle: a.angle, speed: a.speed, r: a.r,
    haz: a.haz, name: a.name, dist: a.dist, size: a.size,
    named: a.named||false,
    namedId: a.namedId||null,
    namedColor: a.namedColor||null,
    namedRgb: a.namedRgb||null,
  }));

  // Current angles (animated)
  let angles = ASTEROIDS.map(a => a.angle);
  let lastT  = null;
  let phaTween=0;

  function resize(){
    const viz = orb.parentElement;
    orb.width  = viz.clientWidth;
    orb.height = viz.clientHeight;
  }

  let s4Running=false;
  function drawFrame(ts){
    if(!window.__viz.active('s4')){ s4Running=false; lastT=0; return; }
    s4Running=true;
    if(!lastT) lastT = ts;
    const dt = Math.min((ts - lastT) / 1000, 0.05); // seconds, capped
    lastT = ts;

    const W = orb.width, H = orb.height;
    const cx = W / 2, cy = H / 2;
    const scale = Math.min(W, H) * 0.48;

    ctx.clearRect(0, 0, W, H);

    // ── Background starfield ──
    if(!orb._stars){
      // Generate once, reuse every frame
      orb._stars = [];
      for(let i=0;i<320;i++) orb._stars.push({
        x: Math.random(), y: Math.random(),
        r: Math.random()*0.55+0.10,
        a: Math.random()*0.18+0.03
      });
    }
    orb._stars.forEach(s=>{
      ctx.beginPath();
      ctx.arc(s.x*W, s.y*H, s.r, 0, Math.PI*2);
      ctx.fillStyle=`rgba(205,218,245,${s.a})`;
      ctx.fill();
    });

    // ── Radial glow behind Earth ──
    const glow = ctx.createRadialGradient(cx,cy,0,cx,cy,scale*0.24);
    glow.addColorStop(0,   'rgba(60,130,240,.18)');
    glow.addColorStop(0.5, 'rgba(30,80,180,.08)');
    glow.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,W,H);

    // ── 5 Orbit rings ──
    const orbitR = ORBIT_R_FRAC.map(f => f * scale);
    const orbitOpacity = [0.38, 0.30, 0.24, 0.19, 0.15];
    const orbitWidth   = [0.9,  0.8,  0.8,  0.7,  0.7 ];
    const dashPat      = [[4,7],[5,8],[5,9],[6,10],[7,12]];

    orbitR.forEach((r, i) => {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2);
      ctx.strokeStyle = `rgba(120,155,220,${orbitOpacity[i]})`;
      ctx.lineWidth   = orbitWidth[i];
      ctx.setLineDash(dashPat[i]);
      ctx.stroke();
      ctx.restore();

      // Curved label — text follows the arc at upper-left of each orbit
      // midAngle varies slightly per orbit to avoid stacking
      const midAngles = [3.98, 3.92, 3.86, 3.80, 3.75]; // ~227-228° in radians
      drawArcText(
        ctx, ORBIT_LABELS[i], cx, cy, r,
        midAngles[i],
        15,
        `rgba(175,198,248,${Math.max(0,(1 - phaTween * 2) * (0.58 + orbitOpacity[i] * 1.1)).toFixed(2)})`
      );
    });

    // ── Update & draw asteroids ──
    // Store positions for hover detection
    const astPositions = [];

    ASTEROIDS.forEach((ast, idx) => {
      const {orbit:orbitIdx, speed, r:dotR, haz, name, dist, size} = ast;
      angles[idx] += speed * dt;
      const r   = orbitR[orbitIdx];
      const ax  = cx + Math.cos(angles[idx]) * r;
      const ay  = cy + Math.sin(angles[idx]) * r;
      const col = haz ? [232, 104, 48] : [200, 216, 240];
      const gA  = haz ? 0.58 : 0.38;

      // Scroll-driven PHA highlight
      const t     = phaTween;
      const pulse = t > 0.05 ? 0.5 + 0.5 * Math.sin(ts * 0.0025) : 0;
      const isNamed = ast.named;
      const namedRgb = ast.namedRgb || '232,104,48';

      // Named top-5: use their specific color when highlighted; orange at rest
      // Regular PHAs: standard orange glow
      // Non-PHAs: fade out
      const nonPhaAlpha = haz ? 1 : Math.max(0.20, 1 - t * 0.78);
      const scaleMult   = (haz && t > 0.02) ? (1 + t * (isNamed ? 0.28 : 0.18) * pulse) : 1;
      const drawR       = dotR * scaleMult;

      // Glow — guard against NaN / non-finite values
      if(haz && t > 0.02 && isFinite(ax) && isFinite(ay) && isFinite(drawR)){
        const glowA = t * (isNamed ? 0.72 : 0.52) * (0.6 + 0.4 * pulse);
        const gR    = Math.max(1, drawR * (isNamed ? 5 : 4));
        const gCol  = isNamed ? namedRgb : '232,104,48';
        const dg    = ctx.createRadialGradient(ax,ay,0,ax,ay,gR);
        dg.addColorStop(0,   `rgba(${gCol},${glowA.toFixed(2)})`);
        dg.addColorStop(0.5, `rgba(${gCol},${(glowA*0.35).toFixed(2)})`);
        dg.addColorStop(1,   `rgba(${gCol},0)`);
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(ax, ay, gR, 0, Math.PI*2); ctx.fill();
      }

      // Core dot fill:
      // - named + highlighted → their unique color
      // - named rest → bright orange (slightly larger than regular PHA)
      // - regular haz → standard orange
      // - non-haz → white-ish
      // Skip entirely if position is invalid
      if(!isFinite(ax) || !isFinite(ay) || !isFinite(drawR)) { ctx.globalAlpha=1; return; }
      ctx.globalAlpha = nonPhaAlpha;
      let fillCol;
      if(isNamed && t > 0.05){
        fillCol = `rgba(${namedRgb},${(0.92 + t*0.06).toFixed(2)})`;
      } else if(haz){
        fillCol = `rgba(238,110,52,.96)`;
      } else {
        fillCol = `rgba(208,220,248,.88)`;
      }
      ctx.beginPath(); ctx.arc(ax, ay, drawR, 0, Math.PI*2);
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Border
      const borderCol = isNamed && t > 0.05
        ? `rgba(${namedRgb},${(0.65 + t*0.30).toFixed(2)})`
        : haz
          ? `rgba(255,${Math.round(140+t*60)},80,${(0.55+t*0.30).toFixed(2)})`
          : `rgba(255,255,255,${(0.45*nonPhaAlpha).toFixed(2)})`;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth   = isNamed ? (0.9 + t*1.2) : haz ? (0.6+t*0.7) : 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Named asteroid label (appears when highlighted)
      if(isNamed && t > 0.25){
        const labelA = Math.min(1,(t-0.25)/0.30);
        ctx.save();
        ctx.globalAlpha = labelA * 0.88;
        ctx.font = `bold 9px "Space Grotesk",sans-serif`;
        ctx.fillStyle   = ast.namedColor || '#e86830';
        ctx.textAlign   = 'center';
        ctx.shadowColor = ast.namedColor || '#e86830';
        ctx.shadowBlur  = 5;
        ctx.fillText(ast.name.split(' ')[0], ax, ay - drawR - 5);
        ctx.restore();
      }

      // Store for hover
      astPositions.push({ax, ay, dotR, name:ast.name, haz, dist:ast.dist, size:ast.size, named:ast.named, namedId:ast.namedId});
    });

    // Store on canvas element for mouse handler
    orb._astPos = astPositions;

    // ── Earth ──
    // Atmosphere
    const atm = ctx.createRadialGradient(cx,cy,0,cx,cy,scale*0.068);
    atm.addColorStop(0,   'rgba(80,160,255,.14)');
    atm.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle = atm;
    ctx.fillRect(cx-scale*.08,cy-scale*.08,scale*.16,scale*.16);

    const ER = scale * 0.052; // Earth radius (proportionally smaller vs expanded orbits)
    // Body
    const eg = ctx.createRadialGradient(cx-ER*.3,cy-ER*.3,0,cx,cy,ER);
    eg.addColorStop(0,   '#78c8f8');
    eg.addColorStop(0.28,'#3a90d0');
    eg.addColorStop(0.65,'#1a60a0');
    eg.addColorStop(1,   '#082a5c');
    ctx.beginPath(); ctx.arc(cx,cy,ER,0,Math.PI*2);
    ctx.fillStyle = eg; ctx.fill();
    // Continent blobs
    ctx.fillStyle = 'rgba(55,145,55,.48)';
    ctx.beginPath(); ctx.ellipse(cx-ER*.22,cy-ER*.24,ER*.34,ER*.26,-0.4,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx+ER*.24,cy+ER*.08,ER*.22,ER*.32, 0.3,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx-ER*.12,cy+ER*.30,ER*.26,ER*.16,-0.2,0,Math.PI*2); ctx.fill();
    // Specular
    const spec = ctx.createRadialGradient(cx-ER*.3,cy-ER*.32,0,cx-ER*.1,cy-ER*.1,ER*.7);
    spec.addColorStop(0,   'rgba(255,255,255,.30)');
    spec.addColorStop(1,   'rgba(255,255,255,0)');
    ctx.beginPath(); ctx.arc(cx,cy,ER,0,Math.PI*2);
    ctx.fillStyle = spec; ctx.fill();
    // Atmosphere ring
    ctx.beginPath(); ctx.arc(cx,cy,ER,0,Math.PI*2);
    ctx.strokeStyle = 'rgba(100,185,255,.22)';
    ctx.lineWidth   = 2.5; ctx.setLineDash([]); ctx.stroke();

    requestAnimationFrame(drawFrame);
  }

  /* ── Curved text helper ──
     Draws `text` centered at `midAngle` on a circle of radius `r`.
     Each character is positioned along the arc and rotated tangentially.
     Clockwise orientation so text reads naturally along the upper arc.
  */
  function drawArcText(ctx, text, cx, cy, r, midAngle, fontSize, fillStyle){
    ctx.save();
    ctx.font = `600 ${fontSize}px "Space Mono", monospace`;
    ctx.fillStyle = fillStyle;
    ctx.textBaseline = 'bottom'; // sit just outside the ring
    ctx.shadowColor = 'rgba(3,8,18,.85)';
    ctx.shadowBlur = 4;

    // Measure total width of string
    let totalWidth = 0;
    const widths = [];
    for(const ch of text){
      const w = ctx.measureText(ch).width;
      widths.push(w);
      totalWidth += w;
    }

    // Convert total width to radians
    const totalAngle = totalWidth / r;
    let angle = midAngle - totalAngle / 2;

    for(let i=0; i<text.length; i++){
      const charAngle = angle + widths[i] / (2 * r); // center of this char
      const x = cx + Math.cos(charAngle) * (r - fontSize * 0.15);
      const y = cy + Math.sin(charAngle) * (r - fontSize * 0.15);
      ctx.save();
      ctx.translate(x, y);
      // Rotate to be tangent to circle (+ PI/2 so text faces outward)
      ctx.rotate(charAngle + Math.PI / 2);
      ctx.fillText(text[i], -widths[i]/2, 0);
      ctx.restore();
      angle += widths[i] / r;
    }
    ctx.restore();
  }

  resize();
  window.addEventListener('resize', ()=>{ resize(); });
  window.__viz.observe(document.getElementById('s4'),'s4','150px');
  function startS4(){ if(!s4Running && window.__viz.active('s4')) requestAnimationFrame(drawFrame); }
  window.addEventListener('__vizresume', startS4);
  startS4();

  // ── Scroll-driven PHA interaction ──
  const s4El       = document.getElementById('s4');
  const phaPanel   = document.getElementById('s4PhaPanel');
  const mainPanel  = document.querySelector('.s4-panel > :not(#s4PhaPanel)');

  // Get all direct children of panel except PHA panel
  const panelChildren = Array.from(document.querySelector('.s4-panel').children)
    .filter(el => el.id !== 's4PhaPanel');

  function onScroll(){
    const rect   = s4El.getBoundingClientRect();
    const travel = s4El.offsetHeight - window.innerHeight;
    // progress: 0 when section top hits viewport top, 1 when fully scrolled
    const raw    = Math.max(0, Math.min(1, -rect.top / travel));

    // phaTween eases in from scroll progress 0.15 → 0.85
    const t = Math.max(0, Math.min(1, (raw - 0.15) / 0.70));
    // Smooth ease-in-out
    phaTween = t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2,2)/2;

    // Original panel fades out, PHA panel fades in
    const panelT = Math.max(0, Math.min(1, (raw - 0.25) / 0.40));
    panelChildren.forEach(el => {
      el.style.opacity = String((1 - panelT * 1.2).toFixed(2));
      el.style.transform = panelT > 0.01 ? `translateY(${panelT*-8}px)` : '';
    });
    if(phaPanel){
      phaPanel.style.opacity       = String(Math.max(0, panelT * 1.4 - 0.3).toFixed(2));
      phaPanel.style.pointerEvents = panelT > 0.5 ? 'auto' : 'none';
    }

    // Stat block: fades in slightly after PHA panel (raw 0.35→0.65)
    const statT  = Math.max(0, Math.min(1, (raw - 0.35) / 0.30));
    const statEl = document.getElementById('s4StatBlock');
    if(statEl){
      statEl.style.opacity   = statT.toFixed(2);
      statEl.style.transform = `translateY(${((1-statT)*14).toFixed(1)}px)`;
    }
  }

  let _s4st=false;
  window.addEventListener('scroll', ()=>{ if(!_s4st){_s4st=true;requestAnimationFrame(()=>{_s4st=false;onScroll();});} }, { passive: true });
  onScroll(); // init

  // ── Tooltip / popup system ──
  const tip = document.createElement('div');
  tip.id = 's4tip';
  tip.style.cssText = [
    'position:fixed','pointer-events:none','z-index:100',
    'background:rgba(8,12,28,.92)','backdrop-filter:blur(8px)',
    'border:1px solid rgba(120,150,220,.28)','border-radius:8px',
    'padding:.55rem .85rem','opacity:0','transition:opacity .15s ease',
    'font-family:Space Grotesk,sans-serif','font-size:.70rem','color:#c8d4f0',
    'min-width:160px','max-width:220px','line-height:1.5',
    'box-shadow:0 4px 20px rgba(0,0,0,.55)',
  ].join(';');
  document.body.appendChild(tip);

  orb.addEventListener('mousemove', e => {
    const rect = orb.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const pos = orb._astPos || [];
    let hit = null;
    for(const p of pos){
      const dx = mx - p.ax, dy = my - p.ay;
      if(Math.sqrt(dx*dx+dy*dy) < Math.max(p.dotR + 7, 10)){
        hit = p; break;
      }
    }
    if(hit){
      orb.style.cursor = 'pointer';
      const sizeLabel = {large:'>1 km',medium:'100m–1km',small:'<100m'}[hit.size]||hit.size;
      const distFmt = hit.dist.toLocaleString('es-AR');
      // Named asteroid color or default haz accent
      const _namedCols = {
        apophis:  {hex:'#e83820',rgb:'232,56,32'},
        florence: {hex:'#4db8e8',rgb:'77,184,232'},
        alinda:   {hex:'#9b7fe8',rgb:'155,127,232'},
        phaethon: {hex:'#4ac8a0',rgb:'74,200,160'},
        '1990mu': {hex:'#f0b429',rgb:'240,180,41'},
      };
      const _nc        = hit.namedId ? _namedCols[hit.namedId] : null;
      const _accent    = _nc ? _nc.hex : (hit.haz ? '#e86830' : '#8890b0');
      const _accentRgb = _nc ? _nc.rgb : (hit.haz ? '232,104,48' : '136,144,176');

      tip.style.borderColor = `rgba(${_accentRgb},.55)`;
      tip.style.boxShadow   = `0 4px 20px rgba(0,0,0,.55),0 0 14px rgba(${_accentRgb},.16)`;

      tip.innerHTML = [
        `<strong style="color:${_accent};font-size:.76rem">${hit.name}</strong>`,
        `<span style="color:${_accent};opacity:.70;font-size:.62rem;margin-left:.45rem">${hit.haz ? '⚠ Peligroso' : '● No peligroso'}</span>`,
        `<div style="margin-top:.35rem;color:#92a3bd;font-size:.62rem;font-family:Space Mono,monospace">`,
        `Distancia: <span style="color:${_accent};opacity:.80">${distFmt} km</span>`,
        `<br>Tamaño: <span style="color:${_accent};opacity:.80">${sizeLabel}</span>`,
        `</div>`,
      ].join('');
      // Position tooltip near cursor, avoid screen edges
      let tx = e.clientX + 14, ty = e.clientY - 10;
      if(tx + 230 > window.innerWidth)  tx = e.clientX - 234;
      if(ty + 90  > window.innerHeight) ty = e.clientY - 100;
      tip.style.left = tx + 'px';
      tip.style.top  = ty + 'px';
      tip.style.opacity = '1';
    } else {
      orb.style.cursor = '';
      tip.style.opacity = '0';
    }
  });
  orb.addEventListener('mouseleave', () => {
    tip.style.opacity = '0';
    tip.style.borderColor = 'rgba(120,150,220,.28)';
    tip.style.boxShadow   = '0 4px 20px rgba(0,0,0,.55)';
    orb.style.cursor = '';
  });
})();

/* ═══════════════════════════════════════════════════════
   Sección 5/6 — Top 5 + comparación de tamaños/monumentos (s56bg, s6)
   ═══════════════════════════════════════════════════════ */
(function(){
  // ══ SHARED STARFIELD ══
  function drawStars(c){
    if(!c) return;
    c.width=window.innerWidth; c.height=window.innerHeight;
    const xc=c.getContext('2d'),W=c.width,H=c.height;
    xc.clearRect(0,0,W,H);
    for(let i=0;i<280;i++){
      xc.beginPath();xc.arc(Math.random()*W,Math.random()*H,Math.random()*.45+.08,0,Math.PI*2);
      xc.fillStyle=`rgba(200,215,245,${Math.random()*.12+.03})`;xc.fill();
    }
  }
  const _bg1=document.getElementById('s56bg'), _bg2=document.getElementById('s6bg2');
  function drawBgs(){ drawStars(_bg1); drawStars(_bg2); }
  drawBgs(); window.addEventListener('resize',drawBgs);

  // ══ SCROLL DRIVER ══
  let startS6Anim=null, s6AnimDone=false;
  let setS5ActiveByProgress=null; // assigned by the scatter IIFE
  const _s56=document.getElementById('s56'),
        _l5=document.getElementById('s56Layer5'),
        _l6=document.getElementById('s56Layer6'),
        _s6q=document.getElementById('s6Question');

  function onS56Scroll(){
    if(!_s56) return;
    const r=_s56.getBoundingClientRect(), tv=_s56.offsetHeight-window.innerHeight;
    if(tv<=0) return;
    const p=Math.max(0,Math.min(1,-r.top/tv));
    const l5=Math.max(0,Math.min(1,1-(p-.48)/.14)); // fade out later, more time on S5
    const l6=Math.max(0,Math.min(1,(p-.52)/.14)); // fade in after S5 is mostly gone
    const qt=Math.max(0,Math.min(1,(p-.78)/.14)); // question also adjusted
    const qe=qt<.5?2*qt*qt:1-Math.pow(-2*qt+2,2)/2;
    if(_l5){_l5.style.opacity=l5.toFixed(2);_l5.style.pointerEvents=l5>.05?'all':'none';}
    if(_l6){_l6.style.opacity=l6.toFixed(2);_l6.style.pointerEvents=l6>.05?'all':'none';}
    if(_s6q){_s6q.style.opacity=qe.toFixed(2);_s6q.style.transform=`translateY(${((1-qe)*18).toFixed(1)}px)`;}
    if(l6>.05&&!s6AnimDone&&startS6Anim){s6AnimDone=true;startS6Anim();}
    // Drive the active Top-5 card from page scroll while S5 is on screen
    if(setS5ActiveByProgress && l5>.05){
      const sp=Math.max(0,Math.min(1, p/0.46)); // S5 occupies p:0→~0.46
      setS5ActiveByProgress(sp);
    }
  }
  let _s56st=false;
  window.addEventListener('scroll',()=>{ if(!_s56st){_s56st=true;requestAnimationFrame(()=>{_s56st=false;onS56Scroll();});} },{passive:true});
  onS56Scroll();

  // ══ S5: SCATTER PLOT — isolated IIFE ══
  (function(){

  // ── Asteroid data for scatter plot ──
  const PLOT_ASTEROIDS = [
    {id:'apophis',  name:'Apophis',   plotX:4.58, plotY:340,  color:'#e83820', glow:'255,60,30',  r:9},
    {id:'florence', name:'Florence',  plotX:6.85, plotY:2030, color:'#4db8e8', glow:'77,184,232', r:22},
    {id:'alinda',   name:'Alinda',    plotX:7.09, plotY:2288, color:'#9b7fe8', glow:'155,127,232',r:24},
    {id:'phaethon', name:'Phaethon',  plotX:7.01, plotY:1768, color:'#4ac8a0', glow:'74,200,160', r:20},
    {id:'1990mu',   name:'1990 MU',   plotX:6.66, plotY:1405, color:'#f0b429', glow:'240,180,41', r:17},
  ];

  const canvas = document.getElementById('s5plot');
  const ctx    = canvas.getContext('2d');
  let activeId = null;
  let positions = {};
  let animT = 0;

  const X_MIN = 4.2, X_MAX = 7.4;
  const Y_MIN = 0,   Y_MAX = 2600;

  function resize(){
    const wrap = canvas.parentElement;
    canvas.width  = wrap.clientWidth;
    canvas.height = wrap.clientHeight;
    draw();
  }

  function toCanvas(logX, diamY){
    const PAD = { l:72, r:28, t:22, b:52 };
    const W = canvas.width, H = canvas.height;
    const cx = PAD.l + (logX - X_MIN)/(X_MAX - X_MIN) * (W - PAD.l - PAD.r);
    const cy = H - PAD.b - (diamY - Y_MIN)/(Y_MAX - Y_MIN) * (H - PAD.t - PAD.b);
    return {cx, cy};
  }

  function drawGrid(){
    const PAD = { l:72, r:28, t:22, b:52 };
    const W = canvas.width, H = canvas.height;
    ctx.save();
    ctx.font = '11px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(150,175,238,.85)';
    ctx.textAlign = 'center';
    const xTicks = [{v:5,label:'100k km'},{v:6,label:'1M km'},{v:7,label:'10M km'}];
    xTicks.forEach(({v,label}) => {
      const x = PAD.l + (v-X_MIN)/(X_MAX-X_MIN)*(W-PAD.l-PAD.r);
      ctx.strokeStyle='rgba(100,130,210,.32)'; ctx.lineWidth=1; ctx.setLineDash([4,6]);
      ctx.beginPath(); ctx.moveTo(x,PAD.t); ctx.lineTo(x,H-PAD.b); ctx.stroke();
      ctx.fillText(label, x, H-PAD.b+18);
    });
    const yTicks = [{v:500,l:'500m'},{v:1000,l:'1km'},{v:2000,l:'2km'}];
    ctx.textAlign='right';
    yTicks.forEach(({v,l}) => {
      const y = H-PAD.b-(v-Y_MIN)/(Y_MAX-Y_MIN)*(H-PAD.t-PAD.b);
      ctx.strokeStyle='rgba(100,130,210,.26)'; ctx.fillStyle='rgba(150,175,238,.85)';
      ctx.setLineDash([3,6]);
      ctx.beginPath(); ctx.moveTo(PAD.l,y); ctx.lineTo(W-PAD.r,y); ctx.stroke();
      ctx.fillText(l, PAD.l-8, y+4);
    });
    ctx.setLineDash([]);
    ctx.strokeStyle='rgba(120,150,220,.55)'; ctx.lineWidth=1.2;
    ctx.beginPath();
    ctx.moveTo(PAD.l,PAD.t); ctx.lineTo(PAD.l,H-PAD.b);
    ctx.moveTo(PAD.l,H-PAD.b); ctx.lineTo(W-PAD.r,H-PAD.b);
    ctx.stroke();
    ctx.save();
    ctx.fillStyle='rgba(155,180,240,.92)'; ctx.font='11.5px "Space Mono",monospace'; ctx.textAlign='center';
    ctx.fillText('Distancia mínima a la Tierra (escala logarítmica)', W/2, H-PAD.b+38);
    ctx.translate(18,H/2); ctx.rotate(-Math.PI/2);
    ctx.fillText('Diámetro estimado', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  let s6Running=false;
  function draw(ts){
    if(!window.__viz.active('s56')){ s6Running=false; return; }
    s6Running=true;
    if(ts) animT=ts;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(!canvas._stars){
      canvas._stars=[];
      for(let i=0;i<180;i++) canvas._stars.push({x:Math.random(),y:Math.random(),r:Math.random()*.45+.1,a:Math.random()*.12+.03});
    }
    canvas._stars.forEach(s=>{
      ctx.beginPath(); ctx.arc(s.x*canvas.width,s.y*canvas.height,s.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(200,215,245,${s.a})`; ctx.fill();
    });
    drawGrid();
    positions = {};
    PLOT_ASTEROIDS.forEach(ast => {
      const {cx,cy} = toCanvas(ast.plotX, ast.plotY);
      positions[ast.id] = {cx, cy, r: ast.r};
      const isActive = activeId === ast.id;
      const isOther  = activeId !== null && !isActive;
      const pulse    = 0.5 + 0.5*Math.sin(animT*0.002);
      ctx.globalAlpha = isOther ? 0.28 : 1;
      if(isActive){
        const glowR = ast.r*(3.5+pulse*1.2);
        const grd = ctx.createRadialGradient(cx,cy,0,cx,cy,glowR);
        grd.addColorStop(0, `rgba(${ast.glow},${(0.45+pulse*.25).toFixed(2)})`);
        grd.addColorStop(0.5,`rgba(${ast.glow},.18)`);
        grd.addColorStop(1,  `rgba(${ast.glow},0)`);
        ctx.fillStyle=grd; ctx.beginPath(); ctx.arc(cx,cy,glowR,0,Math.PI*2); ctx.fill();
      }
      const drawR = isActive ? ast.r*(1.18+pulse*0.08) : ast.r;
      const base  = ctx.createRadialGradient(cx-drawR*.3,cy-drawR*.3,0,cx,cy,drawR);
      base.addColorStop(0,  `rgba(255,255,255,.55)`);
      base.addColorStop(0.35,`rgba(${ast.glow},.95)`);
      base.addColorStop(1,  `rgba(${ast.glow},.70)`);
      ctx.fillStyle=base; ctx.beginPath(); ctx.arc(cx,cy,drawR,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = isActive ? `rgba(${ast.glow},.90)` : `rgba(${ast.glow},.40)`;
      ctx.lineWidth = isActive ? 1.5 : .8; ctx.stroke();
      ctx.globalAlpha = isOther ? 0.28 : 1;
      ctx.save();
      ctx.font=`${isActive?'bold ':''}10px "Space Grotesk",sans-serif`;
      ctx.fillStyle = isActive ? ast.color : 'rgba(180,190,210,.58)';
      ctx.textAlign = ast.id==='apophis' ? 'left' : 'center';
      const lx = ast.id==='apophis' ? cx+drawR+5 : cx;
      const ly = ast.id==='apophis' ? cy-4 : cy-drawR-7;
      ctx.fillText(ast.name, lx, ly);
      ctx.restore();
      ctx.globalAlpha = 1;
    });
    requestAnimationFrame(draw);
  }

  resize(); window.addEventListener('resize', resize);
  window.__viz.observe(document.getElementById('s56Sticky'),'s56','150px');
  function startS6(){ if(!s6Running && window.__viz.active('s56')) requestAnimationFrame(draw); }
  window.addEventListener('__vizresume', startS6);
  startS6();
  const COLOR_MAP = {
    apophis: {hex:'#e83820',rgb:'232,56,32'},
    florence:{hex:'#4db8e8',rgb:'77,184,232'},
    alinda:  {hex:'#9b7fe8',rgb:'155,127,232'},
    phaethon:{hex:'#4ac8a0',rgb:'74,200,160'},
    '1990mu':{hex:'#f0b429',rgb:'240,180,41'},
  };

  function setActive(id){
    activeId = id;
    document.querySelectorAll('.s5-card').forEach(card => {
      card.classList.toggle('active', card.dataset.id===id);
    });
  }

  const CARD_ORDER = ['apophis','florence','alinda','phaethon','1990mu'];
  let scrollActiveId = 'apophis';
  function restoreScrollActive(){ setActive(scrollActiveId); }

  let hoverPlotId=null;
  canvas.addEventListener('mousemove', e => {
    const rect=canvas.getBoundingClientRect(), mx=e.clientX-rect.left, my=e.clientY-rect.top;
    let hit=null;
    for(const [id,pos] of Object.entries(positions)){
      const dx=mx-pos.cx, dy=my-pos.cy;
      if(Math.sqrt(dx*dx+dy*dy)<pos.r+10){hit=id;break;}
    }
    if(hit!==hoverPlotId){ hoverPlotId=hit; setActive(hit||scrollActiveId); canvas.style.cursor=hit?'pointer':''; }
  });
  canvas.addEventListener('mouseleave',()=>{ hoverPlotId=null; restoreScrollActive(); canvas.style.cursor=''; });
  canvas.addEventListener('click', e => {
    const rect=canvas.getBoundingClientRect(), mx=e.clientX-rect.left, my=e.clientY-rect.top;
    for(const [id,pos] of Object.entries(positions)){
      const dx=mx-pos.cx, dy=my-pos.cy;
      if(Math.sqrt(dx*dx+dy*dy)<pos.r+12){ setActive(id); break; }
    }
  });

  document.querySelectorAll('.s5-card').forEach(card => {
    card.addEventListener('mouseenter',()=>setActive(card.dataset.id));
    card.addEventListener('mouseleave',()=>restoreScrollActive());
  });

  // Drive active card from page scroll: split S5's progress across the 5 cards.
  setS5ActiveByProgress = function(sp){
    if(hoverPlotId) return; // don't override an active plot hover
    const idx = Math.min(CARD_ORDER.length-1, Math.floor(sp * CARD_ORDER.length));
    const id = CARD_ORDER[idx];
    if(id !== scrollActiveId){ scrollActiveId = id; setActive(id); }
  };
  // Activate the first card on load
  setActive('apophis');

  })();

  // ══ S6: BAR CHART — isolated IIFE, exposes startS6Anim via closure ══
  (function(){

  // S6 background
  const bg = document.getElementById('s6bg2');
  function drawBg(){
    if(!bg) return;
    bg.width=window.innerWidth; bg.height=window.innerHeight;
    const ctx=bg.getContext('2d'),W=bg.width,H=bg.height;
    ctx.clearRect(0,0,W,H);
    for(let i=0;i<280;i++){
      ctx.beginPath(); ctx.arc(Math.random()*W,Math.random()*H,Math.random()*.45+.08,0,Math.PI*2);
      ctx.fillStyle=`rgba(200,215,245,${Math.random()*.12+.03})`; ctx.fill();
    }
  }

  // Monumentos en primer plano: siluetas estiradas a escala real (reemplazan la barra)
  const FRONT = [
    {name:'Coliseo',        h:48,   icon:'coliseo',  hLabel:'48 m'},
    {name:'Obelisco\nBA',  h:67.5, icon:'obelisco', hLabel:'67 m'},
    {name:'Torre\nEiffel', h:300,  icon:'eiffel',   hLabel:'300 m'},
    {name:'Burj\nKhalifa', h:828,  icon:'burj',     hLabel:'828 m'},
  ];
  // El más alto va al fondo, a su altura real, como telón semitransparente
  const MOUNTAIN = {name:'Cerro Catedral', h:2388, hLabel:'2.388 m'};

  // Siluetas fieles trazadas de las imágenes de referencia.
  // Caja normalizada 100×100, base abajo (y=100), pico arriba (y=0).
  const PATHS = {
    coliseo:'M4,100 L4,52 Q6,34 30,30 Q55,25 78,33 Q94,40 94,60 L94,100 Z',
    obelisco:'M42,100 L43,16 L46,8 L49,2 L50,0 L51,2 L54,8 L57,16 L58,100 Z',
    eiffel:'M6,100 Q16,76 32,66 Q40,48 42,40 Q45,22 47,12 L48.5,5 L50,0 L51.5,5 L53,12 Q55,22 58,40 Q60,48 68,66 Q84,76 94,100 L74,100 Q61,80 50,71 Q39,80 26,100 Z',
    burj:'M28,100 L28,80 L34,80 L34,66 L38,66 L38,53 L41,53 L41,41 L44,41 L44,30 L46,30 L46,21 L47,21 L47,13 L48,7 L49.3,1 L50,0 L50.7,1 L52,7 L53,13 L53,21 L54,21 L54,30 L56,30 L56,41 L59,41 L59,53 L62,53 L62,66 L66,66 L66,80 L72,80 L72,100 Z',
    mountain:'M2,100 L12,74 L20,82 L28,60 L36,68 L46,34 L54,10 L58,2 L60,8 L66,32 L74,52 L82,44 L90,66 L98,100 Z',
    snow:'M44,40 L54,10 L58,2 L60,8 L66,32 L62,30 L58,16 L54,22 L50,32 L46,40 Z',
  };

  // Detalle interior (trazo fino, más claro): tiers, arcos, plataformas, segmentos.
  const DETAILS = {
    coliseo:['M8,50 Q32,34 56,30 Q80,30 90,46','M6,80 L92,80','M10,100 L10,80 Q14,74 18,80 L18,100 M22,100 L22,80 Q26,74 30,80 L30,100 M34,100 L34,80 Q38,74 42,80 L42,100 M46,100 L46,80 Q50,74 54,80 L54,100 M58,100 L58,80 Q62,74 66,80 L66,100 M70,100 L70,80 Q74,74 78,80 L78,100 M82,100 L82,80 Q86,74 90,80 L90,100'],
    obelisco:['M43.5,30 L56.5,30','M44,44 L56,44','M44.5,58 L55.5,58','M45,72 L55,72','M45.5,86 L54.5,86','M48.5,11 L51.5,11 L51.5,14 L48.5,14 Z'],
    eiffel:['M30,66 L70,66','M31,69 L69,69','M41,40 L59,40','M42,43 L58,43','M50,71 L50,12','M47,12 L53,12'],
    burj:['M34,80 L66,80','M38,66 L62,66','M41,53 L59,53','M44,41 L56,41','M46,30 L54,30','M50,13 L50,1'],
  };

  const MARKERS = [
    {name:'Apophis',  h:340,  color:'#e83820', rgb:'232,56,32'},
    {name:'1990 MU',  h:1405, color:'#f0b429', rgb:'240,180,41'},
    {name:'Phaethon', h:1768, color:'#4ac8a0', rgb:'74,200,160'},
    {name:'Florence', h:2030, color:'#4db8e8', rgb:'77,184,232'},
    {name:'Alinda',   h:2288, color:'#9b7fe8', rgb:'155,127,232'},
  ];

  /* ── Conversor de escala (panel derecho s6) ──
     Reemplaza la leyenda de colores: traduce el diámetro de cada asteroide a
     una referencia cotidiana elegible. Cifras reales; alturas de referencia
     verificadas (Obelisco 67,5 m · colectivo 12 m · cancha 105 m · persona 1,75 m). */
  (function s6Conversor(){
    const unitsEl = document.getElementById('s6ConvoUnits');
    const listEl  = document.getElementById('s6ConvoList');
    if(!unitsEl || !listEl) return;
    const UNITS = [
      {id:'obe',    label:'Obeliscos',  h:67.5, word:'obeliscos'},
      {id:'bus',    label:'Colectivos', h:12,   word:'colectivos'},
      {id:'cancha', label:'Canchas',    h:105,  word:'canchas'},
      {id:'per',    label:'Personas',   h:1.75, word:'personas'},
    ];
    let cur = UNITS[0];
    const fmt = n => Math.round(n).toLocaleString('es-AR');
    function dispVal(n){
      if(n >= 100)  return fmt(Math.round(n/10)*10);          // redondea a la decena
      return fmt(Math.round(n));                               // entero, sin decimales ni coma
    }
    function render(){
      unitsEl.innerHTML = UNITS.map(u =>
        `<button type="button" class="s6-unit${u.id===cur.id?' on':''}" data-u="${u.id}">${u.label}</button>`
      ).join('');
      listEl.innerHTML = MARKERS.map(a => {
        const n = a.h / cur.h;
        return `<div class="s6-convo-row">
          <span class="s6-convo-name" style="color:${a.color}">${a.name}<small>${a.h.toLocaleString('es-AR')} m</small></span>
          <span class="s6-convo-val" style="color:${a.color}">${dispVal(n)}<small>${cur.word}</small></span>
        </div>`;
      }).join('');
      unitsEl.querySelectorAll('.s6-unit').forEach(b => {
        b.addEventListener('click', () => { cur = UNITS.find(u => u.id===b.dataset.u); render(); });
      });
    }
    render();
  })();

  const Y_MAX = 2600;
  // Escala LINEAL precisa (corrección del profe: "sean precisas"): la altura en
  // px es proporcional a la altura real en metros. Las siluetas se mantienen,
  // pero ahora a escala real (el Obelisco/Coliseo quedan chicos = honesto).
  function ySqrt(m){ return Math.max(m, 0); }
  const SQRT_MAX = Y_MAX;
  const s6c = document.getElementById('s6canvas');
  const s6ctx = s6c.getContext('2d');
  let s6animP=0, s6markerP=0, s6running=false;
  // Progreso de revelación por elemento, en orden: coliseo, obelisco, eiffel, burj, montaña
  const s6P=[0,0,0,0,0];

  function s6resize(){
    s6c.width=s6c.parentElement.clientWidth;
    s6c.height=s6c.parentElement.clientHeight;
  }

  function yPx(m,pad,H){
    // Mapeo LINEAL: la posición vertical es proporcional a la altura real.
    return H-pad.b-(ySqrt(m)/SQRT_MAX)*(H-pad.t-pad.b);
  }

  // Cache de Path2D por string de path (todas son estáticas)
  const PATH2D = {};
  function p2d(str){ return PATH2D[str] || (PATH2D[str]=new Path2D(str)); }

  // Dibuja una silueta (caja 100×100) anclada a la base, estirada a w×h px.
  // El estirado vertical no uniforme es intencional (escala real = altura del eje).
  function drawSilhouette(ctx,key,cx,w,topY,h,fill,stroke,snowKey){
    const sx=w/100, sy=h/100;
    const avg=(sx+sy)/2;   // compensación de grosor contra el scale
    ctx.save();
    ctx.translate(cx-w/2, topY);
    ctx.scale(sx, sy);
    ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.fillStyle=fill; ctx.fill(p2d(PATHS[key]));
    if(stroke){
      ctx.lineWidth=1.2/avg;   // ~1.2px visuales
      ctx.strokeStyle=stroke; ctx.stroke(p2d(PATHS[key]));
    }
    if(snowKey){ ctx.fillStyle='rgba(225,238,255,.16)'; ctx.fill(p2d(PATHS[snowKey])); }
    if(DETAILS[key]){
      ctx.lineWidth=0.85/avg;   // ~0.85px visuales, trazo fino
      ctx.strokeStyle='rgba(150,182,238,.50)';
      DETAILS[key].forEach(d=>ctx.stroke(p2d(d)));
    }
    ctx.restore();
  }

  function s6drawFrame(){
    const W=s6c.width, H=s6c.height;
    s6ctx.clearRect(0,0,W,H);
    const PAD={l:62,r:14,t:48,b:70};
    const chartH=H-PAD.t-PAD.b;
    const baseY=H-PAD.b;
    const plotW=W-PAD.l-PAD.r;
    const n=FRONT.length;
    const barW=Math.min(54,plotW/n*.46);
    const barGap=plotW/n;

    // ── grilla horizontal ──
    const yTicks=[500,1000,1500,2000,2500];
    s6ctx.save();
    s6ctx.font='9px "Space Mono",monospace'; s6ctx.textAlign='right';
    yTicks.forEach(v=>{
      const y=yPx(v,PAD,H);
      s6ctx.strokeStyle='rgba(100,130,210,.26)'; s6ctx.lineWidth=.8; s6ctx.setLineDash([3,7]);
      s6ctx.beginPath(); s6ctx.moveTo(PAD.l,y); s6ctx.lineTo(W-PAD.r,y); s6ctx.stroke();
      if(v>0){ s6ctx.fillStyle='rgba(120,150,210,.60)'; s6ctx.setLineDash([]);
        s6ctx.fillText(v>=1000?`${(v/1000).toFixed(1)}km`:`${v}m`,PAD.l-6,y+3); }
    });
    s6ctx.setLineDash([]);
    s6ctx.restore();

    // ── Cerro Catedral: telón de fondo a altura real, semitransparente ──
    {
      const mP=s6P[4];
      const mFull=(ySqrt(MOUNTAIN.h)/SQRT_MAX)*chartH;
      const mH=mFull*mP;
      const mTop=baseY-mH;
      const mW=plotW*0.86, mX=PAD.l+plotW/2;
      drawSilhouette(s6ctx,'mountain',mX,mW,mTop,Math.max(mH,1),'rgba(120,150,215,.13)','rgba(160,190,245,.30)','snow');
      if(mP>0.55){
        const aa=Math.min(1,(mP-.55)/.30);
        s6ctx.save(); s6ctx.font='12px "Space Grotesk",sans-serif'; s6ctx.textAlign='center';
        s6ctx.fillStyle=`rgba(180,205,250,${aa*.85})`;
        s6ctx.fillText(`${MOUNTAIN.name}  ${MOUNTAIN.hLabel}`,mX,mTop-7); s6ctx.restore();
      }
    }

    // ── ejes ──
    s6ctx.save();
    s6ctx.strokeStyle='rgba(120,150,220,.48)'; s6ctx.lineWidth=1.1;
    s6ctx.beginPath();
    s6ctx.moveTo(PAD.l,PAD.t); s6ctx.lineTo(PAD.l,baseY);
    s6ctx.moveTo(PAD.l,baseY); s6ctx.lineTo(W-PAD.r,baseY); s6ctx.stroke();
    s6ctx.restore();

    // ── monumentos en primer plano: siluetas a escala real ──
    FRONT.forEach((obj,i)=>{
      const p=s6P[i];
      const bx=PAD.l+barGap*i+barGap/2;
      const fullH=(ySqrt(obj.h)/SQRT_MAX)*chartH;
      const animH=fullH*p;
      const topY=baseY-animH;
      drawSilhouette(s6ctx,obj.icon,bx,barW,topY,Math.max(animH,1),'rgba(100,135,215,.55)','rgba(165,195,245,.92)',null);
      if(p>0.35){
        const aa=Math.min(1,(p-.35)/.28);
        s6ctx.save(); s6ctx.font='bold 8.5px "Space Mono",monospace';
        s6ctx.fillStyle=`rgba(170,195,248,${aa*.92})`; s6ctx.textAlign='center';
        s6ctx.fillText(obj.hLabel,bx,topY-7); s6ctx.restore();
      }
      if(p>0.25){
        const aa=Math.min(1,(p-.25)/.30);
        s6ctx.save(); s6ctx.font='9.5px "Space Grotesk",sans-serif';
        s6ctx.fillStyle=`rgba(155,180,225,${aa*.85})`; s6ctx.textAlign='center';
        obj.name.split('\n').forEach((ln,li)=>s6ctx.fillText(ln,bx,baseY+14+li*13));
        s6ctx.restore();
      }
    });

    if(s6markerP>0){
      MARKERS.forEach(ast=>{
        const my=yPx(ast.h,PAD,H);
        if(my<PAD.t-2||my>H-PAD.b+2) return;
        s6ctx.save(); s6ctx.globalAlpha=s6markerP*.88;
        s6ctx.strokeStyle=ast.color; s6ctx.lineWidth=1.3; s6ctx.setLineDash([6,5]);
        s6ctx.shadowColor=ast.color; s6ctx.shadowBlur=6;
        s6ctx.beginPath(); s6ctx.moveTo(PAD.l+2,my); s6ctx.lineTo(W-PAD.r-2,my); s6ctx.stroke();
        s6ctx.shadowBlur=0; s6ctx.setLineDash([]);
        s6ctx.fillStyle=ast.color;
        s6ctx.beginPath(); s6ctx.arc(PAD.l+3,my,3,0,Math.PI*2); s6ctx.fill();
        s6ctx.font='8.5px "Space Mono",monospace'; s6ctx.textAlign='left';
        s6ctx.shadowColor=ast.color; s6ctx.shadowBlur=4;
        s6ctx.fillText(`${ast.name} (${ast.h>=1000?(ast.h/1000).toFixed(2)+'km':ast.h+'m'})`,PAD.l+8,my-4);
        s6ctx.restore();
      });
    }
  }

  let s6startTime=null;
  // Reveal escalonado abajo→arriba: cada elemento arranca STAGGER ms después del anterior.
  const REVEAL_N=5, STAGGER=240, ELEM_DUR=760;
  const MARKER_DEL=(REVEAL_N-1)*STAGGER+ELEM_DUR-120, MARKER_DUR=700;
  const easeOutCubic=t=>{ t=Math.min(1,Math.max(0,t)); return 1-Math.pow(1-t,3); };

  function s6animate(ts){
    if(!s6startTime) s6startTime=ts;
    const el=ts-s6startTime;
    let allDone=true;
    for(let i=0;i<REVEAL_N;i++){
      s6P[i]=easeOutCubic((el-i*STAGGER)/ELEM_DUR);
      if(s6P[i]<1) allDone=false;
    }
    s6animP=s6P[REVEAL_N-1];   // referencia general: el último (montaña)
    s6markerP= Math.min(1, Math.max(0,el-MARKER_DEL)/MARKER_DUR);
    s6drawFrame();
    if(!allDone||s6markerP<1) requestAnimationFrame(s6animate);
    else { s6running=false; s6drawFrame(); }
  }

  function startAnim(){
    if(s6running) return;
    s6running=true; s6startTime=null;
    requestAnimationFrame(s6animate);
  }

  s6resize(); window.addEventListener('resize',()=>{ s6resize(); s6drawFrame(); });
  s6drawFrame();
  // IntersectionObserver removed — animation triggered by scroll driver

    startS6Anim = startAnim;
  })();

})();

/* ═══════════════════════════════════════════════════════
   Sección 7 — Simulación de impacto sobre Buenos Aires (s7city, s7impact)
   ═══════════════════════════════════════════════════════ */
(function(){
  const cityC   = document.getElementById('s7city');
  const impC    = document.getElementById('s7impact');
  const s7El    = document.getElementById('s7');
  const texts   = [0,1,2].map(function(i){ return document.getElementById('s7text'+i); });
  const dots    = [0,1,2].map(function(i){ return document.getElementById('s7dot'+i); });
  const territories = [0,1,2].map(function(i){ return document.getElementById('s7terr'+i); });
  const PI=Math.PI;

  /* ── Contornos reales simplificados (GeoJSON IGN / Natural Earth) ── */
  const ARG = [
    [-66.2,-22.0],[-64.96,-22.08],[-64.38,-22.80],[-63.99,-21.99],[-62.85,-22.03],[-61.93,-22.99],[-60.85,-23.88],[-60.03,-24.03],[-58.81,-24.77],[-57.78,-25.16],[-57.63,-25.60],
    [-58.35,-26.18],[-57.61,-27.40],[-56.49,-27.55],[-55.70,-27.39],[-54.79,-26.62],[-54.11,-25.74],[-53.63,-26.25],[-53.85,-27.0],
    [-54.49,-27.47],[-55.16,-27.88],[-56.29,-28.85],[-57.63,-30.22],[-57.87,-31.02],[-58.14,-32.04],[-58.13,-33.04],[-58.40,-33.90],[-58.46,-34.43],
    [-57.36,-35.97],[-56.74,-36.41],[-57.50,-38.00],[-59.80,-38.90],[-62.34,-38.83],[-62.40,-40.00],[-62.99,-40.85],
    [-64.00,-40.80],[-63.77,-42.00],[-64.90,-42.50],[-65.50,-45.00],[-67.00,-45.90],[-65.70,-47.00],[-66.50,-48.50],[-67.60,-49.80],[-68.80,-50.60],[-69.00,-50.95],[-68.40,-52.30],
    [-70.00,-52.00],[-72.00,-51.00],[-73.40,-49.30],[-72.50,-47.00],[-71.90,-45.00],[-71.50,-43.00],[-71.70,-41.00],[-71.40,-39.00],[-70.90,-37.00],[-70.40,-36.00],[-69.80,-34.50],[-70.00,-33.00],[-69.90,-31.00],[-68.40,-27.00],[-68.60,-25.00],[-67.20,-24.00],[-66.30,-23.00],[-66.20,-22.00]
  ];
  const TDF = [[-65.5,-55.2],[-66.45,-55.25],[-66.96,-54.90],[-67.56,-54.87],[-68.63,-54.87],[-68.63,-52.64],[-68.25,-53.10],[-67.75,-53.85],[-66.45,-54.45],[-65.05,-54.70],[-65.5,-55.2]];
  const BSAS = [
    [-62.90,-33.30],[-61.50,-33.25],[-60.40,-33.70],[-59.40,-34.00],[-58.90,-34.10],
    [-58.46,-34.43],[-57.80,-34.85],[-57.40,-35.30],[-57.36,-35.97],[-56.74,-36.41],
    [-57.50,-38.00],[-59.80,-38.90],[-61.60,-38.90],[-62.34,-38.83],
    [-62.40,-39.50],[-62.99,-40.85],[-63.40,-40.40],[-63.40,-39.00],
    [-63.40,-37.00],[-63.40,-35.00],[-63.40,-34.00],[-62.90,-33.30]
  ];
  const CABA = [-58.45,-34.61];
  function lerp(a,b,t){return a+(b-a)*t;}
  function easeInOut(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}
  function poly(ctx,pts,cam){ctx.beginPath();pts.forEach(function(p,i){var q=cam.project(p[0],p[1]);if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);});ctx.closePath();}

  /* ── Estado en función del progreso 0→1 (cámara única, zoom/pan continuos) ── */
  function stateAt(p){
    // El zoom completa a p=0.65 y SOSTIENE el frame final (Argentina+Patagonia, span 38°,
    // 1.500 km) hasta 1.0. Sobre ese frame sostenido el puente hace su crossfade (mismo
    // encuadre) → provincia→Argentina→mundo es un único scroll continuo, sin intersección.
    var q=Math.min(1, p/0.65);
    var cLon,cLat,span;
    if(q<0.66){ cLon=-59.5; cLat=-35.8; span=9; }
    else { var e=easeInOut((q-0.66)/0.34); cLon=lerp(-59.5,-65,e); cLat=lerp(-35.8,-39.5,e); span=lerp(9,38,e); }
    // El radio de la explosión ya NO se scrubea con el scroll: cada stage tiene
    // su radio destino (ver TARGET/expKm en drawScene) y la transición se
    // reproduce como UNA sola animación time-based. Acá sólo derivamos el stage.
    var stage = p<(1/3)?0 : p<(2/3)?1 : 2;
    var step = q<0.33?0 : q<0.66?1 : 2;
    return {cLon:cLon,cLat:cLat,span:span,stage:stage,step:step};
  }

  function drawThreat(ctx,cx,cy,R){
    if(R<1) return;
    var inner=R*0.34, mid=R*0.64, g;
    g=ctx.createRadialGradient(cx,cy,0,cx,cy,R*1.25);
    g.addColorStop(0,'rgba(255,120,20,.10)');g.addColorStop(.6,'rgba(200,60,5,.05)');g.addColorStop(1,'rgba(180,40,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,R*1.25,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,R*.5,cx,cy,R);
    g.addColorStop(0,'rgba(255,150,30,.05)');g.addColorStop(.6,'rgba(255,110,20,.16)');g.addColorStop(.92,'rgba(255,70,10,.22)');g.addColorStop(1,'rgba(220,40,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,mid*.3,cx,cy,mid);
    g.addColorStop(0,'rgba(255,120,10,.06)');g.addColorStop(.5,'rgba(255,90,10,.28)');g.addColorStop(.85,'rgba(230,40,5,.32)');g.addColorStop(1,'rgba(180,10,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,mid,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,0,cx,cy,inner);
    g.addColorStop(0,'rgba(255,235,160,.9)');g.addColorStop(.35,'rgba(255,110,25,.85)');g.addColorStop(1,'rgba(150,8,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,inner,0,7);ctx.fill();
    ctx.strokeStyle='rgba(255,140,40,.55)';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();
  }

  var _ctx=impC.getContext('2d');
  var sweep=0, lastTs=0, progress=0, progressT=0, running=false;
  // Explosión por STAGES: radio destino de cada momento (20-50 m / 340 m / 1-2 km).
  // expKm se anima hacia el destino con un tween time-based (una animación por
  // stage), no scrubeado por el scroll → transiciones suaves, no abruptas.
  var TARGET=[90,480,1500], expKm=0, expStage=-1, tweenFrom=0, tweenStart=0;
  var TWEEN_MS=900;

  function render(){
    var W=impC.width, H=impC.height;
    var panelW=(window.innerWidth<=600)?0:300;
    var drawW=W-panelW;
    var drawH=(window.innerWidth<=600)?Math.round(H*0.62):H;
    var cx=drawW/2, cy=drawH/2;
    var st=stateAt(progress);
    var cosM=Math.cos(st.cLat*PI/180);
    var sPx=drawH/st.span;
    var cam={
      project:function(lon,lat){return [cx+(lon-st.cLon)*cosM*sPx, cy+(st.cLat-lat)*sPx];},
      kmToPx:function(km){return km*(sPx/110.574);}
    };
    var ctx=_ctx;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#030a12';ctx.fillRect(0,0,W,H);

    // Terreno
    poly(ctx,ARG,cam);ctx.fillStyle='rgba(11,28,42,.92)';ctx.fill();
    ctx.strokeStyle='rgba(80,200,215,.45)';ctx.lineWidth=1.2;ctx.stroke();
    poly(ctx,TDF,cam);ctx.fillStyle='rgba(11,28,42,.92)';ctx.fill();ctx.strokeStyle='rgba(80,200,215,.45)';ctx.stroke();
    poly(ctx,BSAS,cam);ctx.fillStyle='rgba(18,44,58,.55)';ctx.fill();
    ctx.strokeStyle='rgba(120,225,235,.7)';ctx.lineWidth=1.4;ctx.stroke();

    var o=cam.project(CABA[0],CABA[1]);
    var ox=o[0], oy=o[1];
    var diag=Math.hypot(W,H);

    // Retícula radar
    var ringKms=[100,250,500,1000,2000,3000];
    ctx.font='9px "Space Mono",monospace';ctx.textAlign='left';
    ringKms.forEach(function(km){
      var r=cam.kmToPx(km);
      if(r<24||r>diag*0.95) return;
      ctx.strokeStyle='rgba(95,205,215,.16)';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(ox,oy,r,0,7);ctx.stroke();
      ctx.fillStyle='rgba(120,210,220,.4)';ctx.fillText(km+' km', ox+4, oy-r+12);
    });
    ctx.strokeStyle='rgba(95,205,215,.10)';ctx.lineWidth=1;
    for(var a=0;a<360;a+=30){ var rad=a*PI/180; ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(ox+Math.cos(rad)*diag,oy+Math.sin(rad)*diag);ctx.stroke(); }

    // Amenaza
    drawThreat(ctx,ox,oy,cam.kmToPx(expKm));

    // Barrido
    ctx.save();ctx.translate(ox,oy);
    for(var i=0;i<46;i++){ var aa=sweep-i*0.026; var al=(1-i/46)*0.16; ctx.strokeStyle='rgba(120,235,240,'+al.toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(aa)*diag,Math.sin(aa)*diag);ctx.stroke(); }
    ctx.strokeStyle='rgba(160,255,255,.55)';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(sweep)*diag,Math.sin(sweep)*diag);ctx.stroke();
    ctx.restore();

    // Centro / impacto
    ctx.strokeStyle='rgba(255,150,50,.5)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(ox-9,oy);ctx.lineTo(ox+9,oy);ctx.moveTo(ox,oy-9);ctx.lineTo(ox,oy+9);ctx.stroke();
    ctx.fillStyle='#ff7a30';ctx.beginPath();ctx.arc(ox,oy,3.4,0,7);ctx.fill();
    ctx.font='bold 9.5px "Space Mono",monospace';ctx.fillStyle='rgba(255,180,120,.95)';ctx.textAlign='left';
    ctx.fillText('CABA · GROUND ZERO', ox+9, oy+15);

    // Etiquetas
    ctx.textAlign='center';
    if(st.step<2){
      var pl=cam.project(-61.0,-36.4);
      ctx.font='10px "Space Mono",monospace';ctx.fillStyle='rgba(120,210,220,.5)';
      ctx.save();ctx.translate(pl[0],pl[1]);ctx.fillText('PROV. DE BUENOS AIRES',0,0);ctx.restore();
    } else {
      var alq=easeInOut((progress-0.66)/0.34);
      var arl=cam.project(-65.5,-30.5);
      ctx.font='11px "Space Mono",monospace';ctx.fillStyle='rgba(120,210,220,'+(0.5*alq).toFixed(2)+')';
      ctx.fillText('ARGENTINA',arl[0],arl[1]);
      var patl=cam.project(-69,-46);
      ctx.fillStyle='rgba(140,225,235,'+(0.6*alq).toFixed(2)+')';
      ctx.fillText('PATAGONIA',patl[0],patl[1]);
    }

    // Scrim bajo el panel derecho (desktop) — legibilidad del texto
    if(panelW>0){
      var sg=ctx.createLinearGradient(W-panelW-70,0,W,0);
      sg.addColorStop(0,'rgba(4,8,16,0)');
      sg.addColorStop(0.55,'rgba(4,8,16,.74)');
      sg.addColorStop(1,'rgba(5,10,20,.93)');
      ctx.fillStyle=sg;ctx.fillRect(W-panelW-70,0,panelW+70,H);
    }

    // Viñeta + scanlines
    var vg=ctx.createRadialGradient(cx,cy,drawH*0.25,cx,cy,diag*0.62);
    vg.addColorStop(0,'rgba(3,10,18,0)');vg.addColorStop(1,'rgba(2,6,12,.78)');
    ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='rgba(0,0,0,.10)';
    for(var y=0;y<H;y+=3){ctx.fillRect(0,y,W,1);}
  }

  function drawScene(ts){
    if(!window.__viz.active('s7')){ running=false; return; }
    running=true;
    var dt=lastTs?ts-lastTs:16; lastTs=ts;
    var k = window.prefersReducedMotion ? 1 : 0.16;
    progress += (progressT-progress)*k;
    // ── Explosión: UNA animación por stage, time-based, sin scrubbing ──
    // El destino cambia sólo al cruzar de bloque; al hacerlo se dispara un tween
    // easeInOut de TWEEN_MS que se reproduce entero, independiente de cuánto
    // scrolleás. Así los cambios de área son suaves y no saltan con el scroll.
    var stage = progressT<(1/3)?0 : progressT<(2/3)?1 : 2;
    if(stage!==expStage){ expStage=stage; tweenFrom=expKm; tweenStart=ts; }
    if(window.prefersReducedMotion){ expKm = TARGET[stage]; }
    else { var tf=Math.min(1,(ts-tweenStart)/TWEEN_MS); expKm = tweenFrom + (TARGET[stage]-tweenFrom)*easeInOut(tf); }
    if(!window.prefersReducedMotion) sweep += dt*0.0012;
    render();
    requestAnimationFrame(drawScene);
  }

  function resizeCity(){
    cityC.width=window.innerWidth; cityC.height=window.innerHeight;
    impC.width =window.innerWidth; impC.height =window.innerHeight;
    cityC.getContext('2d').clearRect(0,0,cityC.width,cityC.height);
    render();
  }

  function onS7Scroll(){
    if(!s7El) return;
    var rect=s7El.getBoundingClientRect();
    var travel=s7El.offsetHeight-window.innerHeight;
    if(travel<=0) return;
    var raw=Math.max(0,Math.min(1,-rect.top/travel));
    progressT=raw;
    var seg=raw*3;
    var step=Math.min(2,Math.floor(seg));
    var stepFrac=seg-Math.floor(seg);
    // El último paso (step 2 · ½ de Argentina) sólo dispone del frame SOSTENIDO
    // (raw 0.667→1.0), así que su caption se revela temprano para que tenga
    // tiempo en pantalla antes de que el puente arranque su crossfade. Los pasos
    // 0 y 1 tienen un scroll completo por delante, mantienen el 0.55 original.
    var showTerritory = stepFrac > (step===2 ? 0.15 : 0.55);
    texts.forEach(function(t,i){ if(t) t.classList.toggle('visible', i===step); });
    territories.forEach(function(t,i){ if(t) t.classList.toggle('revealed', i===step && showTerritory); });
    dots.forEach(function(d,i){ if(d) d.classList.toggle('active', i===step); });
    var hook=document.getElementById('s7hook');
    if(hook){
      // El hook aparece durante el frame SOSTENIDO (raw>0.68), antes de que el puente
      // empiece a cubrir la s7 con su crossfade — así se alcanza a leer.
      var showHook=raw>0.68;
      if(showHook){ hook.style.opacity='1'; hook.style.transform='translateX(-50%) translateY(0)'; }
      else { hook.style.opacity='0'; hook.style.transform='translateX(-50%) translateY(12px)'; }
    }
  }

  resizeCity();
  window.addEventListener('resize', resizeCity);
  var _s7st=false;
  window.addEventListener('scroll', function(){ if(!_s7st){_s7st=true;requestAnimationFrame(function(){_s7st=false;onS7Scroll();});} }, {passive:true});
  onS7Scroll();
  progress=progressT;
  window.__viz.observe(document.getElementById('s7Sticky'),'s7','150px');
  function startS7(){ if(!running && window.__viz.active('s7')) requestAnimationFrame(drawScene); }
  window.addEventListener('__vizresume', startS7);
  startS7();
})();

/* ═══════════════════════════════════════════════════════
   Sección Sentry — terminal de probabilidad (logs, barras)
   ═══════════════════════════════════════════════════════ */
(function(){
/* ── LOG DATA ── */
const SNT_LOGS = [
  ['17:23:40','Inicializando módulo Sentry v4.2.1...',''],
  ['17:23:41','Inyectando órbita nominal...','ok'],
  ['17:23:42','Propagando 10.000.000 de clones orbitales...',''],
  ['17:23:43','Calculando perturbaciones gravitacionales...','ok'],
  ['17:23:44','Evaluando intersecciones con la Tierra...','val'],
  ['17:23:45','Actualizando probabilidad acumulada...',''],
  ['17:23:46','Aplicando corrección Yarkovsky ∂a/∂t=-2.99×10⁻⁴ AU/Ma...',''],
  ['17:23:47','Calculando Línea de Variaciones (LOV) σ=6...','ok'],
  ['17:23:48','Detectando keyholes de resonancia 2036/2044...','val'],
  ['17:23:49','Consolidando Escala de Palermo: log₁₀(pᵢ/f_B·T)...',''],
  ['17:23:50','Clasificando Escala de Turín (0–10)...','ok'],
  ['17:23:51','Ranking por riesgo acumulado generado...','ok'],
];
const SNT_VALS = { val:'64.7%', ok:'OK' };

/* ── BUILD SEGMENTS ── */
const barOuter = document.getElementById('sntBarOuter');
const N_SEGS = 28;
for(let i=0;i<N_SEGS;i++){
  const s=document.createElement('div');
  s.className='snt-bar-seg';
  s.id='sntseg'+i;
  barOuter.appendChild(s);
}

/* ── CANVASES ── */
const sEl  = document.getElementById('sSentry');
const oc   = document.getElementById('sntOrbit');
const octx = oc.getContext('2d');
const sc   = document.getElementById('sntServer');
const sctx = sc.getContext('2d');

function resizeCanvases(){
  const orb = oc.parentElement;
  oc.width = orb.clientWidth; oc.height = orb.clientHeight;
  const srv = sc.parentElement;
  sc.width = srv.clientWidth; sc.height = srv.clientHeight * 0.40;
  sc.style.height = (srv.clientHeight * 0.40) + 'px';
  drawServer();
}

/* ── SERVER ROOM (static, drawn once) ── */
function drawServer(){
  const W=sc.width, H=sc.height;
  sctx.clearRect(0,0,W,H);
  // Dark gradient bg
  const bg=sctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'rgba(0,15,35,.0)');
  bg.addColorStop(1,'rgba(0,15,35,.95)');
  sctx.fillStyle=bg; sctx.fillRect(0,0,W,H);
  // Perspective floor grid
  const VP={x:W/2,y:H*.3};
  sctx.strokeStyle='rgba(0,180,255,.12)'; sctx.lineWidth=.8;
  for(let i=-12;i<=12;i++){
    const x0=W/2+i*(W/18);
    sctx.beginPath(); sctx.moveTo(x0,H); sctx.lineTo(VP.x,VP.y); sctx.stroke();
  }
  for(let d=0;d<=8;d++){
    const t=d/8; const y=VP.y+t*(H-VP.y);
    const x0=VP.x-(VP.x)*(1-t+(1-t)*0.8);
    const x1=VP.x+(W-VP.x)*(1-t+(1-t)*0.8);
    sctx.beginPath(); sctx.moveTo(x0,y); sctx.lineTo(x1,y); sctx.stroke();
  }
  // Server rack silhouettes
  const rackW=W/14, rackH=H*0.55;
  const racks=[.1,.2,.3,.4,.5,.6,.7,.8,.9];
  racks.forEach(xf=>{
    const rx=W*xf-rackW/2, ry=VP.y;
    sctx.fillStyle='rgba(0,30,60,.65)';
    sctx.fillRect(rx,ry,rackW,rackH);
    sctx.strokeStyle='rgba(0,150,220,.20)';
    sctx.strokeRect(rx,ry,rackW,rackH);
    // LED dots
    for(let r=0;r<6;r++){
      const led=Math.random()>.6;
      sctx.fillStyle=led?`rgba(0,200,255,${.3+Math.random()*.4})`:'rgba(0,200,255,.08)';
      sctx.fillRect(rx+rackW*.25, ry+rackH*.12+r*(rackH*.12), rackW*.5, 2);
    }
  });
  // Fog
  const fog=sctx.createLinearGradient(0,H*.5,0,H);
  fog.addColorStop(0,'rgba(7,15,29,0)');
  fog.addColorStop(1,'rgba(7,15,29,1)');
  sctx.fillStyle=fog; sctx.fillRect(0,0,W,H);
}

/* ── ORBITAL VISUALIZATION ── */
let orbAngle=0;
const ORBITS=[
  {a:.42,b:.18,rot:.20, col:'rgba(0,180,255,.30)', w:1.2, asts:[.0,.33,.66]},
  {a:.55,b:.28,rot:-.15,col:'rgba(0,180,255,.22)', w:1.0, asts:[.15,.55]},
  {a:.68,b:.38,rot:.35, col:'rgba(0,180,255,.18)', w:.9,  asts:[.40,.80]},
  {a:.80,b:.48,rot:-.25,col:'rgba(0,180,255,.15)', w:.8,  asts:[.25,.70]},
  {a:.38,b:.22,rot:.55, col:'rgba(255,80,40,.55)', w:1.5, asts:[.60], alert:true}, // threat orbit
];

let sntOrbRunning=false;
function drawOrbit(ts){
  if(!window.__viz.active('snt')){ sntOrbRunning=false; return; }
  sntOrbRunning=true;
  const W=oc.width, H=oc.height;
  octx.clearRect(0,0,W,H);
  const CX=W/2, CY=H/2+5;
  orbAngle+=.006;

  // Earth glow
  const eg=octx.createRadialGradient(CX,CY,0,CX,CY,H*.16);
  eg.addColorStop(0,'rgba(60,140,255,1)'); eg.addColorStop(.4,'rgba(30,90,200,.9)');
  eg.addColorStop(.7,'rgba(10,50,140,.6)'); eg.addColorStop(1,'rgba(0,20,80,0)');
  octx.fillStyle=eg; octx.beginPath(); octx.arc(CX,CY,H*.16,0,Math.PI*2); octx.fill();
  // Earth surface (simple gradient circle)
  const es=octx.createRadialGradient(CX-4,CY-4,0,CX,CY,H*.08);
  es.addColorStop(0,'rgba(100,200,255,.9)'); es.addColorStop(.5,'rgba(30,100,200,.85)');
  es.addColorStop(1,'rgba(0,60,150,.8)');
  octx.fillStyle=es; octx.beginPath(); octx.arc(CX,CY,H*.08,0,Math.PI*2); octx.fill();

  // Orbits + asteroids
  ORBITS.forEach((orb,oi)=>{
    const rx=W*orb.a/2, ry=H*orb.b/2;
    // Draw orbit ellipse
    octx.save(); octx.translate(CX,CY); octx.rotate(orb.rot);
    octx.strokeStyle=orb.col; octx.lineWidth=orb.w; octx.setLineDash([]);
    if(orb.alert){ octx.shadowColor='rgba(255,80,40,.6)'; octx.shadowBlur=6; }
    octx.beginPath(); octx.ellipse(0,0,rx,ry,0,0,Math.PI*2); octx.stroke();
    octx.shadowBlur=0;
    // Asteroids along orbit
    orb.asts.forEach(frac=>{
      const ang=(frac*Math.PI*2)+orbAngle*(orb.alert?1.4:.8+oi*.2);
      const ax=Math.cos(ang)*rx, ay=Math.sin(ang)*ry;
      octx.fillStyle=orb.alert?'rgba(255,100,60,.95)':'rgba(180,210,240,.75)';
      if(orb.alert){ octx.shadowColor='rgba(255,60,20,.7)'; octx.shadowBlur=8; }
      octx.beginPath(); octx.arc(ax,ay,orb.alert?4.5:3,0,Math.PI*2); octx.fill();
      octx.shadowBlur=0;
    });
    octx.restore();
  });

  requestAnimationFrame(drawOrbit);
}

/* ── SCROLL DRIVER + SECUENCIA TEMPORIZADA (Opción 2 · overlay) ── */
let sntProg=0, logIdx=0, sntPlayed=false, sntResultShown=false, overlayActive=false;

const pctEl    = document.getElementById('sntPctBig');
const logEl    = document.getElementById('sntLog');
const loadEl   = document.getElementById('sntLoading');
const resEl    = document.getElementById('sntResult');
const hintEl   = document.getElementById('sntScrollHint');
const stickyEl = document.getElementById('sSentrySticky');

/* ════════════════════════════════════════════════════════════════════
   ENSAMBLAJE HOLOGRÁFICO + LOADER TEMPORIZADO
   El botón de la pantalla anterior monta esta terminal como overlay fijo
   (sin scroll). Los 4 fragmentos se materializan desde su lugar (escalonado)
   alrededor del loader central, que corre 0→100% por timer; al 100% revela
   el resultado. "CONTINUAR" alinea el sticky dentro de #sSentry para que el
   crossfade al cierre (p 0.80→0.98) siga funcionando igual.
   ════════════════════════════════════════════════════════════════════ */
const ovEl = document.getElementById('sntColorOverlay');
const termRoot = document.querySelector('#sSentry .snt-terminal');
if(termRoot) termRoot.classList.add('js-asm');
const RM = !!window.prefersReducedMotion;
let pctRaf=null, logTimerSnt=null, dismissable=false, _ty=0, sntGatePassed=false;

function assemblePanels(){
  document.querySelectorAll('#sSentry .snt-asm').forEach(el=>{
    const step=parseInt(el.dataset.step||'0',10);
    setTimeout(()=>el.classList.add('in'), RM?0:(140+step*170));
  });
  const center=document.querySelector('#sSentry .snt-center');
  if(center){ center.classList.remove('snt-arrive'); void center.offsetWidth; center.classList.add('snt-arrive'); }
}

function runLoaderTimed(){
  logIdx=0; logEl.innerHTML='';
  loadEl.style.display=''; resEl.classList.remove('show'); hintEl.style.display='none';
  const alertEl=resEl.querySelector('.snt-res-alert'); if(alertEl) alertEl.classList.remove('green');
  if(ovEl) ovEl.classList.remove('pulsing');
  for(let i=0;i<N_SEGS;i++){ const s=document.getElementById('sntseg'+i); if(s) s.classList.remove('on'); }

  const DUR = RM?900:4200, t0=performance.now();
  clearInterval(logTimerSnt);
  logTimerSnt=setInterval(()=>{
    if(logIdx<SNT_LOGS.length) pushLog(SNT_LOGS[logIdx++]); else clearInterval(logTimerSnt);
  }, DUR/SNT_LOGS.length);

  cancelAnimationFrame(pctRaf);
  (function tick(now){
    const k=Math.min(1,(now-t0)/DUR);
    pctEl.textContent=Math.round(k*100)+'%';
    updateBar(k);
    if(ovEl) ovEl.style.background=`rgba(255,100,30,${(k*0.08).toFixed(3)})`;
    if(k<1) pctRaf=requestAnimationFrame(tick);
    else setTimeout(showResultTimed, RM?150:600);
  })(t0);
}

function showResultTimed(){
  sntResultShown=true;
  loadEl.style.display='none';
  resEl.classList.add('show');
  const alertEl=resEl.querySelector('.snt-res-alert'); if(alertEl) alertEl.classList.add('green');
  if(ovEl){ ovEl.style.background='rgba(0,200,80,0.07)'; ovEl.classList.add('pulsing'); }
  dismissable=true;
  const cont=document.getElementById('sntContinue'); if(cont) cont.classList.add('show');
}

function playSentry(){
  if(sntPlayed) return; sntPlayed=true;
  startSnt();
  assemblePanels();
  setTimeout(runLoaderTimed, RM?200:760);
}

/* ── Bloqueo de scroll para el modo overlay ── */
let _sntNudgeT=0;
function nudgeContinue(){
  const b=document.getElementById('sntContinue');
  if(!b || !b.classList.contains('show')) return;
  const now=Date.now(); if(now-_sntNudgeT<700) return; _sntNudgeT=now;
  b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
}
function onLockWheel(e){ e.preventDefault(); if(dismissable) nudgeContinue(); }
function onLockTouch(e){ e.preventDefault(); if(dismissable) nudgeContinue(); }
function onLockKey(e){ if(dismissable && (e.key===' '||e.key==='ArrowDown'||e.key==='PageDown'||e.key==='ArrowUp'||e.key==='PageUp')){ e.preventDefault(); nudgeContinue(); } }
function lockScroll(){
  document.documentElement.style.overflow='hidden'; document.body.style.overflow='hidden';
  window.addEventListener('wheel', onLockWheel, {passive:false});
  window.addEventListener('touchmove', onLockTouch, {passive:false});
  window.addEventListener('keydown', onLockKey, true);
}
function unlockScroll(){
  document.documentElement.style.overflow=''; document.body.style.overflow='';
  window.removeEventListener('wheel', onLockWheel, {passive:false});
  window.removeEventListener('touchmove', onLockTouch, {passive:false});
  window.removeEventListener('keydown', onLockKey, true);
}
window.addEventListener('touchstart', e=>{ if(e.touches&&e.touches[0]) _ty=e.touches[0].clientY; }, {passive:true});
window.addEventListener('touchend', e=>{ if(overlayActive && dismissable && e.changedTouches&&e.changedTouches[0] && (_ty-e.changedTouches[0].clientY)>30) nudgeContinue(); }, {passive:true});

function openOverlay(){
  if(overlayActive) return;
  overlayActive=true;
  stickyEl.classList.add('snt-overlay');
  stickyEl.style.opacity='';
  lockScroll();
  playSentry();
}

/* ── CONTINUAR: transición con difuminado al cierre (vecindario · "37.000 rocas") ── */
function continueToClose(){
  if(!overlayActive || sntGatePassed) return;
  sntGatePassed=true; dismissable=false;
  if(typeof removeGateGuards==='function') removeGateGuards(); // gate pasado → scroll 100% fluido
  const veil=document.getElementById('sntTransVeil');
  if(veil) veil.classList.add('on');
  const reposition=function(){
    overlayActive=false;
    unlockScroll();
    stickyEl.classList.remove('snt-overlay');
    // Aterrizar en el TOP de #sClose → primer beat del cierre: el vecindario,
    // "37.000 rocas cruzan nuestra órbita".
    const scSec=document.getElementById('sClose');
    if(scSec){ window.scrollTo(0, scSec.getBoundingClientRect().top+window.scrollY); }
    onSntScroll();
    window.dispatchEvent(new Event('scroll'));
  };
  if(RM){ reposition(); if(veil) requestAnimationFrame(()=>veil.classList.remove('on')); return; }
  setTimeout(function(){
    reposition();
    requestAnimationFrame(()=>{ if(veil) veil.classList.remove('on'); });
  }, 520);
}

/* ── GATE: en la pantalla del botón NO se puede seguir scrolleando hacia
   abajo; hay que apretar "Arrancar". Bloquea el avance más allá de progT 0.92
   del puente (botón ya visible), permitiendo subir para releer. ── */
const brSec = document.getElementById('sBridge');
const GATE_PROG = 0.92;
function gateY(){
  if(!brSec) return Infinity;
  const r=brSec.getBoundingClientRect();
  const travel=brSec.offsetHeight-window.innerHeight;
  return (r.top+window.scrollY)+Math.max(0,travel)*GATE_PROG;
}
let _gty=0;
function gateBlocked(){ return !sntGatePassed && !overlayActive; }
// Cuando el lector rebota contra el gate, resaltamos el botón "Arrancar" (throttle).
let _nudgeT=0;
function nudgeCta(){
  const b=document.getElementById('sBrCta');
  if(!b || !b.classList.contains('show')) return;
  const now=Date.now(); if(now-_nudgeT<700) return; _nudgeT=now;
  b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
}
window.addEventListener('scroll', function(){ if(gateBlocked() && window.scrollY>gateY()) window.scrollTo(0, gateY()); }, {passive:true});
window.addEventListener('touchstart', function(e){ if(e.touches&&e.touches[0]) _gty=e.touches[0].clientY; }, {passive:true});

/* Guardas del gate — son {passive:false} (preventDefault), lo que IMPIDE el scroll
   por compositor en TODA la página mientras estén activas. Por eso se montan SÓLO
   cuando el puente está cerca del viewport y se desmontan al alejarse o al pasar el
   gate. El gate igual se sostiene siempre con el listener 'scroll' pasivo de arriba
   (snap-back). Resultado: el resto del scrollytelling vuelve a ser fluido. */
function _gateWheel(e){ if(gateBlocked() && e.deltaY>0 && window.scrollY>=gateY()-3){ e.preventDefault(); window.scrollTo(0, gateY()); nudgeCta(); } }
function _gateTouch(e){ if(gateBlocked() && window.scrollY>=gateY()-3 && e.touches&&e.touches[0] && (_gty-e.touches[0].clientY)>0){ e.preventDefault(); window.scrollTo(0, gateY()); nudgeCta(); } }
let _gateGuardsOn=false;
function addGateGuards(){ if(_gateGuardsOn) return; _gateGuardsOn=true; window.addEventListener('wheel', _gateWheel, {passive:false}); window.addEventListener('touchmove', _gateTouch, {passive:false}); }
function removeGateGuards(){ if(!_gateGuardsOn) return; _gateGuardsOn=false; window.removeEventListener('wheel', _gateWheel, {passive:false}); window.removeEventListener('touchmove', _gateTouch, {passive:false}); }
if(brSec && 'IntersectionObserver' in window){
  const _gio=new IntersectionObserver(function(ents){
    if(sntGatePassed){ removeGateGuards(); _gio.disconnect(); return; }
    ents.forEach(function(en){ if(en.isIntersecting) addGateGuards(); else removeGateGuards(); });
  }, {rootMargin:'250px'});
  _gio.observe(brSec);
} else { addGateGuards(); }

window.__sentry = { openOverlay: openOverlay, continueToClose: continueToClose, play: playSentry };
const _contBtn = document.getElementById('sntContinue');
if(_contBtn) _contBtn.addEventListener('click', continueToClose);

function updateBar(p){
  const filled = Math.floor(p * N_SEGS);
  for(let i=0;i<N_SEGS;i++){
    const seg=document.getElementById('sntseg'+i);
    if(seg) seg.classList.toggle('on', i<filled);
  }
}

function pushLog(line){
  const [time,text,cls]=line;
  const div=document.createElement('div');
  div.className='snt-log-line'+(cls==='val'?' warn':'');
  const suffix = cls==='ok' ? ` <span class="ok">OK</span>`
               : cls==='val'? ` <span class="val">${SNT_VALS.val}</span>` : '';
  div.innerHTML=`<span style="color:rgba(0,200,255,.38)">[${time}]</span> ${text}${suffix}`;
  logEl.appendChild(div);
  while(logEl.children.length>6) logEl.removeChild(logEl.firstChild);
}

function onSntScroll(){
  if(!sEl) return;
  const rect=sEl.getBoundingClientRect();
  const travel=sEl.offsetHeight-window.innerHeight;
  if(travel<=0) return;
  sntProg=Math.max(0,Math.min(1,-rect.top/travel));
  const p=sntProg;

  // ── Crossfade to final screen ──
  // Once the result is shown, the Sentry terminal fades out over the last
  // scroll stretch, revealing the conclusion screen underneath (like the
  // Top-5 → bar-chart transition). The viewer reads the result, then it's
  // smoothly replaced by the final screen as they keep scrolling.
  if(stickyEl){
    // Entrada: el monitor se funde (fade-in propio) al llegar desde el botón / scroll.
    const fin = Math.max(0, Math.min(1, p / 0.10));
    const ein = fin*fin*(3-2*fin);
    // Salida: se desvanece al final revelando el cierre debajo
    const f = Math.max(0, Math.min(1, (p - 0.80) / 0.18)); // 0 at p=.80 → 1 at p=.98
    const eout = f*f*(3-2*f); // smoothstep
    if(!overlayActive) stickyEl.style.opacity = Math.min(ein, 1 - eout).toFixed(3);
    // Interactivo sólo cuando está plenamente presente (deja pasar clicks al globo / al cierre)
    const interactive = ein > 0.9 && eout < 0.6;
    stickyEl.style.pointerEvents = (overlayActive || interactive) ? '' : 'none';
    const sntSection = document.getElementById('sSentry');
    if(sntSection) sntSection.style.pointerEvents = (overlayActive || interactive) ? '' : 'none';
  }

}

let _sntst=false;
window.addEventListener('scroll', ()=>{ if(!_sntst){_sntst=true;requestAnimationFrame(()=>{_sntst=false;onSntScroll();});} }, {passive:true});
onSntScroll();
resizeCanvases();
window.addEventListener('resize', resizeCanvases);
window.__viz.observe(document.getElementById('sSentrySticky'),'snt','150px');
function startSnt(){ if(!sntOrbRunning && window.__viz.active('snt')) requestAnimationFrame(drawOrbit); }
window.addEventListener('__vizresume', startSnt);
startSnt();
})();

/* ═══════════════════════════════════════════════════════
   Pantalla de cierre (sCloseBg)
   ═══════════════════════════════════════════════════════ */
(function(){
  const c=document.getElementById('sCloseBg');
  if(!c) return;
  const ctx=c.getContext('2d');
  let stars=[], running=false;
  function initStars(){
    c.width=window.innerWidth; c.height=window.innerHeight;
    stars=[];
    for(let i=0;i<400;i++) stars.push({
      x:Math.random(), y:Math.random(),
      r:Math.random()*.6+.1,
      a:Math.random()*.18+.04,
      twinkle:Math.random()*Math.PI*2,
      speed:Math.random()*.02+.005,
    });
  }
  function draw(ts){
    if(!window.__viz.active('sclose')){ running=false; return; }
    running=true;
    const W=c.width, H=c.height;
    ctx.clearRect(0,0,W,H);
    stars.forEach(s=>{
      s.twinkle+=s.speed;
      const alpha=s.a*(0.6+0.4*Math.sin(s.twinkle));
      ctx.beginPath(); ctx.arc(s.x*W,s.y*H,s.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(200,215,245,${alpha.toFixed(3)})`; ctx.fill();
    });
    // A few hero stars with cross diffraction
    [
      {x:.12,y:.18},{x:.88,y:.12},{x:.05,y:.75},
      {x:.92,y:.82},{x:.45,y:.08},{x:.75,y:.92},
    ].forEach(({x,y})=>{
      const bx=x*W, by=y*H, glow=2+Math.sin(ts*.001)*.5;
      ctx.strokeStyle='rgba(220,235,255,.22)'; ctx.lineWidth=.8;
      [[12,0],[0,12]].forEach(([dx,dy])=>{
        ctx.beginPath(); ctx.moveTo(bx-dx,by-dy); ctx.lineTo(bx+dx,by+dy); ctx.stroke();
      });
      ctx.beginPath(); ctx.arc(bx,by,glow,0,Math.PI*2);
      ctx.fillStyle='rgba(220,235,255,.70)'; ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  initStars();
  window.addEventListener('resize', initStars);
  window.__viz.observe(document.getElementById('sClose')||c.parentElement,'sclose','200px');
  function start(){ if(!running && window.__viz.active('sclose')) requestAnimationFrame(draw); }
  window.addEventListener('__vizresume', start);
  start();
})();

/* ═══════════════════════════════════════════════════════
   Cierre — secuencia de alejamiento scroll-driven (scScene)
   radar (Bs.As.) → terminal Sentry → Tierra → vecindario → mota de polvo
   ═══════════════════════════════════════════════════════ */
(function(){
  const sec  = document.getElementById('sClose');
  const cv   = document.getElementById('scScene');
  if(!sec || !cv) return;
  const ctx  = cv.getContext('2d');
  const beats = [
    document.getElementById('scBeat0'),
    document.getElementById('scBeatDef'),
    document.getElementById('scBeat1')
  ];
  const dots  = [0,1,2].map(i=>document.getElementById('scDot'+i));
  const eyes  = document.getElementById('scEyes');
  const N = 2;          // shots del canvas (vecindario → mota de polvo)
  const NB = beats.length;  // beats de texto (vecindario → defensa → mota)
  let prog = 0, progT = 0, running = false;

  function resize(){ cv.width = window.innerWidth; cv.height = window.innerHeight; }
  function rr(x,y,w,h,r){ ctx.beginPath(); if(ctx.roundRect){ ctx.roundRect(x,y,w,h,r); } else {
    ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); } }

  // ── SHOT 0: radar (callback de la s7) ──
  function shotRadar(cx,cy,sc,a,t){
    const M=Math.min(cv.width,cv.height), R=M*0.34, pulse=0.5+0.5*Math.sin(t*0.0022);
    ctx.save(); ctx.globalAlpha=a; ctx.translate(cx,cy); ctx.scale(sc,sc);
    let g=ctx.createRadialGradient(0,0,0,0,0,R*1.25);
    g.addColorStop(0,'rgba(255,120,20,.16)');g.addColorStop(.6,'rgba(200,60,5,.05)');g.addColorStop(1,'rgba(180,40,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*1.25,0,7);ctx.fill();
    g=ctx.createRadialGradient(0,0,0,0,0,R);
    g.addColorStop(0,'rgba(255,230,150,.5)');g.addColorStop(.3,'rgba(255,110,25,.5)');g.addColorStop(.7,'rgba(220,40,10,.3)');g.addColorStop(1,'rgba(150,10,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.fill();
    [1,0.66,0.4,0.2].forEach(fr=>{ ctx.strokeStyle='rgba(255,170,60,'+(0.35*fr+0.15).toFixed(2)+')'; ctx.lineWidth=1.1; ctx.beginPath();ctx.arc(0,0,R*fr,0,7);ctx.stroke(); });
    ctx.strokeStyle='rgba(255,150,50,.12)'; ctx.lineWidth=1;
    for(let ang=0;ang<360;ang+=30){ const rd=ang*Math.PI/180; ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(rd)*R,Math.sin(rd)*R);ctx.stroke(); }
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,3+pulse*2,0,7);ctx.fill();
    ctx.restore();
  }

  // ── SHOT 1: monitor Sentry (reprise compacto de la terminal) ──
  function shotMonitor(cx,cy,sc,a,t){
    const M=Math.min(cv.width,cv.height), Wm=M*0.66, Hm=Wm*0.6;
    ctx.save(); ctx.globalAlpha=a; ctx.translate(cx,cy); ctx.scale(sc,sc);
    // pie del monitor
    ctx.fillStyle='#0a1322'; ctx.beginPath(); ctx.moveTo(-Wm*0.10,Hm*0.5); ctx.lineTo(Wm*0.10,Hm*0.5); ctx.lineTo(Wm*0.16,Hm*0.62); ctx.lineTo(-Wm*0.16,Hm*0.62); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#13203a'; rr(-Wm*0.24,Hm*0.62,Wm*0.48,Hm*0.05,3); ctx.fill();
    // bezel
    ctx.fillStyle='#0b1320'; ctx.strokeStyle='rgba(0,200,255,.25)'; ctx.lineWidth=1.5;
    rr(-Wm/2,-Hm/2,Wm,Hm,8); ctx.fill(); ctx.stroke();
    // pantalla
    const px=-Wm/2+Wm*0.045, py=-Hm/2+Hm*0.06, pw=Wm*0.91, ph=Hm*0.88;
    let g=ctx.createLinearGradient(0,py,0,py+ph); g.addColorStop(0,'#021018'); g.addColorStop(1,'#01070d');
    ctx.fillStyle=g; ctx.strokeStyle='rgba(0,200,255,.4)'; ctx.lineWidth=1; rr(px,py,pw,ph,4); ctx.fill(); ctx.stroke();
    ctx.save(); rr(px,py,pw,ph,4); ctx.clip();
    // top bar
    ctx.fillStyle='#fc3d21'; ctx.beginPath(); ctx.arc(px+pw*0.07,py+ph*0.13,Wm*0.012,0,7); ctx.fill();
    ctx.fillStyle='#0b3d91'; ctx.beginPath(); ctx.arc(px+pw*0.07,py+ph*0.13,Wm*0.008,0,7); ctx.fill();
    ctx.fillStyle='rgba(143,214,255,.85)'; ctx.font='600 '+(Wm*0.026)+'px "Space Mono",monospace'; ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText('NASA · SENTRY SYSTEM', px+pw*0.12, py+ph*0.13);
    ctx.strokeStyle='rgba(0,200,255,.18)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(px+pw*0.06,py+ph*0.24); ctx.lineTo(px+pw*0.94,py+ph*0.24); ctx.stroke();
    // big %
    ctx.fillStyle='#00e87a'; ctx.font='700 '+(Wm*0.13)+'px "Space Mono",monospace'; ctx.textBaseline='alphabetic';
    ctx.shadowColor='rgba(0,232,122,.45)'; ctx.shadowBlur=Wm*0.04;
    ctx.fillText('0.057%', px+pw*0.07, py+ph*0.52);
    ctx.shadowBlur=0;
    ctx.fillStyle='rgba(127,208,168,.9)'; ctx.font=(Wm*0.028)+'px "Space Mono",monospace';
    ctx.fillText('≈ 1 entre 1.750 · Bennu', px+pw*0.07, py+ph*0.64);
    ctx.fillStyle='rgba(0,200,255,.6)'; ctx.font=(Wm*0.024)+'px "Space Mono",monospace';
    ctx.fillText('ANÁLISIS COMPLETO ◉', px+pw*0.07, py+ph*0.80);
    // mini órbita girando
    const oxc=px+pw*0.82, oyc=py+ph*0.62, oR=Wm*0.08;
    ctx.strokeStyle='rgba(0,200,255,.3)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.ellipse(oxc,oyc,oR,oR*0.5,0,0,7); ctx.stroke();
    ctx.fillStyle='#8fd6ff'; ctx.beginPath(); ctx.arc(oxc,oyc,2.2,0,7); ctx.fill();
    const oa=t*0.0014; ctx.fillStyle='#ff7a30'; ctx.beginPath(); ctx.arc(oxc+Math.cos(oa)*oR,oyc+Math.sin(oa)*oR*0.5,2,0,7); ctx.fill();
    // scanlines
    ctx.fillStyle='rgba(0,0,0,.16)'; for(let yy=py;yy<py+ph;yy+=3){ ctx.fillRect(px,yy,pw,1); }
    ctx.restore();
    ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    ctx.restore();
  }

  function drawGlobe(R){
    // océano (disco teal — estética radar)
    let g=ctx.createRadialGradient(-R*0.3,-R*0.35,R*0.1,0,0,R*1.1);
    g.addColorStop(0,'#0a2236');g.addColorStop(.55,'#06182a');g.addColorStop(1,'#03101c');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.fill();
    ctx.save();ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.clip();
    // tierra (siluetas teal apenas más claras)
    ctx.fillStyle='rgba(20,46,60,.7)';
    [[-.18,-.05,.42,.3],[.30,.2,.4,.5],[-.5,.42,.28,.22],[.5,-.32,.24,.28]].forEach(b=>{ ctx.beginPath(); ctx.ellipse(b[0]*R,b[1]*R,b[2]*R,b[3]*R,0,0,7); ctx.fill(); });
    // retícula
    ctx.strokeStyle='rgba(95,205,215,.18)';ctx.lineWidth=0.8;
    for(let i=1;i<=2;i++){ ctx.beginPath(); ctx.ellipse(0,0,R*0.97,R*0.33*i,0,0,7); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0,0,R*0.4,R*0.97,0,0,7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,-R);ctx.lineTo(0,R); ctx.stroke();
    // sombra esférica (terminador)
    let sg=ctx.createRadialGradient(-R*0.3,-R*0.35,R*0.12,R*0.2,R*0.2,R*1.5);
    sg.addColorStop(0,'rgba(2,8,16,0)');sg.addColorStop(1,'rgba(1,5,11,.6)');
    ctx.fillStyle=sg;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.fill();
    ctx.restore();
    // atmósfera cyan + borde
    ctx.strokeStyle='rgba(120,225,235,.4)';ctx.lineWidth=1.1;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.stroke();
  }

  // ── SHOT 2: la Tierra ──
  function shotEarth(cx,cy,sc,a,t){
    const M=Math.min(cv.width,cv.height), R=M*0.28;
    ctx.save(); ctx.globalAlpha=a; ctx.translate(cx,cy); ctx.scale(sc,sc);
    let g=ctx.createRadialGradient(0,0,R*0.92,0,0,R*1.4);
    g.addColorStop(0,'rgba(90,170,235,.35)');g.addColorStop(1,'rgba(90,170,235,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*1.4,0,7);ctx.fill();
    drawGlobe(R);
    ctx.restore();
  }

  // ── SHOT 3: el vecindario (Tierra + objetos catalogados) ──
  function shotNeighborhood(cx,cy,sc,a,t){
    const M=Math.min(cv.width,cv.height), R=M*0.075;
    ctx.save(); ctx.globalAlpha=a; ctx.translate(cx,cy); ctx.scale(sc,sc);
    ctx.strokeStyle='rgba(120,160,220,.12)'; ctx.lineWidth=1;
    for(let i=1;i<=3;i++){ ctx.save(); ctx.rotate(t*0.00003*i + i*1.2); ctx.beginPath(); ctx.ellipse(0,0,R*(3.4+i*1.7),R*(1.8+i*1.0),0,0,7); ctx.stroke(); ctx.restore(); }
    for(let i=0;i<78;i++){ const ang=i*2.39996+t*0.00009; const rad=R*(2.4+(i%13)*0.62); const x=Math.cos(ang)*rad*1.5; const y=Math.sin(ang)*rad*0.82; const cyy=(i%5===0); ctx.fillStyle=cyy?'rgba(120,210,220,'+(0.3+(i%6)*0.05).toFixed(2)+')':'rgba(165,185,215,'+(0.22+(i%7)*0.05).toFixed(2)+')'; ctx.beginPath(); ctx.arc(x,y,cyy?1.4:1.1,0,7); ctx.fill(); }
    drawGlobe(R);
    ctx.restore();
  }

  // ── SHOT 4: la mota de polvo (pale blue dot) ──
  function shotDot(cx,cy,sc,a,t){
    ctx.save(); ctx.globalAlpha=a; ctx.translate(cx,cy); ctx.scale(sc,sc);
    let g=ctx.createLinearGradient(-60,-300,60,300);
    g.addColorStop(0,'rgba(140,160,200,0)');g.addColorStop(.5,'rgba(160,180,220,.10)');g.addColorStop(1,'rgba(140,160,200,0)');
    ctx.fillStyle=g; ctx.save(); ctx.rotate(0.32); ctx.fillRect(-34,-320,68,640); ctx.restore();
    g=ctx.createRadialGradient(0,0,0,0,0,6);
    g.addColorStop(0,'rgba(195,216,255,.95)');g.addColorStop(1,'rgba(120,150,210,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,6,0,7);ctx.fill();
    ctx.fillStyle='#cfe0ff';ctx.beginPath();ctx.arc(0,0,1.9,0,7);ctx.fill();
    ctx.restore();
  }

  const SHOTS=[shotNeighborhood,shotDot];

  function render(){
    const W=cv.width, H=cv.height, cx=W/2, cy=H/2;
    const t = window.prefersReducedMotion ? 0 : performance.now();
    ctx.clearRect(0,0,W,H);
    // El canvas sostiene el "vecindario" durante beat0 y la pantalla de defensa;
    // recin hace crossfade a la "mota de polvo" en el beat final (prog 0.667→1.0).
    const FINAL_START = (NB-1)/NB;                 // 0.6667
    const cf = prog<=FINAL_START ? 0 : (prog-FINAL_START)/(1-FINAL_START);
    SHOTS[0](cx,cy, 1 - cf*0.18, 1 - cf, t);        // vecindario: encoge + desvanece
    if(cf>0) SHOTS[1](cx,cy, 1.14 - cf*0.14, cf, t); // mota: entra desde un poco más grande
  }

  function loop(){
    if(!window.__viz.active('sclose')){ running=false; return; }
    running=true;
    const k = window.prefersReducedMotion ? 1 : 0.16;
    prog += (progT-prog)*k;
    render();
    requestAnimationFrame(loop);
  }

  function onScroll(){
    const r = sec.getBoundingClientRect();
    const travel = sec.offsetHeight - window.innerHeight;
    progT = travel<=0 ? 0 : Math.max(0, Math.min(1, -r.top/travel));
    // Cambio de texto sobre NB beats (vecindario → defensa → mota)
    const phase = progT*NB;
    const step  = Math.min(NB-1, Math.floor(phase));
    const f     = phase - Math.floor(phase);
    const tStep = (f>0.78 && step<NB-1) ? step+1 : step;
    beats.forEach((b,i)=>{ if(b) b.classList.toggle('visible', i===tStep); });
    dots.forEach((d,i)=>{ if(d) d.classList.toggle('active', i===tStep); });
    if(eyes) eyes.classList.toggle('revealed', tStep===NB-1);
  }

  resize();
  window.addEventListener('resize', ()=>{ resize(); render(); });
  let _st=false;
  window.addEventListener('scroll', ()=>{ if(!_st){ _st=true; requestAnimationFrame(()=>{ _st=false; onScroll(); }); } }, {passive:true});
  onScroll(); prog=progT; render();
  function start(){ if(!running && window.__viz.active('sclose')) requestAnimationFrame(loop); }
  window.addEventListener('__vizresume', start);
  start();
})();

/* ═══════════════════════════════════════════════════════
   Cierre interactivo — "Ya no son anónimos" (beat final, scOrbits)
   Tierra + órbitas con los 5 asteroides reales, clickeables. Reusa el
   starfield de #sCloseBg como fondo. Aparece sólo en el beat final: su
   opacidad sigue el MISMO crossfade del cierre (prog 0.667→1.0), y a la vez
   atenúa la "mota de polvo" (#scScene) para tomar el centro. Los pointer-events
   se habilitan recién cuando el crossfade supera 60% (no roba clicks antes).
   ═══════════════════════════════════════════════════════ */
(function(){
  const sec   = document.getElementById('sClose');
  const cv    = document.getElementById('scOrbits');
  const scene = document.getElementById('scScene');
  if(!sec || !cv) return;
  const oc = cv.getContext('2d');
  const chipsEl   = document.getElementById('scChips');
  const cardEl    = document.getElementById('scCard');
  const progEl    = document.getElementById('scProgress');
  const hintEl    = document.getElementById('scHint');
  const exploreEl = document.getElementById('scExplore');

  // Datos reales, fichas ancladas a lo aprendido en el scroll (obeliscos / Burj / Catedral / simulación s7)
  const AST = [
    {id:'apophis', name:'Apophis',  d:340,  rgb:'232,56,32',  pass:'13 abr 2029',  passKm:'38.011 km',     fact:'Mide unos 5 Obeliscos de alto. Es exactamente el tamaño que simulamos cayendo sobre Buenos Aires: borraría el AMBA completo. En 2029 pasará a 38.011 km —más cerca que los satélites geoestacionarios—, pero no impactará: lo sabemos con certeza.'},
    {id:'1990mu',  name:'1990 MU',  d:1405, rgb:'240,180,41', pass:'recurrente',   passKm:'cruza la órbita', fact:'Con 1,4 km ya supera al Burj Khalifa: entra en la categoría civilizatoria. Un impacto suyo significaría invierno de años y hambrunas globales. Cruza la órbita de la Tierra de forma periódica, así que no lo perdemos de vista.'},
    {id:'phaethon',name:'Phaethon', d:1768, rgb:'74,200,160', pass:'cada 1,4 años',passKm:'0,14 UA',        fact:'Unos 26 Obeliscos apilados. Es el origen de la lluvia de meteoros Gemínidas que vemos cada diciembre: ya nos deja su polvo todos los años. En tamaño completo equivaldría a millones de bombas de Hiroshima.'},
    {id:'florence',name:'Florence', d:2030, rgb:'77,184,232', pass:'01 sep 2017',  passKm:'7,0 mill. km',   fact:'Más de 2 Burj Khalifa de diámetro. En 2017 pasó a 7 millones de km y descubrimos que tiene dos lunas propias. Un impacto de este tamaño sería el evento más destructivo de la historia humana.'},
    {id:'alinda',  name:'Alinda',   d:2288, rgb:'155,127,232',pass:'2025 · 2087',  passKm:'resonancia 3:1', fact:'El más grande de los cinco: unos 34 Obeliscos, casi la altura del Cerro Catedral entero. Está en resonancia 3:1 con Júpiter, cuya gravedad moldea su órbita lentamente. Hoy lo seguimos con décadas de anticipación.'},
  ];
  const fmt = n => n.toLocaleString('es-AR');

  let W=0,H=0,DPR=1,cx=0,cy=0,orbs=[],t=0;
  let selected=null, hovered=null, prog=0, cf=0, running=false;
  let celebT=-99, celebrated=false;
  const seen=new Set();

  function layout(){
    DPR=Math.min(2,window.devicePixelRatio||1);
    W=window.innerWidth; H=window.innerHeight;
    cv.width=W*DPR; cv.height=H*DPR;
    oc.setTransform(DPR,0,0,DPR,0,0);
    cx=W*0.5; cy=H*0.46;
    const base=Math.min(W,H);
    orbs = AST.map((a,i)=>{
      const prev = orbs[i];
      return Object.assign({}, a, {
        rx: base*(0.18+i*0.072), ry: base*(0.10+i*0.05),
        rot:(i*37)*Math.PI/180,
        ang: prev?prev.ang:Math.random()*Math.PI*2,
        sp:(0.10-i*0.012), _x:prev?prev._x:0, _y:prev?prev._y:0
      });
    });
  }
  function earth(){
    let g=oc.createRadialGradient(cx,cy,0,cx,cy,68);
    g.addColorStop(0,'rgba(70,150,255,.9)'); g.addColorStop(.45,'rgba(30,90,200,.5)'); g.addColorStop(1,'rgba(10,40,110,0)');
    oc.fillStyle=g; oc.beginPath(); oc.arc(cx,cy,68,0,7); oc.fill();
    g=oc.createRadialGradient(cx-7,cy-7,2,cx,cy,22);
    g.addColorStop(0,'rgba(120,205,255,.95)'); g.addColorStop(.5,'rgba(40,110,205,.92)'); g.addColorStop(1,'rgba(8,55,135,.92)');
    oc.fillStyle=g; oc.beginPath(); oc.arc(cx,cy,22,0,7); oc.fill();
  }
  function draw(){
    oc.clearRect(0,0,W,H);
    if(cf<=0.001) return;            // fuera del beat final no se dibuja nada
    earth();
    // celebración: pulso brillante en las 5 órbitas al completar el set (~1.6s)
    const cel = celebrated ? Math.max(0, 1-(t-celebT)/1.6) : 0;
    let i=0;
    for(const o of orbs){
      const sel=selected===o.id, hov=hovered===o.id;
      // latido sutil de los asteroides aún no descubiertos → invita a tocarlos
      const unseen = !seen.has(o.id);
      const pulse = unseen ? (0.5+0.5*Math.sin(t*2.4 + i*1.3)) : 0;
      oc.save(); oc.translate(cx,cy); oc.rotate(o.rot);
      oc.beginPath(); oc.ellipse(0,0,o.rx,o.ry,0,0,7);
      oc.strokeStyle = sel?'rgba('+o.rgb+',.55)':'rgba('+o.rgb+','+(0.14 + cel*0.5 + pulse*0.08).toFixed(3)+')';
      oc.lineWidth = sel?1.6:(1 + cel*1.2); oc.stroke(); oc.restore();
      o.ang += o.sp*0.016*(sel?0.35:1);
      const px = cx + Math.cos(o.ang)*o.rx*Math.cos(o.rot) - Math.sin(o.ang)*o.ry*Math.sin(o.rot);
      const py = cy + Math.cos(o.ang)*o.rx*Math.sin(o.rot) + Math.sin(o.ang)*o.ry*Math.cos(o.rot);
      o._x=px; o._y=py;
      const R = (sel?7:hov?6:4.2) + pulse*1.5 + cel*2.5;
      if(sel||hov||pulse>0||cel>0){ oc.fillStyle='rgba('+o.rgb+','+(0.22*Math.max(sel||hov?1:0, pulse*0.7, cel)).toFixed(3)+')'; oc.beginPath(); oc.arc(px,py,R*3.2,0,7); oc.fill(); }
      oc.fillStyle='rgb('+o.rgb+')'; oc.shadowColor='rgba('+o.rgb+',.9)'; oc.shadowBlur=(sel?16:hov?12:7) + pulse*5 + cel*12;
      oc.beginPath(); oc.arc(px,py,R,0,7); oc.fill(); oc.shadowBlur=0;
      if(sel){ oc.font='600 12px "Space Grotesk",sans-serif'; oc.fillStyle='rgb('+o.rgb+')'; oc.textAlign='left'; oc.fillText(o.name, px+12, py+4); }
      i++;
    }
  }
  function loop(){
    if(!window.__viz || !window.__viz.active('sclose')){ running=false; return; }
    running=true;
    t += window.prefersReducedMotion ? 0 : 0.016;
    draw();
    requestAnimationFrame(loop);
  }

  function pick(mx,my){
    let best=null,bd=26;
    for(const o of orbs){ const dd=Math.hypot(o._x-mx,o._y-my); if(dd<bd){bd=dd;best=o.id;} }
    return best;
  }
  cv.addEventListener('pointermove',e=>{
    if(cf<0.6){ hovered=null; return; }
    const r=cv.getBoundingClientRect(); hovered=pick(e.clientX-r.left,e.clientY-r.top);
    cv.style.cursor = hovered?'pointer':'default';
  });
  cv.addEventListener('pointerdown',e=>{
    if(cf<0.6) return;
    const r=cv.getBoundingClientRect(); const id=pick(e.clientX-r.left,e.clientY-r.top);
    if(id) select(id);
  });

  function renderChips(){
    if(!chipsEl) return;
    chipsEl.innerHTML = AST.map(a=>
      '<button class="sc-chip'+(selected===a.id?' on':'')+'" data-id="'+a.id+'" style="'+(selected===a.id?'border-color:rgb('+a.rgb+');color:rgb('+a.rgb+')':'')+'">'
      +'<span class="sc-chip-dot" style="color:rgb('+a.rgb+')"></span>'+a.name+(seen.has(a.id)?' ✓':'')+'</button>'
    ).join('');
    chipsEl.querySelectorAll('.sc-chip').forEach(b=>b.onclick=()=>select(b.dataset.id));
  }
  function select(id){
    selected=id; seen.add(id);
    const a=AST.find(x=>x.id===id);
    if(cardEl) cardEl.innerHTML =
      '<div class="sc-card-name" style="color:rgb('+a.rgb+')">● '+a.name+'</div>'
      +'<div class="sc-card-num" style="color:rgb('+a.rgb+')">'+fmt(a.d)+'<small>metros de diámetro</small></div>'
      +'<div class="sc-card-meta"><div><span class="k">Aproximación</span><span class="v">'+a.pass+'</span></div>'
      +'<div><span class="k">Distancia</span><span class="v">'+a.passKm+'</span></div></div>'
      +'<div class="sc-card-fact">'+a.fact+'</div>';
    // recompensa al completar los 5: pulso brillante en las órbitas + texto celebratorio
    if(seen.size===AST.length && !celebrated){ celebrated=true; celebT=t; }
    if(progEl){
      progEl.innerHTML = (seen.size===AST.length)
        ? 'Los conocés a <b>los 5</b>. Antes eran un Cisne Negro; ahora cada uno tiene nombre y órbita.'
        : 'Conocés a <b>'+seen.size+' de '+AST.length+'</b> · seguí explorando el cielo.';
      progEl.classList.toggle('done', seen.size===AST.length);
    }
    if(hintEl) hintEl.style.opacity='0';
    renderChips();
  }

  function onScroll(){
    const r=sec.getBoundingClientRect();
    const travel=sec.offsetHeight-window.innerHeight;
    prog = travel<=0?0:Math.max(0,Math.min(1,-r.top/travel));
    const FINAL_START=2/3;
    let v = prog<=FINAL_START?0:(prog-FINAL_START)/(1-FINAL_START);
    cf = v<0?0:v>1?1:v;
    const e = cf*cf*(3-2*cf);                       // smoothstep
    cv.style.opacity = e.toFixed(3);
    if(exploreEl) exploreEl.style.opacity = e.toFixed(3);
    if(scene) scene.style.opacity = (1-cf*0.92).toFixed(3); // atenúa la mota de polvo
    const on = cf>0.6;
    cv.style.pointerEvents = on?'auto':'none';
    if(exploreEl) exploreEl.style.pointerEvents = on?'auto':'none';
    if(hintEl) hintEl.style.opacity = (on && seen.size<=1)?'':'0';
  }

  layout();
  renderChips();
  selected='apophis'; seen.add('apophis'); select('apophis');
  seen.clear(); seen.add('apophis');
  if(progEl) progEl.innerHTML='Conocés a <b>1 de '+AST.length+'</b> · seguí explorando el cielo.';
  renderChips();
  onScroll();
  window.addEventListener('resize', ()=>{ layout(); draw(); });
  let _so=false;
  window.addEventListener('scroll', ()=>{ if(!_so){ _so=true; requestAnimationFrame(()=>{ _so=false; onScroll(); }); } }, {passive:true});
  function start(){ if(!running && window.__viz && window.__viz.active('sclose')) requestAnimationFrame(loop); }
  window.addEventListener('__vizresume', start);
  start();
})();

/* ═══════════════════════════════════════════════════════
   Puente — zoom-out a la Tierra (entre la explosión y el monitor)
   radar (Bs.As.) → la Tierra · "el mundo entero" · "¿estamos protegidos?"
   Al final hace fade-out para revelar el monitor (Sentry) debajo.
   ═══════════════════════════════════════════════════════ */
(function(){
  const sec    = document.getElementById('sBridge');
  const cv     = document.getElementById('sBridgeScene');
  const sticky = document.getElementById('sBridgeSticky');
  if(!sec || !cv) return;
  const ctx = cv.getContext('2d');
  const beats = [0,1,2].map(i=>document.getElementById('sBrBeat'+i));
  const dots  = [0,1,2].map(i=>document.getElementById('sBrDot'+i));
  const cta   = document.getElementById('sBrCta');
  const N = 3;
  const DEG = Math.PI/180, Re = 6371, THREAT_KM = 1500; // 1.500 km: radio real con el que termina la s7
  let prog = 0, progT = 0, running = false, stars = [], sweep = 0, lastTs = 0;

  /* ── Centro de proyección ortográfica = CABA (queda fijo en el centro de pantalla) ── */
  // Centro de proyección: arranca en el encuadre final de la s7 y paneamos hasta CABA
  const C_START = [-65, -39.5];      // centro con el que termina la s7 (Argentina + Patagonia)
  const C_END   = [-58.45, -34.61];  // CABA (queda al centro cuando se abre el globo)
  let VA, EAST, NORTH;
  function setCenter(lon,lat){
    const la=lat*DEG, lo=lon*DEG;
    VA   =[Math.cos(la)*Math.cos(lo),Math.cos(la)*Math.sin(lo),Math.sin(la)];
    EAST =[-Math.sin(lo),Math.cos(lo),0];
    NORTH=[-Math.sin(la)*Math.cos(lo),-Math.sin(la)*Math.sin(lo),Math.cos(la)];
  }
  function lerp(a,b,t){ return a+(b-a)*t; }
  setCenter(C_START[0],C_START[1]);
  function v3(lon,lat){ const la=lat*DEG,lo=lon*DEG; return [Math.cos(la)*Math.cos(lo),Math.cos(la)*Math.sin(lo),Math.sin(la)]; }
  function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
  function proj(p,R,cx,cy){ return [cx+R*dot(p,EAST), cy-R*dot(p,NORTH)]; }
  function projLL(lon,lat,R,cx,cy){ return proj(v3(lon,lat),R,cx,cy); }
  function easeInOut(t){ return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2; }

  /* ── Contornos reales simplificados (Natural Earth 110m), recortados al hemisferio visible ── */
  const SAM = [[-77,8],[-72,11],[-64,10],[-62,8],[-52,5],[-50,0],[-44,-2],[-38,-5],[-35,-8],[-39,-13],[-39,-18],[-41,-22],[-48,-25],[-48,-28],[-54,-34],[-58,-35],[-62,-40],[-65,-45],[-68,-50],[-69,-52],[-66,-55],[-71,-54],[-74,-50],[-75,-45],[-73,-37],[-71,-30],[-70,-23],[-70,-18],[-76,-14],[-81,-6],[-80,-2],[-78,1],[-79,5],[-77,8]];
  const NAM = [[-166,60],[-156,71],[-130,70],[-110,69],[-95,70],[-82,73],[-78,67],[-64,60],[-56,52],[-60,46],[-67,44],[-70,41],[-74,39],[-76,35],[-81,30],[-80,25],[-84,30],[-89,29],[-94,26],[-97,25],[-97,20],[-92,18],[-88,16],[-84,10],[-78,8],[-83,12],[-87,13],[-92,16],[-96,16],[-105,20],[-110,23],[-113,30],[-117,33],[-122,37],[-124,43],[-125,48],[-132,53],[-141,59],[-153,57],[-166,60]];
  const GRL = [[-45,60],[-43,64],[-31,68],[-22,70],[-19,76],[-25,79],[-38,83],[-50,82],[-58,76],[-54,71],[-50,66],[-45,60]];
  const AFR = [[-17,15],[-16,21],[-9,31],[0,36],[10,37],[20,33],[25,32],[34,31],[43,12],[51,12],[42,-1],[40,-10],[35,-20],[26,-34],[18,-34],[12,-17],[9,-1],[5,4],[-4,5],[-12,8],[-16,12],[-17,15]];
  const EUR = [[-9,37],[-9,43],[-1,43],[3,42],[7,44],[5,51],[-2,49],[-6,48],[-9,43],[-9,37]];
  const ANT = [[-80,-72],[-70,-69],[-63,-66],[-58,-63],[-57,-71],[-45,-74],[-25,-73],[-10,-71],[10,-70],[28,-71],[-80,-74],[-80,-72]];
  /* Argentina detallada (de la s7) — patria destacada */
  const ARG = [[-66.2,-22.0],[-64.96,-22.08],[-64.38,-22.80],[-63.99,-21.99],[-62.85,-22.03],[-61.93,-22.99],[-60.85,-23.88],[-60.03,-24.03],[-58.81,-24.77],[-57.78,-25.16],[-57.63,-25.60],[-58.35,-26.18],[-57.61,-27.40],[-56.49,-27.55],[-55.70,-27.39],[-54.79,-26.62],[-54.11,-25.74],[-53.63,-26.25],[-53.85,-27.0],[-54.49,-27.47],[-55.16,-27.88],[-56.29,-28.85],[-57.63,-30.22],[-57.87,-31.02],[-58.14,-32.04],[-58.13,-33.04],[-58.40,-33.90],[-58.46,-34.43],[-57.36,-35.97],[-56.74,-36.41],[-57.50,-38.00],[-59.80,-38.90],[-62.34,-38.83],[-62.40,-40.00],[-62.99,-40.85],[-64.00,-40.80],[-63.77,-42.00],[-64.90,-42.50],[-65.50,-45.00],[-67.00,-45.90],[-65.70,-47.00],[-66.50,-48.50],[-67.60,-49.80],[-68.80,-50.60],[-69.00,-50.95],[-68.40,-52.30],[-70.00,-52.00],[-72.00,-51.00],[-73.40,-49.30],[-72.50,-47.00],[-71.90,-45.00],[-71.50,-43.00],[-71.70,-41.00],[-71.40,-39.00],[-70.90,-37.00],[-70.40,-36.00],[-69.80,-34.50],[-70.00,-33.00],[-69.90,-31.00],[-68.40,-27.00],[-68.60,-25.00],[-67.20,-24.00],[-66.30,-23.00],[-66.20,-22.00]];
  const CABA = [-58.45, -34.61];
  const LAND = [
    {pts:SAM, fill:'rgba(13,32,46,.95)', stroke:'rgba(80,200,215,.5)',  lw:1.1},
    {pts:NAM, fill:'rgba(11,28,42,.92)', stroke:'rgba(80,200,215,.45)', lw:1.0},
    {pts:GRL, fill:'rgba(11,28,42,.92)', stroke:'rgba(80,200,215,.4)',  lw:1.0},
    {pts:AFR, fill:'rgba(11,28,42,.92)', stroke:'rgba(80,200,215,.45)', lw:1.0},
    {pts:EUR, fill:'rgba(11,28,42,.92)', stroke:'rgba(80,200,215,.4)',  lw:1.0},
    {pts:ANT, fill:'rgba(14,30,40,.85)', stroke:'rgba(90,200,215,.35)', lw:1.0}
  ];

  function resize(){
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    stars = [];
    for(let i=0;i<260;i++) stars.push({ x:Math.random(), y:Math.random(), r:Math.random()*.7+.2, a:Math.random()*.5+.15, tw:Math.random()*6.28, sp:Math.random()*.02+.005 });
  }
  function drawStars(){
    const W=cv.width, H=cv.height;
    stars.forEach(s=>{ if(!window.prefersReducedMotion) s.tw+=s.sp; const al=s.a*(0.55+0.45*Math.sin(s.tw));
      ctx.fillStyle='rgba(190,212,245,'+al.toFixed(3)+')'; ctx.beginPath(); ctx.arc(s.x*W,s.y*H,s.r,0,7); ctx.fill(); });
  }

  /* Continente recortado al hemisferio visible (depth>0): relleno con cortes en el limbo + costa visible */
  function drawLandmass(L,R,cx,cy){
    const arr=L.pts.map(c=>{ const p=v3(c[0],c[1]); return {p,d:dot(p,VA),s:proj(p,R,cx,cy)}; });
    const n=arr.length, fp=[];
    for(let i=0;i<n;i++){
      const a=arr[i], b=arr[(i+1)%n];
      if(a.d>0) fp.push(a.s);
      if((a.d>0)!==(b.d>0)){
        const t=a.d/(a.d-b.d);
        let ip=[a.p[0]+t*(b.p[0]-a.p[0]),a.p[1]+t*(b.p[1]-a.p[1]),a.p[2]+t*(b.p[2]-a.p[2])];
        const len=Math.hypot(ip[0],ip[1],ip[2]); ip=[ip[0]/len,ip[1]/len,ip[2]/len];
        fp.push(proj(ip,R,cx,cy));
      }
    }
    if(fp.length>2){
      ctx.beginPath(); ctx.moveTo(fp[0][0],fp[0][1]);
      for(let i=1;i<fp.length;i++) ctx.lineTo(fp[i][0],fp[i][1]);
      ctx.closePath(); ctx.fillStyle=L.fill; ctx.fill();
    }
    ctx.strokeStyle=L.stroke; ctx.lineWidth=L.lw; ctx.beginPath();
    for(let i=0;i<n;i++){
      const a=arr[i], b=arr[(i+1)%n];
      if(a.d>0&&b.d>0){ ctx.moveTo(a.s[0],a.s[1]); ctx.lineTo(b.s[0],b.s[1]); }
    }
    ctx.stroke();
  }
  function drawArg(R,cx,cy){
    ctx.beginPath();
    ARG.forEach((c,i)=>{ const s=projLL(c[0],c[1],R,cx,cy); if(i) ctx.lineTo(s[0],s[1]); else ctx.moveTo(s[0],s[1]); });
    ctx.closePath();
    ctx.fillStyle='rgba(20,48,62,.7)'; ctx.fill();
    ctx.strokeStyle='rgba(120,225,235,.7)'; ctx.lineWidth=1.4; ctx.stroke();
  }
  function drawGraticule(R,cx,cy,alpha){
    if(alpha<=0.01) return;
    ctx.strokeStyle='rgba(95,205,215,'+(0.11*alpha).toFixed(3)+')'; ctx.lineWidth=1;
    for(let lon=-180;lon<180;lon+=30){
      ctx.beginPath(); let pen=false;
      for(let lat=-80;lat<=80;lat+=3){ const p=v3(lon,lat); if(dot(p,VA)<=0){ pen=false; continue; }
        const s=proj(p,R,cx,cy); if(pen) ctx.lineTo(s[0],s[1]); else { ctx.moveTo(s[0],s[1]); pen=true; } }
      ctx.stroke();
    }
    for(let lat=-60;lat<=60;lat+=30){
      ctx.beginPath(); let pen=false;
      for(let lon=-180;lon<=180;lon+=3){ const p=v3(lon,lat); if(dot(p,VA)<=0){ pen=false; continue; }
        const s=proj(p,R,cx,cy); if(pen) ctx.lineTo(s[0],s[1]); else { ctx.moveTo(s[0],s[1]); pen=true; } }
      ctx.stroke();
    }
  }
  /* Amenaza (explosión): radio real FIJO de 1.500 km → se encoge en pantalla al alejar (tapa siempre la misma área) */
  function drawThreat(cx,cy,R){
    const r = R*Math.sin(THREAT_KM/Re);
    if(r<0.6) return;
    const inner=r*0.34, mid=r*0.64; let g;
    g=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.25);
    g.addColorStop(0,'rgba(255,120,20,.10)');g.addColorStop(.6,'rgba(200,60,5,.05)');g.addColorStop(1,'rgba(180,40,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r*1.25,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,r*.5,cx,cy,r);
    g.addColorStop(0,'rgba(255,150,30,.05)');g.addColorStop(.6,'rgba(255,110,20,.16)');g.addColorStop(.92,'rgba(255,70,10,.22)');g.addColorStop(1,'rgba(220,40,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,mid*.3,cx,cy,mid);
    g.addColorStop(0,'rgba(255,120,10,.06)');g.addColorStop(.5,'rgba(255,90,10,.28)');g.addColorStop(.85,'rgba(230,40,5,.32)');g.addColorStop(1,'rgba(180,10,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,mid,0,7);ctx.fill();
    g=ctx.createRadialGradient(cx,cy,0,cx,cy,inner);
    g.addColorStop(0,'rgba(255,235,160,.9)');g.addColorStop(.35,'rgba(255,110,25,.85)');g.addColorStop(1,'rgba(150,8,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,inner,0,7);ctx.fill();
    ctx.strokeStyle='rgba(255,140,40,.55)';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.stroke();
  }
  function drawRings(cx,cy,R,diag,alpha){
    if(alpha<=0.01) return;
    ctx.font='9px "Space Mono",monospace'; ctx.textAlign='left';
    [500,1000,2000,3000].forEach(km=>{
      const r=R*Math.sin(km/Re);
      if(r<26||r>diag*0.95) return;
      ctx.strokeStyle='rgba(95,205,215,'+(0.16*alpha).toFixed(3)+')'; ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.stroke();
      ctx.fillStyle='rgba(120,210,220,'+(0.4*alpha).toFixed(2)+')';
      ctx.fillText(km+' km', cx+4, cy-r+12);
    });
  }

  function render(){
    const W=cv.width, H=cv.height, diag=Math.hypot(W,H);

    // El zoom-out arranca DESPUÉS del crossfade desde la s7 (prog 0.20) — durante el
    // crossfade (0→0.20) el puente muestra el MISMO encuadre que el frame final sostenido
    // de la s7 (Argentina+Patagonia, span 38°), para que el cambio de canvas sea invisible.
    // Completa la Tierra entera a prog 0.80 y la SOSTIENE hasta 1.0 (pantalla del botón).
    const e = easeInOut(Math.max(0, Math.min(1, (prog - 0.20) / 0.60)));
    // Radio del globo: arranca como termina la s7 (span ~38°) → encoge hasta caber entero.
    // Desktop: escala 1.53·H ⇒ explosión 1.53·sin(1500/6371)·H = 0.357·H (== s7 desktop).
    // Mobile: la s7 dibuja en drawH=0.62·H ⇒ su explosión es 0.62×; igualamos la escala inicial.
    const startScale = (window.innerWidth<=600) ? (1.53*0.62) : 1.53;
    const R = H * Math.exp( (1-e)*Math.log(startScale) + e*Math.log(0.42) );
    const globeVisible = R < H*1.05;
    const ringAlpha = Math.max(0, Math.min(1, (R/H - 0.55)/0.7));
    // Paneo: arranca en el encuadre de la s7 → CABA al centro (durante la primera parte del zoom).
    const pe = easeInOut(Math.max(0, Math.min(1, (prog - 0.20) / 0.30)));
    setCenter(lerp(C_START[0],C_END[0],pe), lerp(C_START[1],C_END[1],pe));
    // Centro en pantalla: la s7 desplaza el radar a la izquierda por su panel derecho (300px en
    // desktop, 0 en mobile) y lo ubica verticalmente al centro del área de dibujo. Arrancamos con
    // el MISMO offset y paneamos al centro real a medida que se abre el globo (match con la s7).
    const panelW = (window.innerWidth<=600) ? 0 : 300;
    const cx = W/2 - (panelW/2)*(1-pe);
    const cy = (window.innerWidth<=600) ? (0.31*H + (0.5*H - 0.31*H)*pe) : H/2;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#04060f'; ctx.fillRect(0,0,W,H);
    drawStars();

    const _cb = projLL(CABA[0],CABA[1],R,cx,cy); const ix=_cb[0], iy=_cb[1];

    // Atmósfera (glow exterior del limbo)
    if(R < H*0.9){
      let ag=ctx.createRadialGradient(cx,cy,R*0.93,cx,cy,R*1.32);
      ag.addColorStop(0,'rgba(95,210,220,0)'); ag.addColorStop(0.55,'rgba(95,210,220,.16)'); ag.addColorStop(1,'rgba(95,210,220,0)');
      ctx.fillStyle=ag; ctx.beginPath(); ctx.arc(cx,cy,R*1.32,0,7); ctx.fill();
    }

    // Disco océano + clip al globo
    ctx.save();
    ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.clip();
    let og=ctx.createRadialGradient(cx-R*0.3,cy-R*0.35,R*0.1,cx,cy,R*1.15);
    og.addColorStop(0,'#06182a'); og.addColorStop(.6,'#04101d'); og.addColorStop(1,'#02080f');
    ctx.fillStyle=og; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.fill();

    drawGraticule(R,cx,cy, globeVisible?1:0.5);
    LAND.forEach(L=>drawLandmass(L,R,cx,cy));
    drawArg(R,cx,cy);
    drawRings(ix,iy,R,diag,ringAlpha);
    drawThreat(ix,iy,R);

    // Barrido radar (se desvanece al alejar)
    if(ringAlpha>0.02 && !window.prefersReducedMotion){
      ctx.save(); ctx.translate(ix,iy);
      for(let i=0;i<40;i++){ const aa=sweep-i*0.03; const al=(1-i/40)*0.14*ringAlpha; ctx.strokeStyle='rgba(120,235,240,'+al.toFixed(3)+')'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(aa)*R*0.98,Math.sin(aa)*R*0.98); ctx.stroke(); }
      ctx.strokeStyle='rgba(160,255,255,'+(0.5*ringAlpha).toFixed(3)+')'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(sweep)*R*0.98,Math.sin(sweep)*R*0.98); ctx.stroke();
      ctx.restore();
    }

    // Ground zero (CABA)
    ctx.strokeStyle='rgba(255,150,50,.5)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(ix-8,iy);ctx.lineTo(ix+8,iy);ctx.moveTo(ix,iy-8);ctx.lineTo(ix,iy+8);ctx.stroke();
    ctx.fillStyle='#ff7a30';ctx.beginPath();ctx.arc(ix,iy,3.2,0,7);ctx.fill();
    if(ringAlpha>0.25){
      ctx.font='bold 9.5px "Space Mono",monospace';ctx.fillStyle='rgba(255,180,120,'+ringAlpha.toFixed(2)+')';ctx.textAlign='left';
      ctx.fillText('CABA · GROUND ZERO', ix+9, iy+15);
    }
    ctx.restore(); // fin clip

    // Sombra esférica (terminador) + borde del planeta
    if(globeVisible){
      ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.clip();
      let sg=ctx.createRadialGradient(cx-R*0.32,cy-R*0.36,R*0.1,cx,cy,R*1.25);
      sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(.7,'rgba(2,6,12,.18)'); sg.addColorStop(1,'rgba(1,4,9,.62)');
      ctx.fillStyle=sg; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.fill();
      ctx.restore();
      ctx.strokeStyle='rgba(120,225,235,.4)'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.stroke();
    }

    // Viñeta + scanlines (continuidad con s7)
    let vg=ctx.createRadialGradient(cx,cy,H*0.25,cx,cy,diag*0.62);
    vg.addColorStop(0,'rgba(3,10,18,0)');vg.addColorStop(1,'rgba(2,6,12,.72)');
    ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='rgba(0,0,0,.10)';
    for(let y=0;y<H;y+=3){ ctx.fillRect(0,y,W,1); }
  }

  function loop(ts){
    if(!window.__viz.active('sbridge')){ running=false; return; }
    running=true;
    const dt=lastTs?ts-lastTs:16; lastTs=ts;
    const k = window.prefersReducedMotion ? 1 : 0.16;
    prog += (progT-prog)*k;
    if(!window.prefersReducedMotion) sweep += dt*0.0012;
    render();
    requestAnimationFrame(loop);
  }

  function onScroll(){
    const r = sec.getBoundingClientRect();
    const travel = sec.offsetHeight - window.innerHeight;
    progT = travel<=0 ? 0 : Math.max(0, Math.min(1, -r.top/travel));
    // Crossfade de entrada: el puente se funde sobre el frame final sostenido de la s7
    // (mismo encuadre) → la transición de canvas es invisible y es UN SOLO scroll.
    if(sticky){
      const cf = Math.max(0, Math.min(1, progT/0.20));
      sticky.style.opacity = (cf*cf*(3-2*cf)).toFixed(3);
    }
    // Beats: ninguno durante el crossfade (progT<0.20, manda el texto de la s7);
    // luego acompañan el zoom-out hasta la Tierra entera.
    let tStep = -1;
    if(progT >= 0.20 && progT < 0.46) tStep = 0;
    else if(progT >= 0.46 && progT < 0.72) tStep = 1;
    else if(progT >= 0.72) tStep = 2;
    beats.forEach((b,i)=>{ if(b) b.classList.toggle('visible', i===tStep); });
    dots.forEach((d,i)=>{ if(d) d.classList.toggle('active', i===tStep); });
    // El botón aparece sólo con la Tierra entera ya formada y sostenida.
    if(cta) cta.classList.toggle('show', progT >= 0.86);
  }

  resize();
  window.addEventListener('resize', ()=>{ resize(); render(); });
  let _bst=false;
  window.addEventListener('scroll', ()=>{ if(!_bst){ _bst=true; requestAnimationFrame(()=>{ _bst=false; onScroll(); }); } }, {passive:true});
  onScroll(); prog=progT; render();
  // CTA "Arrancar con la simulación" → lleva (scroll suave) a la terminal Sentry
  if(cta){
    cta.addEventListener('click', function(){
      // Opción 2 · overlay: la terminal Sentry se monta encima de esta misma
      // pantalla (sin scroll) y se ensambla holográficamente. Al "continuar",
      // se alinea con su sección para el crossfade al cierre.
      if(window.__sentry){ window.__sentry.openOverlay(); }
    });
  }
  window.__viz.observe(sticky, 'sbridge', '200px');
  function start(){ if(!running && window.__viz.active('sbridge')) requestAnimationFrame(loop); }
  window.addEventListener('__vizresume', start);
  start();
})();

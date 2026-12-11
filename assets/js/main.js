/* ==========================================================================
   Dounia Uitvaartzorg — main.js
   Uitsluitend interactie. JavaScript maakt geen HTML-elementen aan:
   het werkt met elementen die al in de pagina staan.
   1. Jaartal in de footer
   2. Afspraakbericht samenstellen (WhatsApp / e-mail)
   3. Gloed: WebGL-shader met Mediterraan licht door linnen
   ========================================================================== */

const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const saveData = navigator.connection?.saveData === true;

/* ---------- 1. Jaartal ----------
   De generator zet het bouwjaar in de HTML; dit houdt het actueel zonder herbouw.
   Alleen schrijven als het afwijkt, dus meestal geen enkele DOM-wijziging. */
const year = String(new Date().getFullYear());
document.querySelectorAll('[data-year]').forEach((el) => { if (el.textContent !== year) el.textContent = year; });

/* ---------- 2. Afspraakbericht ---------- */
const PHONE_WA = '31638587068';
const EMAIL = 'info@douniauitvaartzorg.nl';

function buildMessage(form) {
  const data = new FormData(form);
  const reden = data.get('reden') || 'Ik wil graag een afspraak maken';
  const moment = data.get('moment');
  const vorm = data.get('vorm');
  const naam = (data.get('naam') || '').toString().trim();
  const bericht = (data.get('bericht') || '').toString().trim();
  const urgent = reden.startsWith('Er is iemand');

  const lines = ['Goedendag Dounia,', '', `${reden}.`];
  if (urgent) {
    lines.push('Wilt u mij zo snel mogelijk terugbellen?');
  } else {
    if (moment) lines.push(moment === 'zo snel mogelijk' ? 'Het liefst zo snel mogelijk.' : `Het schikt mij het best ${moment}.`);
    if (vorm === 'bij mij thuis' && !reden.includes('offerte')) lines.push('Ik spreek graag bij mij thuis af.');
    if (vorm === 'telefonisch' && !reden.includes('offerte')) lines.push('Een telefonisch gesprek heeft mijn voorkeur.');
  }
  if (bericht) lines.push('', bericht);
  lines.push('', 'Met vriendelijke groet,', naam || '');

  const subject = urgent ? 'Er is iemand overleden' : reden.replace(/^Ik (wil graag|heb) /, '').replace(/^\w/, (c) => c.toUpperCase());
  return { text: lines.join('\n').trim(), subject };
}

document.querySelectorAll('[data-composer]').forEach((form) => {
  const wa = form.querySelector('[data-send="wa"]');
  const mail = form.querySelector('[data-send="mail"]');
  const update = () => {
    const { text, subject } = buildMessage(form);
    if (wa) wa.href = `https://wa.me/${PHONE_WA}?text=${encodeURIComponent(text)}`;
    if (mail) mail.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => { e.preventDefault(); wa?.click(); });
  update();
});

/* ---------- 3. Gloed (WebGL) ---------- */
const VERT = `
attribute vec2 a;
void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

/* Warm licht dat traag door linnen beweegt: domeinvervormde ruis,
   koraal- en abrikooslicht en fijne olijfgouden zijdedraden,
   een knipoog naar de sierlijn in het logo. */
const FRAG = `
precision mediump float;
uniform vec2  u_res;
uniform float u_time;
uniform vec2  u_ptr;
uniform float u_hero;
uniform float u_scroll;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++){ v += a * noise(p); p = r * p * 2.02 + 3.1; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = u_time * 0.035;

  /* Domeinvervorming */
  vec2 q = vec2(fbm(p * 1.4 + vec2(0.0, t)), fbm(p * 1.4 + vec2(5.2, -t)));
  vec2 r = vec2(fbm(p * 1.6 + 2.2 * q + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.6 + 2.2 * q + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm(p * 1.2 + 2.6 * r);

  vec3 linen   = vec3(0.984, 0.957, 0.925);
  vec3 sand    = vec3(0.953, 0.905, 0.851);
  vec3 apricot = vec3(0.985, 0.812, 0.690);
  vec3 coral   = vec3(0.940, 0.520, 0.395);
  vec3 olive   = vec3(0.700, 0.580, 0.360);

  vec3 col = mix(linen, sand, smoothstep(0.0, 1.0, 1.0 - uv.y) * 0.65);

  /* Lichtpoelen: vooral rechtsboven, weg van de tekst */
  vec2 ptr = vec2(u_ptr.x * aspect, u_ptr.y);
  vec2 anchor = vec2(aspect * 0.86, 0.80);
  float dA = length(p - anchor);
  float dP = length(p - ptr);
  float pool = smoothstep(0.95, 0.0, dA) * (0.55 + 0.6 * f);
  pool += smoothstep(0.55, 0.0, dP) * 0.35 * u_hero;
  col = mix(col, apricot, clamp(pool * 0.85, 0.0, 0.8));
  col = mix(col, coral, clamp(pow(pool * f * 1.35, 2.2), 0.0, 0.42 + 0.12 * u_hero));

  /* Zachte warme wolk linksonder */
  float low = smoothstep(0.9, 0.0, length(p - vec2(0.05 * aspect, -0.05))) * (0.4 + 0.6 * q.x);
  col = mix(col, apricot, low * 0.45);

  /* Zijdedraden in olijfgoud */
  float threads = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float y = 0.25 + 0.22 * fi + 0.10 * sin(p.x * (1.3 + fi * 0.35) + t * (3.0 + fi) + r.x * 2.4);
    float w = 0.0009 + 0.0007 * fi;
    threads += smoothstep(w * 2.2, 0.0, abs(uv.y - y)) * (0.35 + 0.65 * smoothstep(0.2, 0.9, uv.x));
  }
  col = mix(col, olive, clamp(threads, 0.0, 1.0) * (0.28 + 0.12 * u_hero));

  /* Bij scrollen trekt het licht zich terug */
  col = mix(col, linen, clamp(u_scroll, 0.0, 1.0) * 0.5);

  /* Korrel tegen kleurbanden */
  col += (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.018;

  gl_FragColor = vec4(col, 1.0);
}`;

function startGlow(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) return;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U('u_res'), uTime = U('u_time'), uPtr = U('u_ptr'), uHero = U('u_hero'), uScroll = U('u_scroll');
  const isHero = canvas.dataset.glow === 'hero';
  gl.uniform1f(uHero, isHero ? 1 : 0);

  /* Lage resolutie is genoeg voor zacht licht: snel en zuinig */
  const weak = (navigator.hardwareConcurrency || 4) <= 4 || matchMedia('(max-width: 40rem)').matches;
  const scale = Math.min(window.devicePixelRatio || 1, 1.5) * (weak ? 0.32 : 0.5);
  let cssH = 1;
  const resize = (entry) => {
    const box = entry?.contentRect ?? { width: canvas.clientWidth, height: canvas.clientHeight };
    cssH = Math.max(1, box.height);
    const w = Math.max(1, Math.round(box.width * scale));
    const h = Math.max(1, Math.round(box.height * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h);
  };
  new ResizeObserver(([e]) => { resize(e); if (!running) draw(performance.now()); }).observe(canvas);
  resize();

  const ptr = { x: 0.82, y: 0.78, tx: 0.82, ty: 0.78 };
  const host = canvas.parentElement;
  host.addEventListener('pointermove', (e) => {
    ptr.tx = e.offsetX / Math.max(1, host.clientWidth);
    ptr.ty = 1 - e.offsetY / Math.max(1, cssH);
  }, { passive: true });

  let running = false, visible = true, raf = 0, last = 0;
  const t0 = performance.now() - Math.random() * 60000;

  function draw(now) {
    const t = (now - t0) / 1000;
    if (!matchMedia('(hover: hover)').matches) { ptr.tx = 0.75 + Math.sin(t * 0.15) * 0.12; ptr.ty = 0.7 + Math.cos(t * 0.11) * 0.1; }
    ptr.x += (ptr.tx - ptr.x) * 0.04; ptr.y += (ptr.ty - ptr.y) * 0.04;
    const scrolled = Math.min(1, Math.max(0, window.scrollY / cssH));   /* gloed staat altijd bovenaan de pagina */
    gl.uniform1f(uTime, t);
    gl.uniform2f(uPtr, ptr.x, ptr.y);
    gl.uniform1f(uScroll, scrolled);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < (weak ? 50 : 33)) return;   /* 20–30 fps is ruim voldoende voor traag licht */
    last = now;
    draw(now);
  }
  const play = () => { if (running || prefersReducedMotion.matches || !visible || document.hidden) return; running = true; raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  prefersReducedMotion.addEventListener('change', () => { stop(); draw(performance.now()); play(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); canvas.removeAttribute('data-ready'); });

  draw(performance.now());
  requestAnimationFrame(() => canvas.setAttribute('data-ready', ''));
  play();
}

/* De shader start pas bij de eerste interactie (scrollen, aanraken, muis, toets).
   Tot dat moment toont de pagina de CSS-achtergrond in dezelfde kleuren;
   zo blijft het laden licht en vlot, ook op eenvoudige telefoons. */
if (!saveData) {
  const canvases = document.querySelectorAll('canvas.glow');
  const WAKE = ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart', 'wheel'];
  let started = false;
  const wake = () => {
    if (started) return;
    started = true;
    WAKE.forEach((t) => removeEventListener(t, wake));
    requestAnimationFrame(() => canvases.forEach(startGlow));
  };
  if (canvases.length) WAKE.forEach((t) => addEventListener(t, wake, { passive: true }));
}

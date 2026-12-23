// The hill as a cut block of ground: trees on top, roots on the open faces.
import * as T from '../vendor/three.js';
import { cutStrength, decay, regrow, BRUSH } from '../core/roots.js';
import { LIKELY } from '../core/hill.js';
import { riskOver, calm, animate } from './util.js';
import { PALETTES, mixPalette } from './palettes.js';

const SOIL = [58, 41, 31], ROCK = [26, 19, 16], SUN = new T.Vector3(-0.5, 0.75, 0.42).normalize();
const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch { return false; } }

export class HillScene {
  constructor(host, hill, { osm, slides, deep = 160, view = {}, zoom = true, label = 'Hillside', season = 'summer' } = {}) {
    Object.assign(this, { host, hill, osm, slides, tool: 'look', brush: 40, dirty: true, clock: 0, pal: PALETTES[season], wet: 0 });
    const n = hill.n, e = hill.edge, m = this.m = n - 2 * e; this.half = m * hill.cell / 2;
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.canvas = r.domElement; this.canvas.setAttribute('aria-label', label); this.canvas.setAttribute('role', 'img'); host.append(this.canvas);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(view.fov || 32, 1, 10, 9000);
    let lo = 1e9, hi = -1e9; for (let y = e; y < n - e; y++) for (let x = e; x < n - e; x++) { const v = hill.z[y * n + x]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    this.lo = lo; this.hi = hi; this.deep = deep;
    this.buildGround(); this.buildSides(); this.buildTrees(); this.buildHouses(); this.buildPins(); this.buildRing(); this.buildRain(); this.tint();
    const c = this.controls = new T.OrbitControls(this.camera, this.canvas); c.enableDamping = !calm(); c.dampingFactor = 0.12; c.maxPolarAngle = 1.5; c.minDistance = 250; c.maxDistance = 3200; c.enableZoom = zoom; c.enablePan = zoom;
    c.addEventListener('change', () => { this.dirty = true; });
    if (!zoom) c.enabled = false; this.canvas.style.touchAction = zoom ? 'none' : 'pan-y';
    this.home(view); this.setTool('look');
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    this.bind(); const loop = t => { this.raf = requestAnimationFrame(loop); this.frame(t); }; this.raf = requestAnimationFrame(loop);
  }
  // Look from the lowest side, so the slope faces the visitor.
  home({ side, turn = 0.32, lift = 0.42, dist = 1.75, aim = 0.35, shift = 0 } = {}) {
    const { hill, half } = this, n = hill.n, e = hill.edge, mean = [0, 0, 0, 0];
    for (let i = e; i < n - e; i++) { mean[0] += hill.z[(n - e - 1) * n + i]; mean[1] += hill.z[i * n + n - e - 1]; mean[2] += hill.z[e * n + i]; mean[3] += hill.z[i * n + e]; }
    const s = side ?? mean.indexOf(Math.min(...mean)), a = s * Math.PI / 2 + turn, d = half * 2 * dist;
    this.controls.target.set(0, (this.hi - this.lo) * aim, 0); this.shift = shift;
    this.camera.position.set(Math.sin(a) * Math.cos(lift) * d, Math.sin(lift) * d + this.controls.target.y, Math.cos(a) * Math.cos(lift) * d); this.camera.lookAt(this.controls.target); this.controls.update(); this.frameShift(); this.dirty = true;
  }
  frameShift() { const w = this.host.clientWidth, h = this.host.clientHeight; if (this.shift && w && h) { this.camera.setViewOffset(w, h, w * this.shift[0], h * this.shift[1], w, h); this.camera.updateProjectionMatrix(); } }
  h(x, y) { return this.hill.z[(y + this.hill.edge) * this.hill.n + x + this.hill.edge] - this.lo; }
  idx(x, y) { return (y + this.hill.edge) * this.hill.n + x + this.hill.edge; }
  px(x) { return (x + 0.5) * this.hill.cell - this.half; }

  buildGround() {
    const { m } = this, pos = new Float32Array(m * m * 3), col = this.col = new Uint8Array(m * m * 3), idx = new Uint32Array((m - 1) * (m - 1) * 6); this.base = new Uint8Array(m * m * 3); this.light = new Float32Array(m * m);
    const road = new Uint8Array(m * m);
    for (const r of this.osm?.roads || []) for (let k = 1; k < r.line.length; k++) { const [a, b] = [r.line[k - 1], r.line[k]], s = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1; for (let q = 0; q <= s; q++) { const x = Math.floor(a[0] + (b[0] - a[0]) * q / s) - this.hill.edge, y = Math.floor(a[1] + (b[1] - a[1]) * q / s) - this.hill.edge; if (x >= 0 && y >= 0 && x < m && y < m) road[y * m + x] = 1; } }
    let k = 0; this.road = road;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      const i = y * m + x; pos.set([this.px(x), this.h(x, y), this.px(y)], i * 3);
      const gx = (this.h(Math.min(m - 1, x + 1), y) - this.h(Math.max(0, x - 1), y)) / (2 * this.hill.cell), gz = (this.h(x, Math.min(m - 1, y + 1)) - this.h(x, Math.max(0, y - 1))) / (2 * this.hill.cell);
      this.light[i] = Math.max(0, (-gx * SUN.x + SUN.y - gz * SUN.z) / Math.hypot(gx, 1, gz));
      if (x < m - 1 && y < m - 1) { idx.set([i, i + m, i + 1, i + 1, i + m, i + m + 1], k); k += 6; }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('tint', this.colA = new T.BufferAttribute(col, 3, true)); g.setAttribute('lit', new T.BufferAttribute(this.light, 1));
    // Flat inks like a screen-printed poster: light falls in steps, contours every 20 metres, distance fades to the sky.
    this.groundMat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uShade: { value: new T.Vector3() }, uHaze: { value: new T.Vector3() }, uFar: { value: new T.Vector2(1500, 4200) }, uLines: { value: 1 } },
      vertexShader: 'attribute vec3 tint;attribute float lit;varying vec3 vC;varying float vL,vY,vD;void main(){vC=tint;vL=lit;vY=position.y;vec4 e=modelViewMatrix*vec4(position,1.);vD=-e.z;gl_Position=projectionMatrix*e;}',
      fragmentShader: `uniform vec3 uShade,uHaze;uniform vec2 uFar;uniform float uLines;varying vec3 vC;varying float vL,vY,vD;void main(){
        float k=clamp((vL-.25)/.7,0.,1.)*4.; k=(floor(k)+smoothstep(.42,.58,fract(k)))/4.; vec3 c=vC*mix(uShade,vec3(1.04),k);
        float h=vY/20., d=abs(fract(h-.5)-.5)/max(fwidth(h),1e-4); c*=1.-.2*uLines*(1.-smoothstep(.5,1.5,d));
        gl_FragColor=vec4(mix(c,uHaze,clamp((vD-uFar.x)/(uFar.y-uFar.x),0.,1.)*.55),1.);}` });
    this.ground = new T.Mesh(g, this.groundMat); this.renderer.outputColorSpace = 'srgb-linear'; this.scene.add(this.ground);
  }
  // Repaint for a season. Everything the palette touches goes through here.
  tint(pal = this.pal) {
    this.pal = pal; const { m, base } = this;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = y * m + x, n = Math.sin(x * .21 + Math.sin(y * .17) * 2) * Math.sin(y * .19 + Math.sin(x * .13) * 2), f = Math.min(1, Math.max(0, n * 2 + .3)), r = this.road[i]; for (let q = 0; q < 3; q++) base[i * 3 + q] = r ? pal.road[q] : pal.ground[q] + (pal.grass[q] - pal.ground[q]) * f; }
    const v = (u, c) => u.value.set(c[0] / 255, c[1] / 255, c[2] / 255), t = this.treeMat.uniforms;
    v(this.groundMat.uniforms.uShade, pal.shade); v(this.groundMat.uniforms.uHaze, pal.haze); v(t.uHaze, pal.haze); v(t.uDark, pal.fir[0]); v(t.uMid, pal.fir[1]); v(t.uLite, pal.fir[2]); v(t.uSprout, pal.sprout); t.uSnow.value = pal.snow;
    this.sides.material.color.setRGB(pal.soil[0] / 58, pal.soil[1] / 41, pal.soil[2] / 31); this.dirty = true;
  }
  // Rain or snow across the whole view. It costs nothing until `wet` is above zero.
  buildRain() {
    const N = 1400, g = new T.InstancedBufferGeometry(), at = new Float32Array(N * 3); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < N * 3; i++) at[i] = hash(i + .5); g.setAttribute('at', new T.InstancedBufferAttribute(at, 3)); g.instanceCount = 0;
    this.rainMat = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uRatio: { value: 1.6 } },
      vertexShader: 'attribute vec3 at;uniform float uT,uRatio;varying float vA;void main(){float z=.5+at.z;float y=fract(at.y-uT*(.55+.5*at.z))*2.5-1.25;float x=at.x*2.5-1.25;vec2 p=vec2(position.x*.0009*z,position.y*.085*z);p.x+=p.y*.16/uRatio;vA=(.16+.4*at.z)*(1.-position.y*.8);gl_Position=vec4(x+y*.12/uRatio+p.x,y+p.y,0.,1.);}',
      fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(.86,.93,1.,vA);}' });
    this.rainMesh = new T.Mesh(g, this.rainMat); this.rainMesh.frustumCulled = false; this.rainMesh.renderOrder = 20; this.scene.add(this.rainMesh);
  }
  rainfall(w) { this.wet = calm() ? 0 : w; this.rainMesh.geometry.instanceCount = Math.round(1400 * Math.min(1, w)); this.dirty = true; }
  edges() { const m = this.m, l = m - 1; return [[i => [i, l], 0, 1], [i => [l, l - i], 1, 0], [i => [l - i, 0], 0, -1], [i => [0, i], -1, 0]]; }
  buildSides() {
    const m = this.m, pos = [], col = [], idx = [], BAND = 30; const rp = [], ra = [], rc = [], ri = []; this.edgeTrees = [];
    for (const [at, nx, nz] of this.edges()) {
      for (let i = 0; i < m; i++) {
        const [x, y] = at(i), X = this.px(x), Z = this.px(y), H = this.h(x, y), b = pos.length / 3, w = hash(i * 7 + nx * 31 + nz * 57) * 5;
        [[H, SOIL.map(v => v * 1.25)], [H - BAND * 0.45 - w, SOIL], [H - BAND - w, ROCK.map(v => v * 1.18)], [-this.deep, ROCK]].forEach(([Y, c]) => { pos.push(X, Y, Z); col.push(...c.map(v => v / 255)); });
        if (i < m - 1) for (let q = 0; q < 3; q++) idx.push(b + q, b + q + 1, b + q + 4, b + q + 4, b + q + 1, b + q + 5);
        // roots of the trees standing on this edge
        const tree = i % 2 === 0 && hash(i * 3 + nx * 11 + nz * 23) < this.hill.canopy[this.idx(x, y)];
        if (tree) this.rootFan(rp, ra, rc, ri, [X + nx * 1.5, H, Z + nz * 1.5], [nz, -nx], this.edgeTrees.length, i + nx * 1000 + nz * 3000), this.edgeTrees.push(this.idx(x, y));
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
    this.sides = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); this.scene.add(this.sides);
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(rp), 3)); rg.setAttribute('along', new T.BufferAttribute(new Float32Array(ra), 2));
    this.rootTree = rc; this.rootState = new T.BufferAttribute(new Float32Array(rc.length), 1); rg.setAttribute('gone', this.rootState); rg.setIndex(ri);
    this.rootMat = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: { uOld: { value: 1 }, uNew: { value: 0 } },
      vertexShader: 'attribute vec2 along;attribute float gone;varying vec2 vA;varying float vG;void main(){vA=along;vG=gone;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uOld,uNew;varying vec2 vA;varying float vG;void main(){
        float cut=step(.5,vG); vec3 live=vec3(.95,.89,.76), dead=vec3(.45,.33,.25), young=vec3(.80,.90,.42); vec3 c; float show;
        if(vA.y<.5){ show=mix(1.,uOld,cut); c=mix(live,mix(dead,live,uOld),cut); } else { show=cut*uNew; c=young; }
        if(vA.x>show) discard; gl_FragColor=vec4(c,smoothstep(0.,.12,show-vA.x+.04)); }` });
    this.scene.add(this.rootMesh = new T.Mesh(rg, this.rootMat));
  }
  // Flat tapering strands in the plane of the open face. Drawn far deeper than life so they can be seen.
  rootFan(P, A, C, I, o, dir, id, seed) {
    let s = seed; const R = () => hash(s += 1.37);
    const strand = (u, v, ang, len, wid, a0, gen, kind) => {
      const seg = 5; let pu = u, pv = v, pa = a0; const start = P.length / 3;
      for (let q = 0; q <= seg; q++) {
        const f = q / seg, w = wid * (1 - 0.8 * f), al = a0 + (1 - a0) * f * (gen ? 1 : 0.85), nu = -Math.sin(ang), nv = Math.cos(ang);
        for (const sgn of [-1, 1]) { const U = pu + nu * w * sgn, V = pv + nv * w * sgn; P.push(o[0] + dir[0] * U, o[1] + V, o[2] + dir[1] * U); A.push(al, kind); C.push(id); }
        if (q < seg) { const b = start + q * 2; I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
        ang += (R() - 0.5) * 0.7; const goal = -Math.PI / 2; ang += (goal - ang) * 0.12; pu += Math.cos(ang) * len / seg; pv += Math.sin(ang) * len / seg; pa = al;
        if (!gen && q > 0 && q < seg && R() < 0.85) strand(pu, pv, ang + (R() < .5 ? -1 : 1) * (0.5 + R() * .5), len * 0.45, w * 0.55, pa, 1, kind);
      }
    };
    for (let k = 0; k < 4; k++) strand(0, 0, -Math.PI * (0.12 + 0.76 * (k + R()) / 4), 17 + R() * 14, 0.75, 0, 0, 0);
    for (let k = 0; k < 3; k++) strand((R() - .5) * 5, 0, -Math.PI * (0.15 + 0.7 * (k + R()) / 3), 12 + R() * 9, 0.6, 0, 0, 1);
  }
  buildTrees() {
    const { m, hill } = this, step = 1.7, spots = [], roof = roofs(this.osm, hill.n);
    for (let v = 0, q = 0; v < m - 1; v += step) for (let u = 0; u < m - 1; u += step, q++) {
      const x = Math.min(m - 1, u + hash(q) * step), y = Math.min(m - 1, v + hash(q + 9e4) * step), i = this.idx(x | 0, y | 0);
      if (hash(q + 5e4) < hill.canopy[i] && !roof.has(i)) spots.push([x, y, i, 0.75 + hash(q + 7e4) * 0.55]);
    }
    const P = [], N = [], I = [], cone = (y0, y1, r, k = 6) => { for (let i = 0; i < k; i++) { const a = i / k * 6.2832, c = (i + 1) / k * 6.2832, b = P.length / 3; P.push(Math.cos(a) * r, y0, Math.sin(a) * r, Math.cos(c) * r, y0, Math.sin(c) * r, 0, y1, 0); for (const tip of [0, 0, 1]) N.push(Math.cos((a + c) / 2), tip, Math.sin((a + c) / 2)); I.push(b, b + 1, b + 2); } };
    cone(2.5, 13, 4.5); cone(8.5, 19, 3.6); cone(14.5, 26, 2.5);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('face', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); g.instanceCount = spots.length;
    const off = new Float32Array(spots.length * 4), st = new Float32Array(spots.length * 3); this.spots = new Int32Array(spots.length);
    spots.forEach(([x, y, i, s], k) => { off.set([this.px(x), hill.z[i] - this.lo - 1, this.px(y), s], k * 4); st.set([0, -10, 0], k * 3); this.spots[k] = i; });
    g.setAttribute('off', new T.InstancedBufferAttribute(off, 4)); g.setAttribute('st', this.st = new T.InstancedBufferAttribute(st, 3)); const c3 = () => ({ value: new T.Vector3() });
    this.treeMat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uNow: { value: 0 }, uYoung: { value: 0 }, uSun: { value: SUN }, uShow: { value: 1 }, uSnow: { value: 0 }, uDark: c3(), uMid: c3(), uLite: c3(), uSprout: c3(), uHaze: c3(), uFar: { value: new T.Vector2(1500, 4200) } },
      vertexShader: `attribute vec4 off;attribute vec3 st,face;uniform float uNow,uYoung,uShow;uniform vec3 uSun,uDark,uMid,uLite,uSprout;varying vec3 vC;varying float vTip,vD,vHot;
        void main(){ float cut=step(.5,st.x); float f=cut*clamp((uNow-st.y)/.7,0.,1.); float fall=f*f*1.5; vec3 p=position*off.w; p.xz*=mix(1.,.0,smoothstep(.75,1.,f));
          float a=off.w*40.; vec3 q=p; q.y=p.y*cos(fall)-p.x*sin(fall)*cos(a)-p.z*sin(fall)*sin(a); q.x=p.x+p.y*sin(fall)*cos(a); q.z=p.z+p.y*sin(fall)*sin(a);
          if(f>=1.) q=position*off.w*uYoung; q*=uShow; float l=dot(normalize(vec3(face.x,.35,face.z)),uSun), v=fract(off.w*7.);
          vec3 g=l>.62?mix(uMid,uLite,.55+.45*v):l>.12?mix(uDark,uMid,.6+.4*v):uDark*(.86+.2*v); if(f>=1.) g=uSprout*(l>.4?1.12:.82);
          vC=g; vHot=st.z*.85; vTip=face.y; vec4 e=viewMatrix*vec4(off.xyz+q,1.); vD=-e.z; gl_Position=projectionMatrix*e; }`,
      fragmentShader: 'uniform float uSnow;uniform vec3 uHaze;uniform vec2 uFar;varying vec3 vC;varying float vTip,vD,vHot;void main(){vec3 c=mix(vC,vec3(.95,.97,1.),step(1.-uSnow,vTip)*.92);c=mix(c,vec3(.80,.16,.09),vHot);gl_FragColor=vec4(mix(c,uHaze,clamp((vD-uFar.x)/(uFar.y-uFar.x),0.,1.)*.55),1.);}' });
    this.trees = new T.Mesh(g, this.treeMat); this.trees.frustumCulled = false; this.scene.add(this.trees);
  }
  buildHouses() {
    const pos = [], shade = [], own = [], e = this.hill.edge, m = this.m; this.houses = [];
    for (const ring of this.osm?.buildings || []) {
      const p = ring.slice(0, -1).map(([x, y]) => [x - e, y - e]); if (p.length < 3 || p.some(([x, y]) => x < 1 || y < 1 || x >= m - 2 || y >= m - 2)) continue;
      const v = p.map(([x, y]) => [(x) * this.hill.cell - this.half, y * this.hill.cell - this.half]), gy = p.map(([x, y]) => this.h(x | 0, y | 0)), top = Math.max(...gy) + 6, id = this.houses.length;
      const add = (a, s) => { pos.push(...a); shade.push(s); own.push(id); };
      for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], s = 0.62 + 0.25 * Math.abs(b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1), lo = Math.min(...gy) - 3; for (const q of [[a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], top, b[1]], [a[0], lo, a[1]], [b[0], top, b[1]], [a[0], top, a[1]]]) add(q, s); }
      for (const f of T.ShapeUtils.triangulateShape(v.map(q => new T.Vector2(...q)), [])) for (const j of f) add([v[j][0], top, v[j][1]], 1);
      const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; this.houses.push({ cells: houseCells(p, m).map(([x, y]) => this.idx(x, y)), cx, cy });
    }
    if (!pos.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); this.hc = new T.BufferAttribute(new Float32Array(pos.length), 3); g.setAttribute('color', this.hc); this.hs = shade; this.ho = own;
    this.scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); this.paintHouses(new Set());
  }
  paintHouses(hit) { if (!this.hc) return; const a = this.hc.array; for (let i = 0; i < this.ho.length; i++) { const s = this.hs[i], c = hit.has(this.ho[i]) ? [.86, .16, .10] : [1, .97, .9]; a[i * 3] = c[0] * s; a[i * 3 + 1] = c[1] * s; a[i * 3 + 2] = c[2] * s; } this.hc.needsUpdate = true; this.dirty = true; }
  buildPins() {
    if (!this.slides?.length) return; const pos = [], I = [], r = 7, H = 62;
    for (const [sx, sy] of this.slides) { const x = sx - this.hill.edge, y = sy - this.hill.edge, X = x * this.hill.cell - this.half, Z = y * this.hill.cell - this.half, Y = this.h(Math.min(this.m - 1, x | 0), Math.min(this.m - 1, y | 0)); for (const w of [[1.1, 0], [0, 1.1]]) { const b = pos.length / 3; pos.push(X - w[0], Y, Z - w[1], X + w[0], Y, Z + w[1], X + w[0], Y + H, Z + w[1], X - w[0], Y + H, Z - w[1]); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const b = pos.length / 3; pos.push(X, Y + H + r, Z, X, Y + H - r, Z, X + r, Y + H, Z, X - r, Y + H, Z, X, Y + H, Z + r, X, Y + H, Z - r); for (const t of [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]]) I.push(...t.map(q => q + b)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(I);
    this.pins = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x141c40, side: T.DoubleSide })); this.pins.visible = false; this.scene.add(this.pins);
  }
  buildRing() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(64 * 3), 3)); this.ring = new T.LineLoop(g, new T.LineBasicMaterial({ color: 0xffffff, depthTest: false })); this.ring.visible = false; this.ring.frustumCulled = false; this.ring.renderOrder = 9; this.scene.add(this.ring); }
  setRing(at) {
    this.ring.visible = !!at && this.tool !== 'look'; this.dirty = true; if (!at) return; const a = this.ring.geometry.attributes.position;
    for (let i = 0; i < 64; i++) { const x = Math.max(0, Math.min(this.m - 1, at[0] + Math.cos(i / 10.186) * this.brush / this.hill.cell)), y = Math.max(0, Math.min(this.m - 1, at[1] + Math.sin(i / 10.186) * this.brush / this.hill.cell)); a.setXYZ(i, this.px(x), this.h(x | 0, y | 0) + 5, this.px(y)); } a.needsUpdate = true;
  }
  // Walk the view ray over the height grid.
  pick(cx, cy) {
    const b = this.canvas.getBoundingClientRect(), r = this._ray ??= new T.Raycaster(); r.setFromCamera(new T.Vector2((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2), this.camera);
    const o = r.ray.origin, d = r.ray.direction, p = new T.Vector3(); let last = 0;
    const under = t => { p.copy(d).multiplyScalar(t).add(o); const x = (p.x + this.half) / this.hill.cell, y = (p.z + this.half) / this.hill.cell; return x >= 0 && y >= 0 && x < this.m && y < this.m && p.y < this.h(x | 0, y | 0) && p.y > -this.deep ? [x, y] : null; };
    for (let t = 50; t < 6000; t += 8) { if (under(t)) { let a = last, z = t; for (let k = 0; k < 8; k++) { const mid = (a + z) / 2; if (under(mid)) z = mid; else a = mid; } return under(z); } last = t; } return null;
  }
  bind() {
    const c = this.canvas; let on = false, last = null; const signal = (this.abort = new AbortController()).signal;
    const stroke = at => { const from = last || at, d = Math.hypot(at[0] - from[0], at[1] - from[1]), s = Math.max(1, Math.ceil(d / 3)); for (let k = 1; k <= s; k++) this.dab(from[0] + (at[0] - from[0]) * k / s, from[1] + (at[1] - from[1]) * k / s); last = at; this.onpaint?.(false); };
    c.addEventListener('pointerdown', e => { if (this.tool === 'look' || (e.button !== 0)) return; const at = this.pick(e.clientX, e.clientY); if (!at) return; on = true; last = null; c.setPointerCapture(e.pointerId); this.onstart?.(); stroke(at); }, { signal });
    c.addEventListener('pointermove', e => { if (this.tool === 'look') return; const at = this.pick(e.clientX, e.clientY); this.setRing(at); if (on && at) stroke(at); }, { signal });
    const end = () => { if (on) { on = false; this.onpaint?.(true); } }; c.addEventListener('pointerup', end, { signal }); c.addEventListener('pointercancel', end, { signal }); c.addEventListener('pointerleave', () => this.setRing(null), { signal });
  }
  dab(x, y, r = this.brush / this.hill.cell) {
    const v = this.tool === 'cut' ? 1 : 0, now = this.clock;
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < this.m && j < this.m && (i - x) ** 2 + (j - y) ** 2 <= r * r) this.hill.cut[this.idx(i, j)] = v;
  }
  setTool(t) { this.tool = t; const look = t === 'look', c = this.controls; c.mouseButtons = { LEFT: look ? T.MOUSE.ROTATE : null, MIDDLE: T.MOUSE.DOLLY, RIGHT: look ? T.MOUSE.PAN : T.MOUSE.ROTATE }; c.touches = { ONE: look ? T.TOUCH.ROTATE : null, TWO: T.TOUCH.DOLLY_ROTATE }; this.canvas.style.cursor = look ? 'grab' : 'crosshair'; if (look) this.ring.visible = false; }
  // Redraw for year t. `risk` is a full-grid array, `reach` optional path counts.
  show({ t, opt, risk, reach, keep, photo }) {
    const { m, base, col } = this;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = y * m + x, k = this.idx(x, y), o = i * 3; let r = base[o], g = base[o + 1], b = base[o + 2];
      if (photo) { r = photo[i * 4]; g = photo[i * 4 + 1]; b = photo[i * 4 + 2]; }
      if (this.hill.cut[k] && this.hill.canopy[k] > .05 && !photo) { const c = this.pal.felled; r = r * .3 + c[0] * .7; g = g * .3 + c[1] * .7; b = b * .3 + c[2] * .7; }
      if (reach?.[k]) { r = r * .25 + 70; g = g * .25 + 42; b = b * .25 + 34; }
      if (risk) riskOver(risk[k], r, g, b, col, o, 1.04); else { col[o] = r; col[o + 1] = g; col[o + 2] = b; }
      if (keep?.has(k)) { col[o] = 255; col[o + 1] = 214; col[o + 2] = 64; } }
    this.colA.needsUpdate = true;
    const st = this.st.array, now = this.clock;
    for (let k = 0; k < this.spots.length; k++) { const i = this.spots[k], cut = this.hill.cut[i] && !keep?.has(i) ? 1 : 0, o = k * 3; if (cut !== st[o]) { st[o] = cut; st[o + 1] = cut ? now + hash(k) * .25 : -10; } st[o + 2] = risk ? Math.min(1, Math.max(0, risk[i] - .15) * 1.4) : 0; }
    this.st.needsUpdate = true;
    const gone = this.rootState.array; for (let i = 0; i < gone.length; i++) gone[i] = this.hill.cut[this.edgeTrees[this.rootTree[i]]] ? 1 : 0; this.rootState.needsUpdate = true;
    this.rootMat.uniforms.uOld.value = t < 0 ? 1 : decay(opt.sp, t); this.rootMat.uniforms.uNew.value = t < 0 ? 0 : Math.max(opt.replant ? regrow(t - opt.delay, opt.t90) : 0, 0.4 * regrow(t, 11));
    this.treeMat.uniforms.uYoung.value = t <= 0 ? 0 : opt.replant ? 0.95 * regrow(t - opt.delay, 32) + (t > opt.delay ? .06 : 0) : 0; this.dirty = true;
  }
  hits(reach) { const s = new Set(); this.houses.forEach((h, i) => { if (h.cells.some(c => reach[c])) s.add(i); }); return s; }
  showTrees(v) { this.treeMat.uniforms.uShow.value = v ? 1 : 0; this.dirty = true; }
  resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.rainMat.uniforms.uRatio.value = w / h; if (this.shift) this.camera.setViewOffset(w, h, w * this.shift[0], h * this.shift[1], w, h); this.camera.updateProjectionMatrix(); this.dirty = true; }
  settle() { this.clock += 5; this.dirty = true; }
  frame(t) {
    const dt = this.t0 ? Math.min(.1, (t - this.t0) / 1000) : 0; this.t0 = t; this.clock += calm() ? 5 : dt; if (this.wet && calm()) this.rainfall(0); this.controls.update(); let busy = false; const st = this.st.array; if (this._busyUntil === undefined || this.paintedAt !== this.st.version) { this.paintedAt = this.st.version; this._busyUntil = this.clock + 1.2; }
    if (this.clock < this._busyUntil || this.wet > 0) busy = true; this.rainMat.uniforms.uT.value = this.clock; if (!this.dirty && !busy) return; this.dirty = false; this.treeMat.uniforms.uNow.value = this.clock; this.renderer.render(this.scene, this.camera); this.frames = (this.frames || 0) + 1;
  }
  // Swing round so the cut faces the visitor.
  faceCut() {
    const { hill, m } = this; let sx = 0, sy = 0, gx = 0, gy = 0, c = 0;
    for (let y = 1; y < m - 1; y++) for (let x = 1; x < m - 1; x++) if (hill.cut[this.idx(x, y)]) { sx += x; sy += y; gx += this.h(x - 1, y) - this.h(x + 1, y); gy += this.h(x, y - 1) - this.h(x, y + 1); c++; }
    if (!c) return; const a1 = Math.atan2(gx, gy), t1 = new T.Vector3(this.px(sx / c) * .85, this.h(Math.round(sx / c), Math.round(sy / c)) * .6 + 60, this.px(sy / c) * .85), t0 = this.controls.target.clone(), o = this.camera.position.clone().sub(t0), r0 = Math.hypot(o.x, o.z), y0 = o.y, a0 = Math.atan2(o.x, o.z), d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    this.swing?.(); this.swing = animate(1100, k => { const e = k * k * (3 - 2 * k), a = a0 + d * e; this.controls.target.lerpVectors(t0, t1, e); const near = c < 2500 ? .52 : .34, r = r0 * (1 - near * e); this.camera.position.set(Math.sin(a) * r, y0 * (1 - near * .85 * e), Math.cos(a) * r).add(this.controls.target); this.dirty = true; });
  }
  dispose() { this.swing?.(); cancelAnimationFrame(this.raf); this.ro.disconnect(); this.abort.abort(); this.controls.dispose(); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.renderer.dispose(); this.renderer.forceContextLoss?.(); this.canvas.remove(); }
}
// Cells under or right beside a building.
export function roofs(osm, n) { const s = new Set(); for (const r of osm?.buildings || []) for (const [x, y] of houseCells(r, n, 0)) s.add(y * n + x); return s; }
export function houseCells(p, m, pad = 1) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const out = []; for (let y = Math.max(0, Math.floor(y0) - pad); y <= Math.min(m - 1, Math.floor(y1) + pad); y++) for (let x = Math.max(0, Math.floor(x0) - pad); x <= Math.min(m - 1, Math.floor(x1) + pad); x++) out.push([x, y]); return out; }

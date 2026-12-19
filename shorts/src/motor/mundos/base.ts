// Mundo base, como world.ts de la skill: cielo pintado por elevación, nubes planas pintadas, sol único que proyecta
// sombra (luz direccional 0 del sombreado de dos tonos), niebla del color del horizonte, y además estrellas, lluvia
// y nieve. Cada lugar (lugares.ts) añade su geometría en `root`; los personajes van en `cast`.
import * as THREE from 'three';
import { NOINK } from '../skill/ink';
import { CHAR, TONE, untone } from '../skill/shade';
import { cloudHD } from '../skill/paint';
import { CLOUDS, PRESETS, SKIES, type Luz } from '../luz';
import type { Clima } from '../tipos';
import { hh, ponerAgua } from './kit';

/** Aspecto del escenario (no toca a los personajes): luz × mundo, sombras × sombra, saturación × sat */
export const LOOK = { mundo: 0.72, sombra: 0.85, sat: 1.3 };

const SKY_VS = 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FS = `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
  void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
    vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
    c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`;

// lluvia y nieve: puntos en una caja que envuelve a la cámara (mismo método que las brasas de Alejandro)
const WX = { n: 9000, b: 26, h: 14 };
const WX_VS = `
attribute vec4 aSeed; uniform float uT; uniform vec3 uCam; uniform float uPx; uniform float uSnow; varying float vA;
void main() {
  float B = ${WX.b.toFixed(1)}, H = ${WX.h.toFixed(1)};
  vec3 p = position;
  float fall = mix(14.0 + 6.0 * aSeed.x, 0.9 + 0.6 * aSeed.x, uSnow);
  p.y = mod(p.y - uT * fall, H) + uCam.y - H * 0.45;
  p.x += uSnow * sin(uT * (0.7 + aSeed.y) + aSeed.z * 30.0) * 0.5 + (1.0 - uSnow) * uT * 1.2;
  p.z += uSnow * cos(uT * (0.6 + aSeed.z) + aSeed.w * 30.0) * 0.5;
  p.xz = uCam.xz + mod(p.xz - uCam.xz + 0.5 * B, B) - 0.5 * B;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float sz = mix(0.04, mix(0.05, 0.09, aSeed.y), uSnow);
  gl_PointSize = clamp(sz * uPx / max(0.1, -mv.z), 1.5, 40.0);
  vA = smoothstep(0.6, 2.0, -mv.z) * mix(0.7, 0.95, uSnow);
  gl_Position = projectionMatrix * mv;
}`;
const WX_FS = `
uniform float uSnow; varying float vA;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = uSnow > 0.5 ? length(d) * 2.0 : length(vec2(d.x * 4.0, d.y * 1.05)) * 2.0;
  if (r > 1.0) discard;
  vec3 c = uSnow > 0.5 ? vec3(1.0) : vec3(0.78, 0.84, 0.95);
  gl_FragColor = vec4(c, vA * (1.0 - r * r));
}`;

export interface OpcMundo {
  /** interior: sin cielo ni nubes */
  interior?: boolean;
  /** ancho del anillo de nubes */
  nubes?: number;
  /** la niebla de este lugar (si no, la de la luz) */
  niebla?: [number, number];
}

export class Mundo {
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  /** personajes y efectos (los gestiona el motor) */
  readonly cast = new THREE.Group();
  readonly sun = new THREE.DirectionalLight('#fff0d6', 2.6);
  private skyMat: THREE.ShaderMaterial | null = null;
  private sky: THREE.Mesh | null = null;
  private clouds: THREE.Mesh[] = [];
  private cloudPal = '';
  private stars: THREE.Points | null = null;
  private wx: THREE.Points | null = null;
  private wxU = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uPx: { value: 1000 }, uSnow: { value: 0 } };
  private fog = new THREE.Fog('#b8d0ec', 25, 300);
  /** se llama en cada cuadro con el tiempo del mundo (agua, banderas, aspas…) */
  anim: ((t: number) => void)[] = [];

  constructor(readonly opc: OpcMundo = {}) {
    const S = this.scene;
    S.add(this.root, this.cast);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.layers.enable(NOINK); // las tarjetas de personaje (capa NOINK) también proyectan sombra
    S.add(this.sun, this.sun.target);
    if (!opc.interior) {
      this.skyMat = new THREE.ShaderMaterial({
        uniforms: {
          c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
          c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() },
        },
        vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
      });
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), this.skyMat);
      this.sky.renderOrder = -1;
      this.sky.frustumCulled = false;
      this.sky.layers.set(NOINK);
      S.add(this.sky);
      const n = opc.nubes ?? 26;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hh(i, 20);
        const d = 600 + hh(i, 21) * 500;
        const w = 160 + hh(i, 23) * 140;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: new THREE.Color(1.08, 1.08, 1.08) }));
        m.position.set(Math.cos(a) * d, 110 + hh(i, 22) * 260, Math.sin(a) * d);
        m.scale.set(w, w / 2, 1);
        m.layers.set(NOINK);
        m.renderOrder = -0.5;
        this.clouds.push(m);
        S.add(m);
      }
      // estrellas (solo de noche y en el espacio)
      const N = 1400;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const u = hh(i, 40) * 2 - 1;
        const th = hh(i, 41) * Math.PI * 2;
        const y = Math.abs(u) * 0.9 + 0.08;
        const r = Math.sqrt(1 - y * y);
        pos.set([Math.cos(th) * r * 2000, y * 2000, Math.sin(th) * r * 2000], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
      this.stars.layers.set(NOINK);
      this.stars.frustumCulled = false;
      this.stars.visible = false;
      S.add(this.stars);
    }
    // lluvia / nieve
    {
      const N = WX.n;
      const pos = new Float32Array(N * 3);
      const sd = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        pos.set([hh(i, 90) * WX.b, hh(i, 91) * WX.h, hh(i, 92) * WX.b], i * 3);
        sd.set([hh(i, 93), hh(i, 94), hh(i, 95), hh(i, 96)], i * 4);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4));
      const mat = new THREE.ShaderMaterial({ uniforms: this.wxU, transparent: true, depthWrite: false, vertexShader: WX_VS, fragmentShader: WX_FS });
      this.wx = new THREE.Points(geo, mat);
      this.wx.frustumCulled = false;
      this.wx.layers.set(NOINK);
      this.wx.renderOrder = 5;
      this.wx.visible = false;
      const u = this.wxU.uPx;
      this.wx.onBeforeRender = (r, _s, c) => {
        const rt = r.getRenderTarget();
        const h = rt ? rt.height : r.domElement.height;
        u.value = h / (2 * Math.tan(THREE.MathUtils.degToRad((c as THREE.PerspectiveCamera).fov) / 2));
      };
      S.add(this.wx);
    }
  }

  /** Luz, cielo, niebla y clima de un cuadro (los uniformes de la skill son globales: se ponen antes de cada render) */
  aplicar(cam: THREE.PerspectiveCamera, focus: THREE.Vector3, sunDir: THREE.Vector3, luz: Luz, clima: Clima, t: number, flash = 0) {
    const L = PRESETS[luz];
    const k = 1 + flash * 1.4;
    this.sun.color.set(L.sunCol);
    this.sun.intensity = L.sunI;
    const dist = cam.position.distanceTo(focus);
    const R = THREE.MathUtils.clamp(dist * 1.15 + 7, 10, 120);
    this.sun.position.copy(focus).addScaledVector(sunDir, 300);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    const sc = this.sun.shadow.camera;
    sc.left = -R;
    sc.right = R;
    sc.top = R;
    sc.bottom = -R;
    sc.near = 20;
    sc.far = 700;
    sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias;
    this.sun.shadow.normalBias = L.normalBias * (R / 12);
    // LOOK: escenario más hondo y con más color, con los personajes igual de claros (medido en la referencia:
    // brillo mediano 0.40 y saturación 0.375; nosotros 0.59 y 0.33 antes del color final)
    const km = k * LOOK.mundo;
    TONE.uLitCol.value.set(L.lit[0] * km, L.lit[1] * km, L.lit[2] * km);
    TONE.uShadeCol.value.set(L.shade[0] * km * LOOK.sombra, L.shade[1] * km * LOOK.sombra, L.shade[2] * km * LOOK.sombra);
    TONE.uShadeLift.value.set(L.lift[0] * LOOK.mundo, L.lift[1] * LOOK.mundo, L.lift[2] * LOOK.mundo);
    TONE.uLambert.value = L.lambert;
    TONE.uSideK.value = L.sideK;
    TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(luz === 'golden' ? 0.04 : 0, luz === 'golden' ? 0.02 : 0, 0);
    // de noche el color de las cosas se apaga (la hierba se ve azul oscura, como en la referencia), no solo baja la luz
    TONE.uSat.value = 0.9 * LOOK.sat * (luz === 'night' ? 0.5 : 1);
    const kc = Math.min(k, 1.4);
    CHAR.uCharTint.value.set(L.charTint[0] * kc, L.charTint[1] * kc, L.charTint[2] * kc);
    CHAR.uCharShade.value = L.charShade;
    CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad;
    CHAR.uSideTint.value.set(...L.sideTint);
    // cielo pintado
    if (this.sky && this.skyMat) {
      const su = this.skyMat.uniforms;
      const sky = clima === 'niebla' ? { c: [L.fog, L.fog, L.fog, L.fog, L.fog], e: [0, 4, 10, 20, 40] } : SKIES[luz];
      sky.c.forEach((h, i) => untone(h, su['c' + i].value as THREE.Color));
      const e = sky.e.map((d) => THREE.MathUtils.degToRad(d));
      (su.e.value as THREE.Vector4).set(e[1], e[2], e[3], e[4]);
      this.sky.position.copy(cam.position);
      // nubes (paleta de la luz)
      const pal = clima === 'niebla' ? null : CLOUDS[luz];
      const key = pal ? pal.lit + pal.mid : '';
      if (key !== this.cloudPal) {
        this.cloudPal = key;
        this.clouds.forEach((c, i) => {
          const m = c.material as THREE.MeshBasicMaterial;
          if (pal) m.map = cloudHD(i % 4, pal);
          m.needsUpdate = true;
        });
      }
      for (const c of this.clouds) {
        c.visible = !!pal;
        c.quaternion.copy(cam.quaternion);
      }
      if (this.stars) {
        this.stars.visible = luz === 'night' || luz === 'space';
        this.stars.position.copy(cam.position);
      }
    }
    // niebla del color del horizonte
    untone(L.fog, this.fog.color);
    const nb = this.opc.niebla ?? [L.fogNear, L.fogFar];
    this.fog.near = clima === 'niebla' ? 3 : clima === 'lluvia' || clima === 'nieve' ? Math.min(nb[0], 12) : nb[0];
    this.fog.far = clima === 'niebla' ? 38 : clima === 'lluvia' || clima === 'nieve' ? Math.min(nb[1], 140) : nb[1];
    this.scene.fog = luz === 'space' ? null : this.fog;
    this.scene.background = this.sky ? null : this.fog.color;
    // lluvia y nieve alrededor de la cámara
    if (this.wx) {
      this.wx.visible = !this.opc.interior && (clima === 'lluvia' || clima === 'nieve');
      this.wxU.uSnow.value = clima === 'nieve' ? 1 : 0;
      this.wxU.uT.value = t;
      this.wxU.uCam.value.copy(cam.position);
    }
    ponerAgua(luz, t);
    for (const a of this.anim) a(t);
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

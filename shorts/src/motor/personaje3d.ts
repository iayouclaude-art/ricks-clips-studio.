// Personajes 3D de verdad, en vez de las tarjetas planas de la skill (troop.ts / cardshade.ts).
// Mismo diseño que la skill (cabeza de frijol, cuerpo de huevo, extremidades de palito, 3,5 cabezas de alto, medidas de
// BUILD en toon.ts), pero hecho con geometría: la luz del sol y el relleno del entorno los modelan, proyectan y reciben
// sombras, el desenfoque y la oclusión ambiental los tratan como al resto del mundo, y pueden girar en 3D.
// La cara se dibuja con la librería de caras de la skill (faceFront) en una textura que envuelve la cabeza: hablan,
// parpadean y cambian de expresión igual que antes.
import * as THREE from 'three';
import { BUILD, INK, Pen, faceFront, mix, shade, type Build, type Expr, type Outfit } from './skill/toon';
import type { PoseCuadro } from './poses';

const U = 0.00216; // metros por unidad de diseño de la skill (1000 unidades = 2,16 m)
const rad = THREE.MathUtils.degToRad;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- texturas de tela (una sola, compartida)
let ruidoTela: THREE.CanvasTexture | null = null;
function tejido(): THREE.CanvasTexture {
  if (ruidoTela) return ruidoTela;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, 256, 256);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // trama diagonal + motas: relieve fino de tela (va de bumpMap)
  for (let i = 0; i < 9000; i++) {
    const x = r() * 256, y = r() * 256, v = 150 + r() * 105;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1 + r() * 2, 1);
  }
  g.globalAlpha = 0.25;
  g.strokeStyle = '#8a8a8a';
  for (let k = -256; k < 256; k += 4) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 256, 256);
    g.stroke();
  }
  ruidoTela = new THREE.CanvasTexture(c);
  ruidoTela.wrapS = ruidoTela.wrapT = THREE.RepeatWrapping;
  ruidoTela.repeat.set(3, 3);
  return ruidoTela;
}

let entorno: THREE.Texture | null = null;
/** relleno suave del entorno (como una sala con ventanas): da volumen en la cara en sombra; solo a los personajes */
export function fijarEntorno(gl: THREE.WebGLRenderer) {
  if (entorno) return;
  // cielo arriba, suelo cálido abajo, horizonte claro: equirectangular pintado a mano
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#9fb8e6');
  gr.addColorStop(0.45, '#f1eadc');
  gr.addColorStop(0.55, '#d9c6a6');
  gr.addColorStop(1, '#7a6250');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(gl);
  entorno = pm.fromEquirectangular(t).texture;
  pm.dispose();
  t.dispose();
}

const tela = (hex: string, rough = 0.85, map?: THREE.Texture) => {
  const m = new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : hex, map: map ?? null, roughness: rough, metalness: 0, bumpMap: tejido(), bumpScale: 0.6 });
  return m;
};
const liso = (hex: string, rough = 0.55, metal = 0) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });

function sombras(o: THREE.Object3D) {
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

/** perfil de huevo (cuerpo de la skill): radio R, medio alto B, más ancho abajo (egg) */
function huevo(R: number, B: number, egg: number, n = 28): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const th = -Math.PI / 2 + (Math.PI * i) / n;
    const c = Math.cos(th), s = Math.sin(th);
    const r = R * Math.pow(Math.max(c, 0), 0.75) * (1 - egg * s);
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), B + B * s));
  }
  return pts;
}

/** palito con extremos redondos, colgando desde el origen hacia -y */
function palito(r: number, len: number, mat: THREE.Material) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 4, 10);
  g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, mat);
}

interface Brazo { hombro: THREE.Group; codo: THREE.Group }
interface Pierna { cadera: THREE.Group; rodilla: THREE.Group; pie: THREE.Group }

export class Personaje3D {
  readonly root = new THREE.Group();
  private cuerpo = new THREE.Group(); // pivota en la cadera (inclinación, respiración)
  private cabeza = new THREE.Group(); // pivota en la barbilla
  private brazos: Brazo[] = [];
  private piernas: Pierna[] = [];
  private caraCv: HTMLCanvasElement;
  private caraTex: THREE.CanvasTexture;
  private caraKey = '';
  private L: number; // largo de pierna (m)
  private chin: number; // altura de la barbilla sobre la cadera
  private vestido: boolean;
  private skin: string;
  readonly alto: number;

  constructor(private o: Outfit, build: Build) {
    const Bd = BUILD[build] ?? BUILD.adult;
    const a = Bd.a * U; // medio ancho de la cabeza
    const W = 2 * a, HH = 2 * Bd.a * 0.94 * U;
    const torso = Bd.torso * HH;
    this.L = Bd.legs * HH;
    this.alto = (1 + Bd.torso + Bd.legs) * HH;
    this.vestido = !!o.dress;
    this.skin = o.skin ?? '#ffe2c2';
    const Rt = ((Bd.tw / 2) * W) / 1.06; // medio ancho del torso
    const dark = (c: string, k = 0.5) => mix(c, INK, k);

    // ---------------- cuerpo (chaqueta o vestido) con su textura de detalles al frente
    this.cuerpo.position.y = this.L;
    this.root.add(this.cuerpo);
    const bajo = -0.03;
    const Bt = (torso + 0.06) / 2;
    const torsoTex = this.texturaTorso();
    const torsoGeo = new THREE.LatheGeometry(huevo(Rt, Bt, build === 'stout' ? 0.17 : 0.12), 48, Math.PI, TAU);
    torsoGeo.scale(1, 1, 0.8);
    const torsoM = new THREE.Mesh(torsoGeo, tela('#ffffff', 0.8, torsoTex));
    torsoM.position.y = bajo;
    this.cuerpo.add(torsoM);
    this.chin = bajo + 2 * Bt - 0.05;
    if (this.vestido) {
      const falda = new THREE.Mesh(new THREE.CylinderGeometry(Rt * 0.98, Rt * 1.55, this.L - 0.04, 40, 1, true), tela(o.dress!, 0.75));
      falda.scale.z = 0.85;
      falda.position.y = -(this.L - 0.04) / 2 + 0.06;
      this.cuerpo.add(falda);
      const borde = new THREE.Mesh(new THREE.TorusGeometry(Rt * 1.55, 0.012, 8, 40), liso(shade(o.dress!, 0.7), 0.7));
      borde.rotation.x = Math.PI / 2;
      borde.scale.y = 0.85;
      borde.position.y = -this.L + 0.08;
      this.cuerpo.add(borde);
    }
    // botones de verdad (3D), debajo del cuello si lleva camisa
    if (o.buttons && !o.apron) {
      const bm = liso(o.buttons, 0.35, 0.6);
      const n = 3;
      for (let i = 0; i < n; i++) {
        const y = bajo + Bt * (0.55 + (0.95 * i) / n);
        const r = this.radioEn(Rt, Bt, build, y - bajo) * 0.8;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), bm);
        b.position.set(0, y, r + 0.004);
        b.scale.z = 0.6;
        this.cuerpo.add(b);
      }
    }
    // pajarita y nudo de corbata (3D) bajo la barbilla
    const cuelloY = this.chin - 0.02;
    const cuelloZ = this.radioEn(Rt, Bt, build, cuelloY - bajo) * 0.8;
    if (o.bow) {
      const m = liso(o.bow, 0.5);
      for (const s of [-1, 1]) {
        const ala = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 12), m);
        ala.rotation.z = (s * Math.PI) / 2;
        ala.position.set(s * 0.03, cuelloY, cuelloZ + 0.02);
        this.cuerpo.add(ala);
      }
      const nudo = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), m);
      nudo.position.set(0, cuelloY, cuelloZ + 0.025);
      this.cuerpo.add(nudo);
    }
    if (o.tie) {
      const nudo = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), liso(o.tie, 0.5));
      nudo.scale.set(1, 0.8, 0.6);
      nudo.position.set(0, cuelloY, cuelloZ + 0.012);
      this.cuerpo.add(nudo);
    }
    if (o.scarf) {
      const bufanda = new THREE.Mesh(new THREE.TorusGeometry(Rt * 0.62, 0.04, 10, 28), tela(o.scarf, 0.9));
      bufanda.rotation.x = Math.PI / 2;
      bufanda.scale.y = 0.8;
      bufanda.position.y = this.chin - 0.01;
      this.cuerpo.add(bufanda);
    }

    // ---------------- cabeza: huevo de frijol + cara pintada + pelo / sombrero
    const rx = a, ry = (a * 0.94), rz = a * 0.92;
    this.cabeza.position.y = this.chin;
    this.cuerpo.add(this.cabeza);
    const piel = liso(this.skin, 0.62);
    const craneo = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), piel);
    craneo.scale.set(rx, ry, rz);
    craneo.position.y = ry * 0.92;
    this.cabeza.add(craneo);
    this.caraCv = document.createElement('canvas');
    this.caraCv.width = this.caraCv.height = 512;
    this.caraTex = new THREE.CanvasTexture(this.caraCv);
    this.caraTex.colorSpace = THREE.SRGBColorSpace;
    this.caraTex.anisotropy = 8;
    const caraGeo = new THREE.SphereGeometry(1.006, 48, 32, Math.PI / 2 - 1.047, 2.094, Math.PI / 2 - 1.047, 2.094);
    const cara = new THREE.Mesh(caraGeo, new THREE.MeshStandardMaterial({ map: this.caraTex, transparent: true, alphaTest: 0.35, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
    cara.scale.copy(craneo.scale);
    cara.position.copy(craneo.position);
    cara.renderOrder = 2;
    this.cabeza.add(cara);
    this.peinado(rx, ry, rz, craneo.position.y);
    this.sombrero(rx, ry, rz, craneo.position.y);
    if (o.beard) {
      const barba = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), tela(o.beard, 0.95));
      barba.scale.set(rx * 0.62, ry * 0.42, rz * 0.45);
      barba.position.set(0, craneo.position.y - ry * 0.62, rz * 0.62);
      this.cabeza.add(barba);
    }

    // ---------------- brazos (palitos con mano redonda)
    const brazoM = liso(dark(o.jacket, 0.5), 0.7);
    const brazo = 0.48 * HH * 1.05, ante = 0.48 * HH;
    for (const side of [-1, 1]) {
      const hombro = new THREE.Group();
      hombro.position.set(side * Rt * 0.86, this.chin - 0.12 * HH, 0);
      this.cuerpo.add(hombro);
      hombro.add(palito(0.017, brazo, brazoM));
      const codo = new THREE.Group();
      codo.position.y = -brazo + 0.017;
      hombro.add(codo);
      codo.add(palito(0.017, ante, brazoM));
      const mano = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), liso(shade(o.jacket, 0.45), 0.6));
      mano.position.y = -ante + 0.01;
      codo.add(mano);
      this.brazos.push({ hombro, codo });
    }

    // ---------------- piernas (palitos) y zapatos
    const piernaM = liso(dark(o.pants, 0.55), 0.75);
    const zapatoM = liso(o.boots, 0.45);
    const muslo = (this.L - 0.05) / 2;
    for (const side of [-1, 1]) {
      const cadera = new THREE.Group();
      cadera.position.set(side * 15 * (W / 100) * 0.95, this.L - 0.02, 0);
      this.root.add(cadera);
      cadera.add(palito(0.018, muslo + 0.01, piernaM));
      const rodilla = new THREE.Group();
      rodilla.position.y = -muslo;
      cadera.add(rodilla);
      rodilla.add(palito(0.018, muslo, piernaM));
      const pie = new THREE.Group();
      pie.position.y = -muslo + 0.02;
      rodilla.add(pie);
      const zap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), zapatoM);
      zap.scale.set(0.045, 0.032, 0.075);
      zap.position.set(side * 0.008, -0.005, 0.03);
      pie.add(zap);
      if (this.vestido) {
        cadera.visible = true;
      }
      this.piernas.push({ cadera, rodilla, pie });
    }
    sombras(this.root);
    cara.castShadow = false;
    this.root.traverse((m) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat && entorno) {
        mat.envMap = entorno;
        mat.envMapIntensity = 0.55;
      }
    });
  }

  /** radio del torso (frente) a una altura y sobre su base */
  private radioEn(Rt: number, Bt: number, build: Build, y: number) {
    const s = THREE.MathUtils.clamp(y / Bt - 1, -1, 1);
    const c = Math.sqrt(1 - s * s);
    return Rt * Math.pow(c, 0.75) * (1 - (build === 'stout' ? 0.17 : 0.12) * s);
  }

  /** textura del torso: tela del color de la chaqueta + camisa en V, solapas, corbata, pañuelo, delantal, placa */
  private texturaTorso(): THREE.CanvasTexture {
    const o = this.o;
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    const base = o.dress ?? o.jacket;
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 512);
    // costuras laterales y un poco de variación de tinte (tela teñida, no plástico)
    const v = g.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, 'rgba(255,255,255,0.05)');
    v.addColorStop(1, 'rgba(0,0,0,0.10)');
    g.fillStyle = v;
    g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = shade(base, 0.7);
    g.lineWidth = 3;
    for (const x of [256, 768]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    const cx = 512;
    const tri = (pts: [number, number][], fill: string, stroke = shade(fill, 0.55), w = 3) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (w) {
        g.lineWidth = w;
        g.strokeStyle = stroke;
        g.stroke();
      }
    };
    if (o.apron) {
      tri([[cx - 120, 230], [cx + 120, 230], [cx + 130, 512], [cx - 130, 512]], o.apron, shade(o.apron, 0.8));
      tri([[cx - 70, 60], [cx + 70, 60], [cx + 70, 232], [cx - 70, 232]], o.apron, shade(o.apron, 0.8));
    }
    if (o.collar && !o.dress) {
      tri([[cx - 64, 20], [cx + 64, 20], [cx, 200]], o.collar);
      if (o.tie) tri([[cx - 12, 40], [cx + 12, 40], [cx + 18, 175], [cx, 198], [cx - 18, 175]], o.tie);
      if (o.lapels) {
        const lap = shade(o.jacket, 0.78);
        tri([[cx - 64, 20], [cx - 4, 205], [cx - 40, 215], [cx - 120, 40]], lap);
        tri([[cx + 64, 20], [cx + 4, 205], [cx + 40, 215], [cx + 120, 40]], lap);
      }
      tri([[cx - 66, 18], [cx - 10, 30], [cx - 40, 70]], o.collar);
      tri([[cx + 66, 18], [cx + 10, 30], [cx + 40, 70]], o.collar);
    }
    if (o.pocket) tri([[cx + 95, 120], [cx + 150, 112], [cx + 140, 132], [cx + 100, 140]], o.pocket);
    if (o.pocket || o.lapels) {
      g.strokeStyle = shade(o.jacket, 0.6);
      g.lineWidth = 3;
      g.strokeRect(cx + 92, 128, 62, 6);
    }
    if (o.badge) {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 9 : 22;
        const x = cx - 105 + r * Math.cos(a), y = 120 + r * Math.sin(a);
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      g.fillStyle = o.badge;
      g.fill();
      g.strokeStyle = shade(o.badge, 0.5);
      g.lineWidth = 2;
      g.stroke();
    }
    if (o.necklace) {
      for (let k = -6; k <= 6; k++) {
        const x = cx + k * 16, y = 40 + 0.9 * k * k;
        g.beginPath();
        g.arc(x, y, 7, 0, TAU);
        g.fillStyle = o.necklace;
        g.fill();
        g.strokeStyle = shade(o.necklace, 0.6);
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  private peinado(rx: number, ry: number, rz: number, cy: number) {
    const o = this.o;
    if (!o.hair) return;
    const m = tela(o.hair, 0.7);
    // casquete que cubre arriba y atrás, con el borde más bajo detrás
    const pelo = new THREE.Mesh(new THREE.SphereGeometry(1.035, 40, 20, 0, TAU, 0, 1.2), m);
    pelo.scale.set(rx, ry, rz);
    pelo.rotation.x = -0.42;
    pelo.position.y = cy;
    this.cabeza.add(pelo);
    if (o.hairStyle === 'bun') {
      const mono = new THREE.Mesh(new THREE.SphereGeometry(rx * 0.42, 20, 14), m);
      mono.position.set(0, cy + ry * 1.02, -rz * 0.25);
      this.cabeza.add(mono);
    }
  }

  private sombrero(rx: number, ry: number, rz: number, cy: number) {
    const o = this.o;
    const top = cy + ry * 0.8;
    const g = new THREE.Group();
    g.position.y = top;
    if (o.hat === 'tophat') {
      const col = o.hatColor ?? '#2e2a36';
      const fieltro = tela(col, 0.6);
      const copa = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.66, rx * 0.62, ry * 1.55, 32), fieltro);
      copa.position.y = ry * 0.78;
      g.add(copa);
      const tapa = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.66, rx * 0.66, 0.004, 32), fieltro);
      tapa.position.y = ry * 1.555;
      g.add(tapa);
      const cinta = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.635, rx * 0.625, ry * 0.28, 32), tela(shade(o.jacket, 0.9), 0.5));
      cinta.position.y = ry * 0.2;
      g.add(cinta);
      const ala = new THREE.Mesh(new THREE.CylinderGeometry(rx * 1.02, rx * 1.02, 0.014, 40), tela(col, 0.6));
      ala.scale.z = 0.86;
      g.add(ala);
      g.rotation.z = 0.05;
    } else if (o.hat === 'cap' || o.hat === 'police' || o.hat === 'beret') {
      const col = o.cap ?? o.hatColor ?? '#3a3d47';
      const m = tela(col, 0.85);
      if (o.hat === 'beret') {
        const boina = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), m);
        boina.scale.set(rx * 1.12, ry * 0.32, rz * 1.08);
        boina.position.set(rx * 0.12, -ry * 0.05, 0);
        boina.rotation.z = -0.18;
        g.add(boina);
      } else if (o.hat === 'police') {
        const kepi = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.95, rx * 0.98, ry * 0.5, 30), m);
        kepi.position.y = ry * 0.05;
        g.add(kepi);
        const placa = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), liso('#f2c94c', 0.3, 0.8));
        placa.position.set(0, ry * 0.1, rz * 0.95);
        g.add(placa);
      } else {
        const gorra = new THREE.Mesh(new THREE.SphereGeometry(1.06, 32, 16, 0, TAU, 0, 1.25), m);
        gorra.scale.set(rx, ry * 0.75, rz * 1.05);
        gorra.position.y = -ry * 0.55;
        g.add(gorra);
      }
      if (o.hat !== 'beret') {
        const visera = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.75, rx * 0.75, 0.012, 24, 1, false, -Math.PI / 2, Math.PI), liso(shade(col, 0.75), 0.6));
        visera.scale.z = 0.7;
        visera.position.set(0, o.hat === 'police' ? -ry * 0.2 : -ry * 0.12, rz * 0.62);
        visera.rotation.x = 0.15;
        g.add(visera);
      }
    } else return;
    this.cabeza.add(g);
  }

  /** dibuja la cara solo si cambió (expresión, boca, párpado, mirada) */
  private cara(expr: Expr, talk: number, lid: number, look: number) {
    const key = `${expr}|${talk.toFixed(2)}|${lid.toFixed(2)}|${look.toFixed(2)}`;
    if (key === this.caraKey) return;
    this.caraKey = key;
    const g = this.caraCv.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 512, 512);
    // 1 radián de la cabeza = 244,5 px: el ancho de la cabeza (2 radios) son 489 px, como W en faceFront
    const pen = new Pen(g);
    const brim = this.o.hat === 'cap' || this.o.hat === 'police' || this.o.hat === 'tophat';
    faceFront(pen, 256, 250, 489, expr, 0, look, lid, brim, this.skin, this.o.moustache, (this.o.build ?? '') === 'stout', talk);
    if (this.o.glasses) {
      g.strokeStyle = this.o.glasses;
      g.lineWidth = 9;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(256 + s * 64, 250, 44, 38, 0, 0, TAU);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(256 - 20, 245);
      g.lineTo(256 + 20, 245);
      g.stroke();
    }
    this.caraTex.needsUpdate = true;
  }

  /**
   * Pone al personaje en el cuadro: pies en (x, y, z), mirando hacia yaw (rad, 0 = +z), con la pose de la skill.
   * headYaw: giro extra de la cabeza (rad) para mirar a otro personaje o a la cámara.
   */
  poner(x: number, y: number, z: number, yaw: number, pose: PoseCuadro, lid: number, headYaw = 0) {
    const fr = pose.front;
    const mode = fr.mode ?? 'stand';
    this.root.visible = true;
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0, 'YXZ');
    // caer / tumbado: gira sobre los pies hacia un lado
    if (pose.roll) this.root.rotateZ(pose.roll);
    const phase = fr.phase ?? 0;
    const anda = mode === 'stroll' || mode === 'march';
    const amp = mode === 'march' ? 0.62 : 0.45;
    const bob = anda ? (mode === 'march' ? 0.025 : 0.015) * this.alto * Math.cos(2 * TAU * phase) : 0;
    const sienta = mode === 'sit';
    // cuerpo: sube y baja al andar, se inclina (tilt de la skill) y se balancea con cada paso
    this.cuerpo.position.y = this.L + bob - (sienta ? this.L - 0.46 : 0);
    const sway = anda ? (mode === 'march' ? 1.6 : 1.0) * Math.sin(TAU * phase) : 0;
    this.cuerpo.rotation.set(anda ? 0.06 : 0, 0, -rad((fr.tilt ?? 0) + sway), 'YXZ');
    this.cabeza.rotation.set(0, headYaw, -rad(fr.headTilt ?? 0), 'YXZ');
    // piernas
    this.piernas.forEach((p, i) => {
      const side = i === 0 ? -1 : 1;
      p.cadera.position.y = this.L - 0.02 + bob - (sienta ? this.L - 0.46 : 0);
      if (sienta) {
        p.cadera.rotation.set(-Math.PI / 2, 0, side * 0.08);
        p.rodilla.rotation.set(Math.PI / 2, 0, 0);
        p.pie.rotation.set(0, 0, 0);
      } else if (anda) {
        const s = Math.sin(TAU * (phase + (side < 0 ? 0 : 0.5)));
        const c = Math.cos(TAU * (phase + (side < 0 ? 0 : 0.5)));
        const hip = -amp * s;
        const knee = Math.max(0, c) * (mode === 'march' ? 1.0 : 0.7);
        p.cadera.rotation.set(hip, 0, 0);
        p.rodilla.rotation.set(knee, 0, 0);
        p.pie.rotation.set(-hip - knee, 0, 0);
      } else if (mode === 'fall') {
        p.cadera.rotation.set(-0.5 - 0.3 * side, 0, side * 0.25);
        p.rodilla.rotation.set(0.6, 0, 0);
        p.pie.rotation.set(0, 0, 0);
      } else {
        p.cadera.rotation.set(0, 0, side * 0.04);
        p.rodilla.rotation.set(0, 0, 0);
        p.pie.rotation.set(0, 0, -side * 0.04);
      }
    });
    // brazos: ángulos de la skill ([brazo, antebrazo] desde la vertical, + hacia fuera; true = mano delante)
    this.brazos.forEach((b, i) => {
      const side = i === 0 ? -1 : 1;
      const lado = side < 0 ? fr.arms?.l : fr.arms?.r;
      let a = 8, f = 4, delante = false;
      if (lado) [a, f, delante = false] = lado as [number, number, boolean?];
      else if (fr.wave != null && side > 0) {
        a = 150;
        f = 150 + 40 * (fr.wave - 0.5);
      }
      let pitch = delante ? -0.55 : 0;
      if (!lado && anda) pitch += 0.75 * amp * Math.sin(TAU * (phase + (side < 0 ? 0.5 : 0)));
      if (sienta && !lado) pitch -= 0.5;
      b.hombro.rotation.set(pitch, 0, side * rad(a), 'XYZ');
      b.codo.rotation.set(delante ? -0.25 : 0, 0, side * rad(f - a));
    });
    this.cara(fr.expr ?? 'neutral', fr.talk ?? 0, lid, fr.look ?? 0);
  }

  esconder() {
    this.root.visible = false;
  }
}

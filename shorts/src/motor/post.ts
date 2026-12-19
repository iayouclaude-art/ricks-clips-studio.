// Cadena de posproceso de la skill «shorts-animados-3d» (Alex.tsx / Bridge.tsx), montada a mano:
// tinta del mundo (InkPass) → desenfoque de lente (pre + main) → bloom → mapeo de tono NEUTRAL → etalonaje, MSAA 4.
// Todo valor en píxeles escala con alto / 1920 (lo hacen los propios efectos de la skill).
import * as THREE from 'three';
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { InkPass } from './skill/ink';
import { LensBlur } from './skill/lensblur';
import { GRADES, GradeEffect, gradeFor } from './skill/grade';

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.75, luminanceThreshold: 0.95, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  // como en Alex.tsx: el tamaño del bloom se mide siempre a 1920 de alto, así no cambia con la resolución
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

export interface PostFrame {
  /** desenfoque de lo que está en el infinito (px a 1080x1920); 0 = sin desenfoque */
  cInf: number;
  /** distancia de enfoque a lo largo del eje de la cámara (m) */
  focus: number;
  grade: 'day' | 'golden';
  gradeAmount: number;
}

export class CadenaSkill {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private ink: InkPass;
  private lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 });
  private bloom = makeBloom();
  private tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
  private grade = new GradeEffect(GRADES.day, 1);
  private w = 0;
  private h = 0;

  constructor(private gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, multisampling: number) {
    const placeholder = new THREE.Scene();
    // EffectComposer apaga gl.autoClear para siempre: se deja como estaba (otros dibujos del renderer lo necesitan)
    const autoClear = gl.autoClear;
    this.composer = new EffectComposer(gl, { multisampling, frameBufferType: THREE.HalfFloatType });
    gl.autoClear = autoClear;
    this.renderPass = new RenderPass(placeholder, camera);
    this.ink = new InkPass(placeholder, camera);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.ink);
    this.composer.addPass(new EffectPass(camera, this.lens.pre));
    this.composer.addPass(new EffectPass(camera, this.lens.main));
    this.composer.addPass(new EffectPass(camera, this.bloom, this.tone, this.grade));
  }

  render(scene: THREE.Scene, f: PostFrame) {
    const size = this.gl.getDrawingBufferSize(new THREE.Vector2());
    if (size.x !== this.w || size.y !== this.h) {
      this.w = size.x;
      this.h = size.y;
      this.composer.setSize(this.w, this.h, false);
    }
    this.renderPass.mainScene = scene;
    // InkPass guarda el mundo que vuelve a dibujar para las normales: se cambia por el escenario actual
    (this.ink as unknown as { world: THREE.Scene }).world = scene;
    // Niebla densa (niebla, lluvia, bosque): la tinta se funde con la niebla igual que el mundo. La skill deja la
    // tinta negra hasta 60 m porque su niebla empieza lejos (25→300 m); con una niebla de 3→38 m quedaría un dibujo
    // sin colorear encima de un mundo blanco.
    const ink = this.ink as unknown as { maskMat: THREE.ShaderMaterial; compMat: THREE.ShaderMaterial };
    const fog = scene.fog as THREE.Fog | null;
    const dense = !!fog && fog.isFog && fog.far < 120;
    ink.maskMat.uniforms.fogStart.value = dense ? Math.min(60, fog!.near) : 60;
    ink.compMat.uniforms.fogInk.value = dense ? 1 : 0.3;
    this.lens.focus = Math.max(0.3, f.focus);
    this.lens.cInf = f.cInf;
    gradeFor(this.grade, f.grade);
    this.grade.amount = f.gradeAmount;
    // la cadena hace su propio mapeo de tono y su propio borrado: todo se deja como estaba al terminar
    const tm = this.gl.toneMapping;
    const exp = this.gl.toneMappingExposure;
    const autoClear = this.gl.autoClear;
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.autoClear = false;
    try {
      this.composer.render();
    } finally {
      this.gl.toneMapping = tm;
      this.gl.toneMappingExposure = exp;
      this.gl.autoClear = autoClear;
    }
  }

  dispose() {
    this.ink.dispose();
    this.lens.dispose();
    this.composer.dispose();
  }
}

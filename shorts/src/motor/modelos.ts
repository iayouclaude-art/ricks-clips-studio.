// Modelos 3D CC0 (KayKit) para llenar los escenarios: estanterías con libros, lámparas, cajas, edificios, árboles…
// Los archivos están en public/modelos/<paquete>/<nombre>.gltf (los baja herramientas/modelos.sh).
// Se cargan antes del primer cuadro (precargar) y luego se clonan al construir los mundos, que son síncronos.
// Cada material pasa a Lambert con el sombreado de dos tonos de la skill, así reciben la misma luz, sombra y tinta
// que el resto del escenario.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { staticFile } from 'remotion';
import { twoTone } from './skill/shade';

const CACHE = new Map<string, THREE.Object3D>();
const MATS = new Map<string, THREE.Material>();

/** nombre = '<paquete>/<modelo>', p. ej. 'furniture/shelf_B_large_decorated' */
export async function precargar(nombres: string[]): Promise<void> {
  const loader = new GLTFLoader();
  const faltan = [...new Set(nombres)].filter((n) => !CACHE.has(n));
  await Promise.all(
    faltan.map(async (n) => {
      const g = await loader.loadAsync(staticFile(`modelos/${n}.gltf`));
      CACHE.set(n, g.scene);
    }),
  );
}

function material(m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  const key = `${s.name}|${s.map?.uuid ?? ''}|${s.color?.getHexString() ?? ''}|${s.emissive?.getHexString() ?? ''}`;
  let r = MATS.get(key);
  if (!r) {
    if (s.map) s.map.colorSpace = THREE.SRGBColorSpace;
    const l = new THREE.MeshLambertMaterial({ map: s.map ?? null, color: s.color ?? new THREE.Color('#ffffff') });
    if (s.emissive && s.emissive.getHex() !== 0) {
      l.emissive = s.emissive.clone();
      l.emissiveMap = s.emissiveMap ?? null;
    }
    r = twoTone(l);
    MATS.set(key, r);
  }
  return r;
}

/** copia del modelo, con nuestros materiales y sombras. `alto`: escala para que mida eso (m); si no, escala 1 */
export function modelo(nombre: string, opc: { alto?: number; escala?: number; sombra?: boolean } = {}): THREE.Object3D {
  const base = CACHE.get(nombre);
  if (!base) throw new Error(`modelo sin precargar: ${nombre} (añádelo a MODELOS_DE en modelos.ts)`);
  const o = base.clone(true);
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.material = Array.isArray(m.material) ? m.material.map(material) : material(m.material);
      m.castShadow = opc.sombra ?? true;
      m.receiveShadow = true;
    }
  });
  let k = opc.escala ?? 1;
  if (opc.alto) {
    const b = new THREE.Box3().setFromObject(base);
    k = opc.alto / Math.max(1e-3, b.max.y - b.min.y);
  }
  o.scale.setScalar(k);
  return o;
}

/** pone un modelo en el mundo: posición del suelo (x, y, z), giro (rad) y tamaño */
export function poner(R: THREE.Object3D, nombre: string, x: number, y: number, z: number, yaw = 0, opc: { alto?: number; escala?: number; sombra?: boolean } = {}) {
  const o = modelo(nombre, opc);
  o.position.set(x, y, z);
  o.rotation.y = yaw;
  R.add(o);
  return o;
}

/** modelos que usa cada lugar (se precargan solo los de los lugares del proyecto) */
export const MODELOS_DE: Record<string, string[]> = {
  mapas: [
    'furniture/shelf_B_large_decorated', 'furniture/shelf_A_big', 'furniture/cabinet_medium_decorated',
    'furniture/cabinet_small_decorated', 'furniture/lamp_standing', 'furniture/lamp_table', 'furniture/rug_rectangle_stripes_A',
    'furniture/pictureframe_large_A', 'furniture/pictureframe_medium', 'furniture/chair_A_wood', 'furniture/book_set',
    'furniture/cactus_medium_A', 'furniture/cactus_medium_B', 'furniture/armchair', 'furniture/table_small', 'furniture/shelf_B_small_decorated',
  ],
  agloe: [
    'restaurant/crate_potatoes', 'restaurant/crate_tomatoes', 'restaurant/crate_onions', 'restaurant/jar_A_large',
    'city-builder/bench', 'city-builder/streetlight', 'city-builder/box_A', 'city-builder/box_B', 'city-builder/bush',
    'halloween/lantern_standing', 'halloween/fence', 'halloween/fence_pillar',
  ],
};

export function modelosDelProyecto(lugares: string[]): string[] {
  return [...new Set(lugares.flatMap((l) => MODELOS_DE[l] ?? []))];
}

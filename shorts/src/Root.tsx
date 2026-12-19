// Composiciones: un short por carpeta de src/videos/<nombre>/ (proyecto.json lo genera herramientas/plan.ts).
import { Composition } from 'remotion';
import { Short } from './Short';
import type { Proyecto } from './motor/tipos';
import lustig from './videos/lustig/proyecto.json';
import lustigES from './videos/lustig_es/proyecto.json';
import baile from './videos/baile/proyecto.json';
import cerdo from './videos/cerdo/proyecto.json';
import norton from './videos/norton/proyecto.json';
import turco from './videos/turco/proyecto.json';
import monedas from './videos/monedas/proyecto.json';
import agloe from './videos/agloe/proyecto.json';

const P = lustig as unknown as Proyecto;
const PES = lustigES as unknown as Proyecto;
const PB = baile as unknown as Proyecto;
const PC = cerdo as unknown as Proyecto;
const PN = norton as unknown as Proyecto;
const PT = turco as unknown as Proyecto;
const PM = monedas as unknown as Proyecto;
const PA = agloe as unknown as Proyecto;

export const Root = () => (
  <>
    <Composition id="Lustig" component={Short} durationInFrames={P.total} fps={P.fps} width={1080} height={1920} defaultProps={{ proyecto: P, escala: 1 }} />
    <Composition id="Baile" component={Short} durationInFrames={PB.total} fps={PB.fps} width={1080} height={1920} defaultProps={{ proyecto: PB, escala: 1 }} />
    <Composition id="Cerdo" component={Short} durationInFrames={PC.total} fps={PC.fps} width={1080} height={1920} defaultProps={{ proyecto: PC, escala: 1 }} />
    <Composition id="Norton" component={Short} durationInFrames={PN.total} fps={PN.fps} width={1080} height={1920} defaultProps={{ proyecto: PN, escala: 1 }} />
    <Composition id="Turco" component={Short} durationInFrames={PT.total} fps={PT.fps} width={1080} height={1920} defaultProps={{ proyecto: PT, escala: 1 }} />
    <Composition id="Monedas" component={Short} durationInFrames={PM.total} fps={PM.fps} width={1080} height={1920} defaultProps={{ proyecto: PM, escala: 1 }} />
    <Composition id="Agloe" component={Short} durationInFrames={PA.total} fps={PA.fps} width={1080} height={1920} defaultProps={{ proyecto: PA, escala: 1 }} />
    <Composition id="LustigES" component={Short} durationInFrames={PES.total} fps={PES.fps} width={1080} height={1920} defaultProps={{ proyecto: PES, escala: 1 }} />
  </>
);

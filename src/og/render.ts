import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { infoLine, person } from '../data/profile';

type SatoriNode = {
  type: string;
  props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown };
};

const projectRoot = process.cwd();

const readFont = (packageName: string, fileName: string) => readFileSync(join(projectRoot, 'node_modules', '@fontsource', packageName, 'files', fileName));

const fonts = [
  { name: 'Bodoni Moda', data: readFont('bodoni-moda', 'bodoni-moda-latin-500-normal.woff'), weight: 500 as const, style: 'normal' as const },
  { name: 'Bodoni Moda', data: readFont('bodoni-moda', 'bodoni-moda-latin-500-italic.woff'), weight: 500 as const, style: 'italic' as const },
  { name: 'Instrument Sans', data: readFont('instrument-sans', 'instrument-sans-latin-500-normal.woff'), weight: 500 as const, style: 'normal' as const },
];

const portraitDataUri = () => {
  const bytes = readFileSync(join(projectRoot, 'src', 'assets', 'img', 'portrait.jpg'));
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
};

const element = (type: string, style: Record<string, unknown>, children?: unknown, extraProps: Record<string, unknown> = {}): SatoriNode => ({
  type,
  props: { style, children, ...extraProps },
});

const toPng = (svg: string, width: number) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

export async function renderShareCard() {
  const card = element(
    'div',
    { width: '100%', height: '100%', display: 'flex', background: '#120B08', padding: 28, fontFamily: 'Instrument Sans', color: '#F3E6D3' },
    [
      element(
        'div',
        {
          width: 460,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 28,
          backgroundImage: 'linear-gradient(155deg, #E0591F 0%, #9A2D10 55%, #3A120A 100%)',
        },
        element(
          'img',
          { width: 260, height: 260, objectFit: 'cover', borderRadius: 130, border: '6px solid #F3E6D3', boxShadow: '0 16px 48px rgba(0,0,0,0.5)' },
          undefined,
          { src: portraitDataUri(), width: 260, height: 260 },
        ),
      ),
      element('div', { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingLeft: 64, gap: 18 }, [
        element('div', { fontFamily: 'Bodoni Moda', fontSize: 92, lineHeight: 1, letterSpacing: -2 }, person.name),
        element('div', { fontSize: 28, lineHeight: 1.3 }, `${infoLine} · ${person.location}`),
        element('div', { fontFamily: 'Bodoni Moda', fontStyle: 'italic', fontSize: 30, color: 'rgba(243,230,211,0.65)' }, person.tagline),
        element(
          'div',
          { display: 'flex', marginTop: 24, alignSelf: 'flex-start', padding: '12px 26px', borderRadius: 999, background: '#E0591F', color: '#120B08', fontSize: 24 },
          'profile.sakirashker.com',
        ),
      ]),
    ],
  );
  const svg = await satori(card as never, { width: 1200, height: 630, fonts });
  return toPng(svg, 1200);
}

const monogram = (size: number) =>
  element(
    'div',
    {
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#120B08',
      borderRadius: size * 0.22,
      color: '#F3E6D3',
      fontFamily: 'Bodoni Moda',
      fontStyle: 'italic',
      fontSize: size * 0.5,
      letterSpacing: -size * 0.02,
    },
    'SA',
  );

export function renderFaviconSvg() {
  return satori(monogram(64) as never, { width: 64, height: 64, fonts });
}

export async function renderTouchIcon() {
  const svg = await satori({ ...monogram(180), props: { ...monogram(180).props, style: { ...monogram(180).props.style, borderRadius: 0 } } } as never, {
    width: 180,
    height: 180,
    fonts,
  });
  return toPng(svg, 180);
}

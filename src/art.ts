// Draws a car's side and top views as SVG, in inches. The same drawing is used for the
// Design Lab editor, the printed templates, and the paint on the 3D car.
import { CarDesign, Sticker, ShapeInfo, bodyOf, widthAt, BODY_LENGTH, BLOCK_HEIGHT, BODY_WIDTH, FRONT_AXLE_X, REAR_AXLE_X, WHEEL_RADIUS, BODY_BOTTOM } from './car';
import { paintFromSimple, stickerBox, stickerAspect, stickerInfo, isTextSticker } from './lab';
import { PACK_NUMBER } from './pack';

const L = BODY_LENGTH;
const H = BLOCK_HEIGHT;
const N = 84;
let idSeq = 0;
const uid = (p: string) => `${p}${++idSeq}`;
const f = (v: number) => (Math.round(v * 1000) / 1000).toString();

export const escXml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function contrast(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#22223b' : '#ffffff';
}

/** Side outline: x from the nose (0) to the tail (L), y down with the body bottom at y = H. */
export function sidePath(b: ShapeInfo): string {
  const pts = [`M0 ${H}`, `L${L} ${H}`];
  for (let i = N; i >= 0; i--) {
    const x = (i / N) * L;
    pts.push(`L${f(x)} ${f(H - b.profile(x))}`);
  }
  return pts.join(' ') + 'Z';
}

/** Top outline: x from the nose, y across the car with the centerline at y = 0. */
export function topPath(b: ShapeInfo): string {
  const up: string[] = [];
  const down: string[] = [];
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * L;
    const w = widthAt(b, x) / 2;
    up.push(`${f(x)} ${f(-w)}`);
    down.unshift(`${f(x)} ${f(w)}`);
  }
  return `M${up.join(' L')} L${down.join(' L')}Z`;
}

export function finPath(b: ShapeInfo): string | null {
  if (!b.fin) return null;
  const pts: string[] = [];
  let first = -1;
  let last = -1;
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * L;
    const fin = b.fin(x);
    if (fin > 0.01) {
      if (first < 0) first = x;
      last = x;
      pts.push(`${f(x)} ${f(H - b.profile(x) - fin)}`);
    }
  }
  if (pts.length < 2) return null;
  return `M${f(first)} ${f(H - b.profile(first) + 0.05)} L${pts.join(' L')} L${f(last)} ${f(H - b.profile(last) + 0.05)}Z`;
}

function band(b: ShapeInfo, lo: number, hi: number): string {
  const top: string[] = [];
  const bot: string[] = [];
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * L;
    const h = b.profile(x);
    top.push(`${f(x)} ${f(H - hi * h)}`);
    bot.unshift(`${f(x)} ${f(H - lo * h)}`);
  }
  return `M${top.join(' L')} L${bot.join(' L')}Z`;
}

function checker(y0: number, y1: number, a: string, c: string): string {
  const s = 0.25;
  let out = '';
  for (let i = 0; i * s < 1.25 - 1e-6; i++) {
    for (let j = 0; y0 + j * s < y1 - 1e-6; j++) {
      out += `<rect x="${f(L - 1.25 + i * s)}" y="${f(y0 + j * s)}" width="${s}" height="${s}" fill="${(i + j) % 2 ? a : c}"/>`;
    }
  }
  return out;
}

const checkerColors = (d: CarDesign): [string, string] => [d.accent, d.accent === '#22223b' ? '#ffffff' : '#22223b'];

function star(cx: number, cy: number, r: number) {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    p.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`);
  }
  return p.join(' ');
}

/** Sticker art drawn in a box 100 tall and 100 * aspect wide, top-left at 0,0. */
function artBox(s: Sticker, d: CarDesign): string {
  const c = s.color;
  const k = contrast(c);
  const bw = 100 * stickerAspect(s, d);
  switch (s.kind) {
    case 'number':
      return `<circle cx="50" cy="50" r="47" fill="${c}" stroke="${k}" stroke-width="5"/><text x="50" y="52" font-size="${d.number > 9 ? 54 : 64}" font-weight="900" font-family="Arial Black, Arial, Helvetica, sans-serif" fill="${k}" text-anchor="middle" dominant-baseline="central">${d.number}</text>`;
    case 'name':
      return `<text x="${f(bw / 2)}" y="54" font-size="74" font-weight="900" font-family="Arial Black, Arial, Helvetica, sans-serif" fill="${c}" stroke="${k}" stroke-width="7" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" dominant-baseline="central" textLength="${f(bw - 28)}" lengthAdjust="spacingAndGlyphs">${escXml((d.carName || 'Car').trim())}</text>`;
    case 'heart':
      return `<path d="M50 90 C18 66 4 46 16 27 C28 10 45 17 50 31 C55 17 72 10 84 27 C96 46 82 66 50 90Z" fill="${c}" stroke="${k}" stroke-width="4"/>`;
    case 'star':
      return `<polygon points="${star(50, 54, 48)}" fill="${c}" stroke="${k}" stroke-width="4" stroke-linejoin="round"/>`;
    case 'dot':
      return `<circle cx="50" cy="50" r="47" fill="${c}"/><circle cx="50" cy="50" r="31" fill="${k}"/><circle cx="50" cy="50" r="16" fill="${c}"/>`;
    case 'paw':
      return `<g fill="${c}" stroke="${k}" stroke-width="3"><ellipse cx="46" cy="66" rx="25" ry="21"/><ellipse cx="15" cy="40" rx="10" ry="13"/><ellipse cx="33" cy="20" rx="10" ry="13"/><ellipse cx="59" cy="20" rx="10" ry="13"/><ellipse cx="78" cy="40" rx="10" ry="13"/></g>`;
    case 'chevrons':
      return [0, 1, 2]
        .map((i) => {
          const x = 8 + i * 48;
          return `<polygon points="${x},50 ${x + 36},8 ${x + 62},8 ${x + 26},50 ${x + 62},92 ${x + 36},92" fill="${c}" stroke="${k}" stroke-width="3" stroke-linejoin="round"/>`;
        })
        .join('');
    case 'flag': {
      let sq = '';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) sq += `<rect x="${22 + i * 18}" y="${10 + j * 18}" width="18" height="18" fill="${(i + j) % 2 ? '#ffffff' : c}"/>`;
      return `<rect x="10" y="6" width="8" height="90" rx="3" fill="#6c757d"/><rect x="21" y="9" width="74" height="56" fill="none" stroke="${c}" stroke-width="3"/>${sq}`;
    }
    case 'flames': {
      const flame = `M6 90 C4 52 40 34 70 52 C62 30 92 14 120 22 C108 32 112 44 136 40 C148 26 172 20 196 22 C180 34 178 44 200 48 C214 50 204 60 186 62 C200 70 206 82 184 84 C160 86 150 78 132 86 C110 96 60 96 6 90Z`;
      const inner = c === '#ffbe0b' || c === '#ffffff' ? '#fb5607' : '#ffbe0b';
      return `<path d="${flame}" fill="${c}" stroke="${k}" stroke-width="3" stroke-linejoin="round"/><path d="${flame}" fill="${inner}" transform="translate(10 33) scale(0.62)"/>`;
    }
    case 'pack': {
      // A rounded badge: "PACK" between two little stars, with the pack number big underneath.
      const font = 'font-weight="900" font-family="Arial Black, Arial, Helvetica, sans-serif" text-anchor="middle" dominant-baseline="central"';
      return `<rect x="4" y="4" width="152" height="92" rx="20" fill="${c}" stroke="${k}" stroke-width="5"/>
        <rect x="13" y="13" width="134" height="74" rx="13" fill="none" stroke="${k}" stroke-width="2.5" stroke-opacity="0.55"/>
        <polygon points="${star(31, 32, 9)}" fill="${k}"/><polygon points="${star(129, 32, 9)}" fill="${k}"/>
        <text x="80" y="32" font-size="25" ${font} fill="${k}">PACK</text>
        <text x="80" y="65" font-size="44" ${font} fill="${k}">${PACK_NUMBER}</text>`;
    }
    case 'bolt': {
      const pts = [[20, 70], [200, 30], [180, 62], [380, 20], [300, 70], [500, 64], [160, 112], [190, 82]]
        .map(([x, y]) => `${f((x * bw) / 520)},${f((y * 100) / 128)}`)
        .join(' ');
      return `<polygon points="${pts}" fill="${c}" stroke="${k === '#ffffff' ? '#22223b' : k}" stroke-width="5" stroke-linejoin="round"/>`;
    }
  }
  return '';
}

/** The home pack's badge on its own, for screens outside the car (like the welcome card). */
export function packBadge(color = '#1d3c8f'): string {
  const s: Sticker = { kind: 'pack', place: 'side', x: 0, y: 0, size: 1, color, flip: false };
  return `<svg class="pack-badge" viewBox="0 0 160 100" aria-hidden="true">${artBox(s, { carName: '' } as CarDesign)}</svg>`;
}

/** A sticker placed with its center at (cx, cy), in inches. */
export function stickerSvg(s: Sticker, d: CarDesign, cx: number, cy: number, mirror: boolean, extra = '', selected = false): string {
  const { w, h } = stickerBox(s, d);
  const sc = h / 100;
  const bw = w / sc;
  // An invisible box makes the whole sticker easy to grab, not just its painted parts.
  const box = extra ? `<rect x="-8" y="-8" width="${f(bw + 16)}" height="116" rx="10" fill="#fff" fill-opacity="0.001" ${selected ? 'stroke="#fb5607" stroke-width="6" stroke-dasharray="14 8"' : ''}/>` : '';
  return `<g transform="translate(${f(cx)} ${f(cy)}) scale(${f(mirror ? -sc : sc)} ${f(sc)}) translate(${f(-bw / 2)} -50)" ${extra}>${box}${artBox(s, d)}</g>`;
}

const isText = (s: Sticker) => isTextSticker(s.kind);

/** How a side sticker faces on one side of the car. Side B is the side where the nose points right. */
export function sideMirror(s: Sticker, sideB: boolean): boolean {
  const flipA = s.flip && !isText(s);
  return sideB && stickerInfo(s.kind).directional ? !flipA : flipA;
}

export const paintOf = (d: CarDesign) => d.paint ?? paintFromSimple(d);

export interface ViewOpts {
  /** Mirror so the nose points right (the car's other side). */
  sideB?: boolean;
  fins?: boolean;
  outline?: boolean;
  /** Add data-sticker attributes so the editor can grab stickers. */
  interactive?: boolean;
  selected?: number;
}

/** The side of the car, painted: x 0..L, y 0..H (body bottom at H). */
export function sideView(d: CarDesign, o: ViewOpts = {}): string {
  const b = bodyOf(d);
  const p = paintOf(d);
  const clip = uid('cs');
  const sil = sidePath(b);
  let inner = `<rect x="-0.1" y="-0.1" width="${L + 0.2}" height="${H + 0.2}" fill="${d.color}"/>`;
  if (p.stripe === 'side') inner += `<path d="${band(b, 0.42, 0.62)}" fill="${d.accent}"/>`;
  if (p.stripe === 'twoTone') inner += `<path d="${band(b, -0.1, 0.42)}" fill="${d.accent}"/>`;
  if (p.stripe === 'checker') inner += checker(0, H, ...checkerColors(d));
  let stickers = '';
  p.stickers.forEach((s, i) => {
    if (s.place !== 'side') return;
    // Inside the mirrored group a sticker sits at its own x; undo the mirror for art that should not flip.
    const m = sideMirror(s, !!o.sideB) !== !!o.sideB;
    stickers += stickerSvg(s, d, s.x, H - s.y, m, o.interactive ? `data-sticker="${i}" class="stk"` : '', o.selected === i);
  });
  const fin = o.fins ? finPath(b) : null;
  const body = `<clipPath id="${clip}"><path d="${sil}"/></clipPath><g clip-path="url(#${clip})">${inner}${o.interactive ? '' : stickers}</g>${
    o.interactive ? stickers : ''
  }${fin ? `<path d="${fin}" fill="${d.accent}" stroke="#22223b" stroke-width="0.02"/>` : ''}${
    o.outline ? `<path d="${sil}" fill="none" stroke="#22223b" stroke-width="0.025" stroke-linejoin="round"/>` : ''
  }`;
  return o.sideB ? `<g transform="matrix(-1 0 0 1 ${L} 0)">${body}</g>` : body;
}

/** The top of the car, painted: x 0..L, y -W/2..W/2 (nose left, so the car's side B is at the top). */
export function topView(d: CarDesign, o: ViewOpts = {}): string {
  const b = bodyOf(d);
  const p = paintOf(d);
  const clip = uid('ct');
  const sil = topPath(b);
  const W = BODY_WIDTH;
  let inner = `<rect x="-0.1" y="${-W / 2 - 0.1}" width="${L + 0.2}" height="${W + 0.2}" fill="${d.color}"/>`;
  if (p.stripe === 'racing') inner += `<rect x="-0.1" y="-0.34" width="${L + 0.2}" height="0.2" fill="${d.accent}"/><rect x="-0.1" y="0.14" width="${L + 0.2}" height="0.2" fill="${d.accent}"/>`;
  if (p.stripe === 'center') inner += `<rect x="-0.1" y="-0.22" width="${L + 0.2}" height="0.44" fill="${d.accent}"/>`;
  if (p.stripe === 'checker') inner += checker(-W / 2, W / 2, ...checkerColors(d));
  if (p.stripe === 'side' || p.stripe === 'twoTone') inner += `<rect x="-0.1" y="-0.06" width="${L + 0.2}" height="0.12" fill="${d.accent}"/>`;
  let stickers = '';
  p.stickers.forEach((s, i) => {
    if (s.place !== 'top') return;
    stickers += stickerSvg(s, d, s.x, -s.y, s.flip && !isText(s), o.interactive ? `data-sticker="${i}" class="stk"` : '', o.selected === i);
  });
  return `<clipPath id="${clip}"><path d="${sil}"/></clipPath><g clip-path="url(#${clip})">${inner}${o.interactive ? '' : stickers}</g>${o.interactive ? stickers : ''}${
    o.outline ? `<path d="${sil}" fill="none" stroke="#22223b" stroke-width="0.025" stroke-linejoin="round"/>` : ''
  }`;
}

/** Wheels drawn under a side view, for context. */
export function wheelsSvg(): string {
  const y = H + BODY_BOTTOM - WHEEL_RADIUS;
  return [FRONT_AXLE_X, REAR_AXLE_X]
    .map((x) => `<circle cx="${x}" cy="${f(y)}" r="${WHEEL_RADIUS}" fill="#1b1b1f" opacity="0.85"/><circle cx="${x}" cy="${f(y)}" r="0.22" fill="#d9d9de"/>`)
    .join('');
}

/** Small picture of a car for lists and cards. */
export function carIcon(d: CarDesign): string {
  const b = bodyOf(d);
  let top = 0;
  for (let i = 0; i <= 40; i++) {
    const x = (i / 40) * L;
    top = Math.max(top, b.profile(x) + (b.fin ? b.fin(x) : 0));
  }
  const y0 = H - top - 0.05;
  const hgt = H + BODY_BOTTOM - y0 + 0.05;
  return `<svg viewBox="-0.15 ${f(y0)} ${L + 0.3} ${f(hgt)}" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${sideView(d, { fins: true, outline: true })}${wheelsSvg()}</svg>`;
}

/** Turn an SVG drawing into a canvas (for the 3D car's paint). Draws when the image loads. */
export function svgToCanvas(inner: string, viewBox: string, pxW: number, pxH: number, onDraw: () => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}" viewBox="${viewBox}" preserveAspectRatio="none">${inner}</svg>`;
  const img = new Image();
  img.onload = () => {
    canvas.getContext('2d')!.drawImage(img, 0, 0, pxW, pxH);
    onDraw();
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return canvas;
}

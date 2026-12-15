// Printable, real-size templates: a cutting guide, a paint guide and a sticker sheet.
// Every page is one SVG measured in inches, so 1 unit prints as 1 inch at 100% scale.
// Pages are 7.25 x 10 in so they fit inside both Letter and A4 paper with 1/2 in margins.
import { CarDesign, bodyOf, carProperties, BODY_LENGTH, BLOCK_HEIGHT, BODY_WIDTH, FRONT_AXLE_X, REAR_AXLE_X, SLOT_COUNT, slotX, OZ_TO_G } from './car';
import { sidePath, topPath, finPath, sideView, topView, stickerSvg, sideMirror, paintOf, escXml } from './art';
import { stickerBox, COLOR_NAMES, STRIPES, stickerInfo } from './lab';

export const PAGE_W = 7.25;
export const PAGE_H = 10;
const L = BODY_LENGTH;
const H = BLOCK_HEIGHT;
const W = BODY_WIDTH;
const FONT = 'font-family="Arial, Helvetica, sans-serif"';
const INK = '#22223b';

const f = (v: number) => (Math.round(v * 1000) / 1000).toString();

function text(x: number, y: number, s: string, size = 0.14, extra = ''): string {
  return `<text x="${f(x)}" y="${f(y)}" font-size="${size}" ${FONT} fill="${INK}" ${extra}>${escXml(s)}</text>`;
}

let pageSeq = 0;
function page(inner: string): string {
  // Each page gets its own pattern id: a pattern inside a hidden copy (like the on-screen preview) would not draw.
  const id = `hatch${++pageSeq}`;
  inner = inner.split('url(#hatch)').join(`url(#${id})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="sheet-svg" viewBox="0 0 ${PAGE_W} ${PAGE_H}" width="${PAGE_W}in" height="${PAGE_H}in">
<defs><pattern id="${id}" width="0.12" height="0.12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="0.12" height="0.12" fill="#f3f3f3"/><line x1="0" y1="0" x2="0" y2="0.12" stroke="#9aa0a6" stroke-width="0.02"/></pattern></defs>
<rect width="${PAGE_W}" height="${PAGE_H}" fill="#ffffff"/>${inner}</svg>`;
}

function header(title: string, d: CarDesign, n: number): string {
  return (
    text(0, 0.3, title, 0.28, 'font-weight="900"') +
    text(PAGE_W, 0.3, `${d.carName || 'My car'} · #${d.number} · Derby Lab`, 0.13, 'text-anchor="end"') +
    `<line x1="0" y1="0.44" x2="${PAGE_W}" y2="0.44" stroke="${INK}" stroke-width="0.015"/>` +
    text(PAGE_W / 2, PAGE_H - 0.05, `Page ${n}`, 0.11, 'text-anchor="middle" fill-opacity="0.6"')
  );
}

/** An inch ruler (1/8 in ticks) with a centimeter ruler under it. */
export function rulers(x: number, y: number, inches = 6): string {
  let out = `<g transform="translate(${f(x)} ${f(y)})">`;
  out += `<rect x="0" y="0" width="${inches}" height="0.42" fill="#ffffff" stroke="${INK}" stroke-width="0.012"/>`;
  for (let i = 0; i <= inches * 8; i++) {
    const len = i % 8 === 0 ? 0.24 : i % 4 === 0 ? 0.17 : i % 2 === 0 ? 0.12 : 0.07;
    out += `<line x1="${f(i / 8)}" y1="0" x2="${f(i / 8)}" y2="${len}" stroke="${INK}" stroke-width="${i % 8 === 0 ? 0.015 : 0.008}"/>`;
    if (i % 8 === 0 && i > 0 && i < inches * 8) out += text(i / 8, 0.37, String(i / 8), 0.12, 'text-anchor="middle" font-weight="700"');
  }
  out += text(0.06, 0.37, 'in', 0.1);
  const cm = Math.floor(inches * 2.54);
  const cmY = 0.52;
  out += `<rect x="0" y="${cmY}" width="${f(cm / 2.54)}" height="0.4" fill="#ffffff" stroke="${INK}" stroke-width="0.012"/>`;
  for (let i = 0; i <= cm * 10; i++) {
    const xx = i / 25.4;
    const len = i % 10 === 0 ? 0.22 : i % 5 === 0 ? 0.14 : 0.07;
    out += `<line x1="${f(xx)}" y1="${cmY}" x2="${f(xx)}" y2="${f(cmY + len)}" stroke="${INK}" stroke-width="${i % 10 === 0 ? 0.012 : 0.006}"/>`;
    if (i % 10 === 0 && i > 0 && i < cm * 10) out += text(xx, cmY + 0.35, String(i / 10), 0.1, 'text-anchor="middle"');
  }
  out += text(0.06, cmY + 0.35, 'cm', 0.09);
  // A 1 inch square to double-check both directions.
  out += `<rect x="${inches + 0.2}" y="0" width="1" height="1" fill="none" stroke="${INK}" stroke-width="0.015"/>`;
  out += text(inches + 0.7, 0.45, '1 inch', 0.12, 'text-anchor="middle" font-weight="700"');
  out += text(inches + 0.7, 0.62, 'square', 0.12, 'text-anchor="middle" font-weight="700"');
  return out + '</g>';
}

function sizeCheck(y: number): string {
  return (
    text(0, y, 'Check the size first!', 0.16, 'font-weight="900"') +
    text(0, y + 0.22, 'Hold a real ruler against this one. If the marks do not match, print again with the scale set to 100% or "Actual size".', 0.11) +
    rulers(0, y + 0.35)
  );
}

function axleMarks(yBottom: number): string {
  return [FRONT_AXLE_X, REAR_AXLE_X]
    .map(
      (x) =>
        `<rect x="${f(x - 0.045)}" y="${f(yBottom - 0.2)}" width="0.09" height="0.2" fill="${INK}"/>` +
        `<line x1="${x}" y1="${f(yBottom - 0.2)}" x2="${x}" y2="${f(yBottom + 0.18)}" stroke="${INK}" stroke-width="0.012"/>` +
        text(x, yBottom + 0.32, 'axle slot', 0.1, 'text-anchor="middle"'),
    )
    .join('');
}

/** Extra room above the block needed for a fin. */
function finRoom(d: CarDesign): number {
  const b = bodyOf(d);
  if (!b.fin) return 0;
  let top = 0;
  for (let i = 0; i <= 80; i++) {
    const x = (i / 80) * L;
    top = Math.max(top, b.profile(x) + b.fin(x));
  }
  return Math.max(0, top - H) + 0.08;
}

function cuttingPage(d: CarDesign): string {
  const b = bodyOf(d);
  const fr = finRoom(d);
  const p = carProperties(d);
  const ox = (PAGE_W - L) / 2;
  let g = header('Cutting guide', d, 1);
  g += sizeCheck(0.8);

  // Side view.
  let y = 2.55;
  g += text(0, y, '1. SIDE VIEW', 0.16, 'font-weight="900"') + text(1.25, y, 'Trace this on the side of the block.', 0.13);
  y += 0.25;
  const fin = finPath(b);
  g += `<g transform="translate(${f(ox)} ${f(y + 0.1 + fr)})">
    <path d="M0 0 H${L} V${H} H0Z ${sidePath(b)}" fill="url(#hatch)" fill-rule="evenodd"/>
    <rect x="0" y="0" width="${L}" height="${H}" fill="none" stroke="#9aa0a6" stroke-width="0.015" stroke-dasharray="0.08 0.05"/>
    <path d="${sidePath(b)}" fill="none" stroke="${INK}" stroke-width="0.03" stroke-linejoin="round"/>
    ${fin ? `<path d="${fin}" fill="none" stroke="${INK}" stroke-width="0.02" stroke-dasharray="0.06 0.04"/>` + text(L, -fr - 0.05, 'Fin: cut from thin wood or card, glue on top', 0.1, 'text-anchor="end"') : ''}
    ${axleMarks(H)}
    ${text(0, -0.08, '◀ NOSE', 0.12, 'font-weight="700"')}${text(L, -0.08, 'TAIL ▶', 0.12, 'font-weight="700" text-anchor="end"')}
  </g>`;
  y += H + 0.75 + fr;

  // Top view.
  g += text(0, y, '2. TOP VIEW', 0.16, 'font-weight="900"') + text(1.15, y, 'Trace this on the top of the block.', 0.13);
  y += 0.25;
  let pockets = '';
  for (let s = 0; s < SLOT_COUNT; s++) {
    const n = d.weights[s];
    if (!n) continue;
    pockets += `<circle cx="${f(slotX(s))}" cy="0" r="0.3" fill="#ffffff" fill-opacity="0.7" stroke="${INK}" stroke-width="0.015" stroke-dasharray="0.05 0.03"/>${text(slotX(s), 0.05, `×${n}`, 0.13, 'text-anchor="middle" font-weight="900"')}`;
  }
  g += `<g transform="translate(${f(ox)} ${f(y + 0.1 + W / 2)})">
    <path d="M0 ${-W / 2} H${L} V${W / 2} H0Z ${topPath(b)}" fill="url(#hatch)" fill-rule="evenodd"/>
    <rect x="0" y="${-W / 2}" width="${L}" height="${W}" fill="none" stroke="#9aa0a6" stroke-width="0.015" stroke-dasharray="0.08 0.05"/>
    <path d="${topPath(b)}" fill="none" stroke="${INK}" stroke-width="0.03" stroke-linejoin="round"/>
    <line x1="0" y1="0" x2="${L}" y2="0" stroke="#9aa0a6" stroke-width="0.01" stroke-dasharray="0.15 0.05 0.03 0.05"/>
    ${[FRONT_AXLE_X, REAR_AXLE_X].map((x) => `<line x1="${x}" y1="${-W / 2 - 0.12}" x2="${x}" y2="${W / 2 + 0.12}" stroke="${INK}" stroke-width="0.012"/>`).join('')}
    ${pockets}
    ${text(0, -W / 2 - 0.08, '◀ NOSE', 0.12, 'font-weight="700"')}${text(L, -W / 2 - 0.08, 'TAIL ▶', 0.12, 'font-weight="700" text-anchor="end"')}
  </g>`;
  y += W + 0.55;

  const steps = [
    'Cut out both views along the solid black line. Shaded parts are wood you cut away.',
    'Line up the axle slot marks with the slots on your block. Trace the side view onto the side and the top view onto the top.',
    'Ask a grown-up to do the cutting (a coping saw or band saw works). Cut the side shape first, then the top.',
    'Sand it smooth. Leave the wood thick around the axle slots so the axles stay put.',
    p.weightG > 0
      ? `Drill pockets where the dashed circles are. The number is how many 1/4 oz weights go in each one (${(p.weightG / OZ_TO_G).toFixed(2)} oz in all).`
      : 'Add weights to get close to 5 oz. Put them toward the tail for more speed.',
  ];
  g += text(0, y, 'HOW TO USE IT', 0.16, 'font-weight="900"');
  y += 0.28;
  steps.forEach((s, i) => {
    const w = wrap(s, 0.3, y, PAGE_W - 0.3, 0.13, `${i + 1}.`);
    g += w.svg;
    y += w.h;
  });
  y += 0.1;
  g += text(0, Math.min(y, PAGE_H - 0.3), `In Derby Lab this car weighs ${p.massOz.toFixed(2)} oz. Real wood varies, so weigh your car and adjust.`, 0.115, 'font-style="italic"');
  return page(g);
}

/** Simple word wrap for short instructions. */
function wrap(s: string, x: number, y: number, width: number, size: number, bullet = ''): { svg: string; h: number } {
  const max = Math.floor(width / (size * 0.5));
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    if ((line + ' ' + word).trim().length > max) {
      lines.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  lines.push(line.trim());
  return {
    svg: (bullet ? text(x - 0.25, y, bullet, size, 'font-weight="900"') : '') + lines.map((l, i) => text(x, y + i * size * 1.3, l, size)).join(''),
    h: lines.length * size * 1.3 + 0.1,
  };
}

function paintPage(d: CarDesign): string {
  const p = paintOf(d);
  const ox = (PAGE_W - L) / 2;
  const finPad = finRoom(d);
  let g = header('Paint guide', d, 2);
  let y = 0.85;
  const swatch = (x: number, yy: number, c: string, label: string) =>
    `<rect x="${f(x)}" y="${f(yy - 0.2)}" width="0.28" height="0.28" rx="0.04" fill="${c}" stroke="${INK}" stroke-width="0.012"/>` + text(x + 0.38, yy, label, 0.14, 'font-weight="700"');
  g += swatch(0, y, d.color, `Body: ${COLOR_NAMES[d.color] ?? d.color}`);
  g += swatch(2.6, y, d.accent, `Stripes and fins: ${COLOR_NAMES[d.accent] ?? d.accent}`);
  g += text(0, y + 0.35, `Stripe style: ${STRIPES.find((s) => s.id === p.stripe)?.label ?? 'Plain'}. Pictures are real size, so you can measure them.`, 0.12);
  y += 0.75;
  const view = (label: string, inner: string, yTop: number) =>
    text(0, yTop, label, 0.15, 'font-weight="900"') + `<g transform="translate(${f(ox)} ${f(yTop + 0.2)})">${inner}</g>`;
  g += view('THIS SIDE (nose on the left)', `<g transform="translate(0 ${finPad})">${sideView(d, { fins: true, outline: true })}</g>`, y);
  y += H + finPad + 0.55;
  g += view('OTHER SIDE (nose on the right)', `<g transform="translate(0 ${finPad})">${sideView(d, { sideB: true, fins: true, outline: true })}</g>`, y);
  y += H + finPad + 0.55;
  g += view('TOP (nose on the left)', `<g transform="translate(0 ${W / 2})">${topView(d, { outline: true })}</g>`, y);
  y += W + 0.55;
  const tips = [
    'Sand first, then paint the body color. Two thin coats look better than one thick coat.',
    p.stripe === 'none' ? 'Let it dry, then add your stickers.' : 'When it is dry, cover the body color with painter\'s tape and paint the stripes. Peel the tape while the paint is still a little wet.',
    'Keep paint off the axles and out of the axle slots.',
  ];
  g += text(0, y, 'PAINTING TIPS', 0.16, 'font-weight="900"');
  y += 0.28;
  for (const tip of tips) {
    const w = wrap(tip, 0.3, y, PAGE_W - 0.3, 0.13, '•');
    g += w.svg;
    y += w.h;
  }
  return page(g);
}

interface Placed {
  svg: string;
  w: number;
  h: number;
  label: string;
}

function stickerPage(d: CarDesign): string | null {
  const p = paintOf(d);
  if (!p.stickers.length) return null;
  const items: Placed[] = [];
  for (const s of p.stickers) {
    const { w, h } = stickerBox(s, d);
    const name = stickerInfo(s.kind).label;
    if (s.place === 'side') {
      items.push({ svg: stickerSvg(s, d, 0, 0, sideMirror(s, false)), w, h, label: `${name}: this side` });
      items.push({ svg: stickerSvg(s, d, 0, 0, sideMirror(s, true)), w, h, label: `${name}: other side` });
    } else {
      items.push({ svg: stickerSvg(s, d, 0, 0, s.flip && s.kind !== 'name' && s.kind !== 'number'), w, h, label: `${name}: top` });
    }
  }
  let g = header('Sticker sheet', d, 3);
  g += text(0, 0.8, 'Print on sticker paper, or on plain paper and use a glue stick. Cut along the dashed lines.', 0.13);
  g += text(0, 1.0, 'A piece of clear tape over each sticker helps it last. Stickers are real size.', 0.13);
  const gap = 0.3;
  let x = 0;
  let y = 1.35;
  let rowH = 0;
  for (const it of items) {
    const bw = Math.max(it.w, 0.9) + 0.16;
    const bh = it.h + 0.16;
    if (x + bw > PAGE_W && x > 0) {
      x = 0;
      y += rowH + gap + 0.2;
      rowH = 0;
    }
    if (y + bh > PAGE_H - 1.6) break;
    g += `<rect x="${f(x)}" y="${f(y)}" width="${f(bw)}" height="${f(bh)}" rx="0.06" fill="none" stroke="#868e96" stroke-width="0.012" stroke-dasharray="0.06 0.04"/>`;
    g += `<g transform="translate(${f(x + bw / 2)} ${f(y + bh / 2)})">${it.svg}</g>`;
    g += text(x + bw / 2, y + bh + 0.16, it.label, 0.1, 'text-anchor="middle"');
    x += bw + gap;
    rowH = Math.max(rowH, bh);
  }
  g += rulers(0, PAGE_H - 1.25, 4);
  return page(g);
}

export type SheetId = 'cut' | 'paint' | 'stickers';

export function buildSheets(d: CarDesign, which: SheetId[]): string[] {
  const out: string[] = [];
  if (which.includes('cut')) out.push(cuttingPage(d));
  if (which.includes('paint')) out.push(paintPage(d));
  if (which.includes('stickers')) {
    const s = stickerPage(d);
    if (s) out.push(s);
  }
  return out;
}

/** Put the pages in a print-only container and open the browser's print dialog. */
export function printSheets(pages: string[]) {
  document.getElementById('printRoot')?.remove();
  const root = document.createElement('div');
  root.id = 'printRoot';
  root.innerHTML = pages.map((p) => `<div class="sheet">${p}</div>`).join('');
  document.body.appendChild(root);
  const cleanup = () => {
    root.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

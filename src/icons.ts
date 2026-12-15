// Picture icons for buttons and choices, so kids who are still learning to
// read can find their way around. Every icon sits next to a text label; the
// SVGs are decorative (aria-hidden) so screen readers read the label once.
//
// Drawn on a 32x32 grid with one shared outline and palette so they look like
// a set and render the same on every device (emoji vary by platform).

import { BODY_LENGTH, BODY_WIDTH, FRONT_AXLE_X, SHAPES, PresetShape } from './car';

const K = '#22223b'; // outline / ink
const W = '#ffffff';
const R = '#e63946';
const O = '#fb5607';
const Y = '#ffbe0b';
const G = '#2a9d8f';
const B = '#3a86ff';
const P = '#8338ec';
const S = '#adb5bd'; // steel grey
const WOOD = '#e9c46a';
const SKIN = '#f4a261';

const wheel = (cx: number, cy: number, r = 3.2) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${K}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.4}" fill="${S}" stroke="none"/>`;
const carSide = (fill = R) => `<path d="M3 21v-4l6-1.5 4-4.5h8l5 5 3 1v4z" fill="${fill}"/>${wheel(9, 22)}${wheel(23, 22)}`;
const nail = (fill = S) => `<rect x="3" y="9" width="4" height="14" rx="1.5" fill="${fill}"/><path d="M7 13.5h17l5 2.5-5 2.5H7z" fill="${fill}"/>`;
const wheelFace = (holes = false) =>
  `<circle cx="16" cy="16" r="12" fill="${K}"/><circle cx="16" cy="16" r="6" fill="${W}"/><circle cx="16" cy="16" r="2" fill="${S}"/>${
    holes ? `<circle cx="16" cy="7.5" r="2" fill="${W}" stroke="none"/><circle cx="23.4" cy="20.2" r="2" fill="${W}" stroke="none"/><circle cx="8.6" cy="20.2" r="2" fill="${W}" stroke="none"/>` : ''
  }`;
const sandpaper = `<rect x="14" y="17" width="15" height="11" rx="1.5" fill="${WOOD}"/><path d="M17 20.5h.01M21 20.5h.01M25 20.5h.01M19 24.5h.01M23 24.5h.01" stroke-width="2.4"/>`;
const sparkle = (x: number, y: number, s: number, fill = Y) => {
  const i = s * 0.28;
  return `<path d="M${x} ${y - s}L${x + i} ${y - i}L${x + s} ${y}L${x + i} ${y + i}L${x} ${y + s}L${x - i} ${y + i}L${x - s} ${y}L${x - i} ${y - i}z" fill="${fill}" stroke-width="1.5"/>`;
};
const weightBlock = `<path d="M10 16h12" stroke-width="4"/><rect x="2.5" y="11" width="4.5" height="10" rx="1.5" fill="${B}"/><rect x="6.5" y="6.5" width="5" height="19" rx="1.5" fill="${B}"/><rect x="20.5" y="6.5" width="5" height="19" rx="1.5" fill="${B}"/><rect x="25" y="11" width="4.5" height="10" rx="1.5" fill="${B}"/>`;
const floppy = `<path d="M5 5h17l5 5v17H5z" fill="${B}"/><rect x="10" y="5" width="11" height="7" fill="${W}"/><rect x="9" y="17" width="14" height="10" fill="${W}"/>`;
const garage = `<path d="M3 14 16 5l13 9v14H3z" fill="${B}"/><path d="M8 28V17h16v11z" fill="${W}"/><path d="M8 21h16M8 24.5h16"/>`;
const starPath = (cx: number, cy: number, r: number, fill = Y) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const flame = `<path d="M16 3c1 5 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 3-8 1 3 2 4 3 4-1-5 0-9 2-12z" fill="${O}"/><path d="M16 15c2 3 4 4 4 7a4 4 0 0 1-8 0c0-2 2-3 2-5 1 1 1.5 1 2-2z" fill="${Y}"/>`;
const bolt = `<path d="M19 2 6 18h8l-3 12 15-17h-9z" fill="${Y}"/>`;
const brush = `<path d="M26 3l3 3-11 12-3-3z" fill="${WOOD}"/><path d="M14 16l3 3c0 5-4 9-13 9 2-2 2-5 3-7 1-3 3-5 7-5z" fill="${P}"/>`;
const xMark = (c = R) => `<path d="M8 8l16 16M24 8 8 24" stroke="${c}" stroke-width="4.5"/>`;
const checkMark = (c = G) => `<path d="M6 17l7 7L27 9" stroke="${c}" stroke-width="5" fill="none"/>`;
const arrowRight = (fill = G) => `<path d="M4 12h13V5l11 11-11 11v-7H4z" fill="${fill}"/>`;
const track = `<path d="M2 26h28" stroke-width="2.5"/>`;

/** Small corner badge (plus, minus, check, x) drawn over another icon. */
function badge(kind: 'plus' | 'minus' | 'x' | 'check') {
  const fill = kind === 'x' || kind === 'minus' ? R : G;
  const mark =
    kind === 'plus' ? 'M25 20v8M21 24h8' : kind === 'minus' ? 'M21 24h8' : kind === 'x' ? 'M22.2 21.2l5.6 5.6M27.8 21.2l-5.6 5.6' : 'M21.5 24l2.5 2.5 4.5-5';
  return `<circle cx="25" cy="24" r="6.5" fill="${fill}"/><path d="${mark}" stroke="${W}" stroke-width="2.6" fill="none"/>`;
}

const ICONS = {
  // ---- Top bar and navigation ----
  flag: `<path d="M7 29V3"/><rect x="8" y="5" width="19" height="13" fill="${W}"/><path d="M8 5h6.3v6.5H8zM20.7 5H27v6.5h-6.3zM14.3 11.5h6.4V18h-6.4z" fill="${K}"/>`,
  wrench: `<path d="M21 3a7 7 0 0 0-6.6 9.3L4.5 22.2a3 3 0 0 0 4.3 4.3l9.9-9.9A7 7 0 0 0 28.6 10l-4.3 1.6-3.3-1-1-3.3L21.6 3z" fill="${S}"/>`,
  sound: `<path d="M4 12h5l8-7v22l-8-7H4z" fill="${Y}"/><path d="M21 11.5a6 6 0 0 1 0 9M24.5 7.5a11.5 11.5 0 0 1 0 17" fill="none" stroke-width="2.4"/>`,
  mute: `<path d="M4 12h5l8-7v22l-8-7H4z" fill="${S}"/><path d="M21 12l8 8M29 12l-8 8" stroke="${R}" stroke-width="3"/>`,
  back: `<path d="M28 12H15V5L4 16l11 11v-7h13z" fill="${S}"/>`,
  next: arrowRight(),
  close: xMark(),
  check: checkMark(),
  skip: `<path d="M3 6l12 10L3 26zM15 6l12 10-12 10z" fill="${B}"/><path d="M29 6v20" stroke-width="3"/>`,

  // ---- Garage tabs ----
  car: carSide(),
  weight: weightBlock,
  brush,
  clipboard: `<rect x="5" y="5" width="22" height="25" rx="3" fill="${W}"/><rect x="11" y="2.5" width="10" height="6" rx="2" fill="${S}"/><path d="M10 19l4.5 4.5L23 14" stroke="${G}" stroke-width="3.5" fill="none"/>`,
  garage,

  // ---- Garage actions ----
  eye: `<path d="M2 16s5.5-9 14-9 14 9 14 9-5.5 9-14 9S2 16 2 16z" fill="${W}"/><circle cx="16" cy="16" r="5.5" fill="${B}"/><circle cx="16" cy="16" r="2.2" fill="${K}"/>`,
  eyeClosed: `<path d="M2 14s5.5 8 14 8 14-8 14-8" fill="none"/><path d="M6 19l-2.5 3.5M11 21.5l-1.2 4M16 22v4M21 21.5l1.2 4M26 19l2.5 3.5"/>`,
  pencil: `<path d="M22 3.5l6.5 6.5-16 16-8 1.5 1.5-8z" fill="${Y}"/><path d="M18 7.5l6.5 6.5"/><path d="M6 19.5l6.5 6.5-8 1.5z" fill="${WOOD}"/><path d="M4.5 27.5l2-.4-1.6-1.6z" fill="${K}"/>`,
  fill: weightBlock + badge('plus'),
  empty: weightBlock + badge('x'),
  bucket: `<path d="M6 10h20l-2.5 18h-15z" fill="${B}"/><ellipse cx="16" cy="10" rx="10" ry="3" fill="${W}"/><path d="M8 10c0-8 16-8 16 0" fill="none"/>`,
  person: `<circle cx="16" cy="9" r="5.5" fill="${SKIN}"/><path d="M6 29v-6a10 10 0 0 1 20 0v6z" fill="${B}"/>`,
  tag: `<path d="M4 6h13l11 11-11 11L4 17z" fill="${Y}"/><circle cx="10" cy="12" r="2.2" fill="${W}"/>`,
  save: floppy,
  saveNew: floppy + badge('plus'),
  sparkle: sparkle(14, 15, 11) + sparkle(25, 6, 4.5, O) + sparkle(25, 25, 3.5, B),
  printer: `<rect x="9" y="3.5" width="14" height="8" fill="${W}"/><rect x="3.5" y="11" width="25" height="12" rx="3" fill="${S}"/><rect x="9" y="18" width="14" height="10.5" fill="${W}"/><path d="M12 22h8M12 25h5"/><circle cx="24" cy="15" r="1" fill="${G}" stroke="none"/>`,
  link: `<path d="M13.5 18.5l5-5" stroke-width="3"/><path d="M15 9.5l2.5-2.5a5.3 5.3 0 0 1 7.5 7.5L22.5 17M17 22.5l-2.5 2.5a5.3 5.3 0 0 1-7.5-7.5L9.5 15" fill="none" stroke="${B}" stroke-width="3.5"/>`,
  copy: `<rect x="4" y="4" width="16" height="19" rx="2.5" fill="${W}"/><rect x="12" y="10" width="16" height="19" rx="2.5" fill="${Y}"/>`,
  load: `${carSide(G)}<path d="M16 2v8M12 6.5l4 4 4-4" stroke="${O}" stroke-width="3" fill="none"/>`,
  trash: `<path d="M5 9h22" stroke-width="2.5"/><path d="M12 9V5h8v4"/><path d="M7.5 9l2 19h13l2-19z" fill="${S}"/><path d="M13 13.5v10M19 13.5v10"/>`,
  hammer: `<g transform="rotate(35 16 16)"><rect x="14" y="10" width="4.5" height="20" rx="1.5" fill="${WOOD}"/><rect x="7" y="3" width="18" height="8" rx="2" fill="${S}"/></g>`,
  garageAdd: garage + badge('plus'),

  // ---- Grade level ----
  kidSmall: `<circle cx="12" cy="15" r="4.5" fill="${SKIN}"/><path d="M5.5 29v-4.5a6.5 6.5 0 0 1 13 0V29z" fill="${Y}"/><rect x="21" y="23" width="7" height="6.5" rx="1" fill="${R}"/><rect x="21.5" y="16.5" width="6" height="6.5" rx="1" fill="${B}"/>`,
  kidBig: `<circle cx="16" cy="6.5" r="4.5" fill="${SKIN}"/><path d="M9 29V18a7 7 0 0 1 14 0v11z" fill="${P}"/><path d="M23 15h3.5a2 2 0 0 1 2 2v9h-5.5z" fill="${G}"/>`,

  // ---- Decals and stickers ----
  none: `<circle cx="16" cy="16" r="12" fill="${W}"/><path d="M7.5 7.5l17 17" stroke="${R}" stroke-width="3.5"/>`,
  star: starPath(16, 17, 13),
  flame,
  bolt,
  sticker: starPath(16, 17, 13, Y),

  // ---- Tune ----
  axleStock: nail() + `<path d="M11 13.5l1.2-3 1.2 3M17 18.5l1.2 3 1.2-3M21 13.5l1.2-3 1.2 3"/>`,
  axleSanded: `<g transform="translate(0 -5)">${nail()}</g>` + sandpaper,
  axlePolished: nail('#dee6f2') + sparkle(13, 7, 4.5) + sparkle(22, 26, 3.5) + `<path d="M10 15h10" stroke="${W}" stroke-width="1.5"/>`,
  graphite: `<path d="M9 13h12v16H9z" fill="${K}"/><path d="M12 13l3-8 3 8z" fill="${S}"/><circle cx="21" cy="5" r="1.4" fill="${K}" stroke="none"/><circle cx="25" cy="8" r="1.4" fill="${K}" stroke="none"/><circle cx="26" cy="3.5" r="1.1" fill="${K}" stroke="none"/><circle cx="28.5" cy="11" r="1" fill="${K}" stroke="none"/><path d="M11.5 18h7" stroke="${W}"/>`,
  wheel: wheelFace(),
  wheelSanded: `<g transform="translate(-3 -3) scale(.85)">${wheelFace()}</g>` + sandpaper,
  wheelLight: wheelFace(true),
  straight: `<rect x="13" y="12" width="6" height="18" rx="2" fill="${R}"/><path d="M16 2l7 9h-4.5v1h-5v-1H9z" fill="${G}"/>`,
  railRider: `<rect x="26" y="2" width="4" height="28" rx="1" fill="${S}"/><rect x="5" y="14" width="6" height="16" rx="2" fill="${R}"/><path d="M8 13c0-5 5-8 12-9" fill="none" stroke="${G}" stroke-width="3"/><path d="M18.5 0.8l5 3-4.5 3.6z" fill="${G}" stroke="${G}"/>`,
  raisedWheel: `<path d="M3 23v-4l6-1.5 4-4.5h8l5 5 3 1v4z" fill="${R}"/>${wheel(9, 24)}${wheel(24, 20)}${track}<path d="M24 14.5v-6M21.5 11l2.5-2.5 2.5 2.5" stroke="${G}" stroke-width="2.4" fill="none"/>`,

  // ---- Pack rules ----
  clearance: `<rect x="13" y="23" width="6" height="7" fill="${S}"/><path d="M3 9h26v7H3z" fill="${R}"/>${wheel(6.5, 19, 3.5)}${wheel(25.5, 19, 3.5)}<path d="M16 17.5v4" stroke="${G}" stroke-width="2.4"/>`,
  wheelGap: `<rect x="3" y="5" width="6" height="11" rx="2" fill="${K}"/><rect x="23" y="5" width="6" height="11" rx="2" fill="${K}"/><path d="M9 10.5h14" stroke-dasharray="2 2.5"/><path d="M5 24h22M9 20.5 5 24l4 3.5M23 20.5l4 3.5-4 3.5" stroke="${G}" stroke-width="2.6" fill="none"/>`,
  kitSlots: `<rect x="2.5" y="10" width="27" height="10" rx="1.5" fill="${WOOD}"/><path d="M8 20v-5M24 20v-5" stroke-width="2.8"/>${wheel(8, 22.5)}${wheel(24, 22.5)}`,
  fourWheels: `<rect x="8" y="3" width="16" height="26" rx="5" fill="${R}"/><rect x="3.5" y="6" width="5" height="7" rx="1.5" fill="${K}"/><rect x="23.5" y="6" width="5" height="7" rx="1.5" fill="${K}"/><rect x="3.5" y="19" width="5" height="7" rx="1.5" fill="${K}"/><rect x="23.5" y="19" width="5" height="7" rx="1.5" fill="${K}"/>`,
  noLightWheels: wheelFace(true) + `<path d="M5.5 5.5l21 21" stroke="${R}" stroke-width="3.5"/>`,
  maxHeight: `<path d="M2 3.5h22" stroke="${R}" stroke-width="2.4"/><path d="M2 25v-6l5-2 3-6h8l4 6 2 2v6z" fill="${R}"/>${wheel(7, 26, 2.8)}${wheel(20, 26, 2.8)}<path d="M28.5 4v24M25.5 7l3-3 3 3M25.5 25l3 3 3-3" stroke="${G}" stroke-width="2.2" fill="none"/>`,

  // ---- Results and race menus ----
  trophy: `<path d="M9 4h14v7a7 7 0 0 1-14 0z" fill="${Y}"/><path d="M9 6.5H4.5c0 5 2 7 5 7.5M23 6.5h4.5c0 5-2 7-5 7.5" fill="none"/><path d="M16 18v5"/><path d="M10 28.5a6 5 0 0 1 12 0z" fill="${Y}"/>`,
  family: `<circle cx="8" cy="7" r="3.5" fill="${SKIN}"/><path d="M3 29V17a5 5 0 0 1 10 0v12z" fill="${B}"/><circle cx="23.5" cy="9" r="3.2" fill="${SKIN}"/><path d="M19 29V18.5a4.5 4.5 0 0 1 9 0V29z" fill="${R}"/><circle cx="15.5" cy="17.5" r="2.6" fill="${SKIN}"/><path d="M12 29v-5a3.5 3.5 0 0 1 7 0v5z" fill="${Y}"/>`,
  personAdd: `<circle cx="13" cy="8" r="5" fill="${SKIN}"/><path d="M4 29v-7a9 9 0 0 1 18 0v7z" fill="${B}"/>` + badge('plus'),
  snail: `<path d="M3 25c0-4 3-4 4-7l1-6a2 2 0 0 1 3 1l-1 7h15c2.5 0 4 1.5 4 5z" fill="${Y}"/><circle cx="18" cy="15" r="8" fill="${O}"/><path d="M18 15m-4 0a4 4 0 1 1 4 4" fill="none"/><path d="M8.5 12l-1-5M10.5 12.5l1.5-4.5"/>`,
  movie: `<rect x="3.5" y="12" width="25" height="16" rx="2" fill="${K}"/><path d="M3.5 6.5 26.5 3l1 5.5-23 3.5z" fill="${W}"/><path d="M9 5.5l2.5 5M15 4.6l2.5 5M21 3.7l2.5 5"/><path d="M13 16v8l7-4z" fill="${W}" stroke="${W}"/>`,
  again: `<path d="M25.5 12A10.5 10.5 0 1 0 26 19" fill="none" stroke="${O}" stroke-width="3.5"/><path d="M28.5 4.5v9.5H19z" fill="${O}" stroke="${O}"/>`,
  flask: `<path d="M12 4h8M13.5 4v8.5L6 25.5A2.5 2.5 0 0 0 8.2 29h15.6a2.5 2.5 0 0 0 2.2-3.5L18.5 12.5V4" fill="${W}"/><path d="M9.5 19.5h13l3.5 6a2.5 2.5 0 0 1-2.2 3.5H8.2A2.5 2.5 0 0 1 6 25.5z" fill="${G}"/><circle cx="14" cy="24" r="1.3" fill="${W}" stroke="none"/><circle cx="19" cy="22" r="1" fill="${W}" stroke="none"/>`,

  // ---- Design Lab ----
  undo: `<path d="M9 13h12a7 7 0 0 1 0 14h-6" fill="none" stroke="${B}" stroke-width="3.5"/><path d="M11 5 3 13l8 8z" fill="${B}" stroke="${B}"/>`,
  smooth: `<path d="M3 13c3-5 5-5 7 0s4 5 6.5 0 4.5-5 6.5 0 3 4 6 0" fill="none" stroke="${S}" stroke-width="3"/><path d="M3 23c4-3 9-3 13 0s9 3 13 0" fill="none" stroke="${G}" stroke-width="3.5"/>`,
  block: `<path d="M3 13l6-5h20v12l-6 5H3z" fill="${WOOD}"/><path d="M3 13h20v12M23 13l6-5"/>`,
  carTop: `<rect x="3" y="9" width="26" height="14" rx="5" fill="${R}"/><rect x="6" y="5" width="5" height="4" rx="1" fill="${K}"/><rect x="21" y="5" width="5" height="4" rx="1" fill="${K}"/><rect x="6" y="23" width="5" height="4" rx="1" fill="${K}"/><rect x="21" y="23" width="5" height="4" rx="1" fill="${K}"/>`,
  carSide: carSide(),
  bigger: `<rect x="3" y="19" width="8" height="8" rx="1.5" fill="${S}"/><rect x="13" y="5" width="15" height="15" rx="2" fill="${G}"/><path d="M8 15l4-4M8.5 11H12v3.5" stroke-width="2.2" fill="none"/>`,
  smaller: `<rect x="3" y="5" width="15" height="15" rx="2" fill="${S}"/><rect x="21" y="19" width="8" height="8" rx="1.5" fill="${R}"/><path d="M20 13l4 4M20.5 17H24v-3.5" stroke-width="2.2" fill="none"/>`,
  flip: `<path d="M16 3v26" stroke-dasharray="2.5 2.5"/><path d="M13 7v18L3 25z" fill="${B}"/><path d="M19 7v18l10 0z" fill="${W}"/>`,
  moveUp: `<path d="M16 3l10 11h-6v14h-8V14H6z" fill="${G}"/>`,
  moveDown: `<path d="M16 29 6 18h6V4h8v14h6z" fill="${G}"/>`,
  scissors: `<circle cx="8" cy="24" r="4.5" fill="${R}"/><circle cx="8" cy="24" r="1.8" fill="${W}"/><circle cx="24" cy="24" r="4.5" fill="${R}"/><circle cx="24" cy="24" r="1.8" fill="${W}"/><path d="M11 20.5 23 3M21 20.5 9 3" stroke-width="2.6"/>`,
  ruler: `<rect x="2" y="10" width="28" height="12" rx="1.5" fill="${Y}"/><path d="M7 10v5M12 10v3M17 10v5M22 10v3M27 10v5"/>`,
};

export type IconName = keyof typeof ICONS;

/** An inline SVG icon. Decorative: always pair it with a text label. */
export function icon(name: IconName, cls = 'ico'): string {
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true" focusable="false" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}

/** Side view silhouette of a preset body shape, used on shape cards. */
export function shapeIcon(id: PresetShape, color: string): string {
  const s = SHAPES[id];
  const pts: string[] = [];
  const Wd = 100;
  const H = 40;
  const sc = Wd / BODY_LENGTH;
  pts.push(`0,${H}`);
  for (let i = 0; i <= 30; i++) {
    const x = (i / 30) * BODY_LENGTH;
    const h = s.profile(x) + (s.fin ? s.fin(x) : 0);
    pts.push(`${(x * sc).toFixed(1)},${(H - h * sc).toFixed(1)}`);
  }
  pts.push(`${Wd},${H}`);
  return `<svg viewBox="-2 0 104 46" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="${color}" stroke="${K}" stroke-width="1.5"/><circle cx="${FRONT_AXLE_X * sc}" cy="${H}" r="5" fill="${K}"/><circle cx="${(FRONT_AXLE_X + 4.375) * sc}" cy="${H}" r="5" fill="${K}"/></svg>`;
}

/** Top view silhouette from a width function (nose on the left). */
export function topIcon(widths: (x: number) => number, color: string): string {
  const Wd = 100;
  const sc = Wd / BODY_LENGTH;
  const mid = (BODY_WIDTH * sc) / 2 + 2;
  const up: string[] = [];
  const down: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = (i / 40) * BODY_LENGTH;
    const half = (widths(x) * sc) / 2;
    up.push(`${(x * sc).toFixed(1)},${(mid - half).toFixed(1)}`);
    down.unshift(`${(x * sc).toFixed(1)},${(mid + half).toFixed(1)}`);
  }
  return `<svg viewBox="-2 0 104 ${(mid * 2).toFixed(0)}" aria-hidden="true"><polygon points="${[...up, ...down].join(' ')}" fill="${color}" stroke="${K}" stroke-width="1.5"/></svg>`;
}

/** Top view of a car showing a stripe style. */
export function stripeIcon(id: string, color: string, accent: string): string {
  const body = `<rect x="2" y="6" width="44" height="20" rx="6" fill="${color}"/>`;
  let paint = '';
  if (id === 'racing') paint = `<rect x="2" y="11.5" width="44" height="3" fill="${accent}"/><rect x="2" y="17.5" width="44" height="3" fill="${accent}"/>`;
  else if (id === 'center') paint = `<rect x="2" y="12" width="44" height="8" fill="${accent}"/>`;
  else if (id === 'side') paint = `<rect x="2" y="7.5" width="44" height="3" fill="${accent}"/><rect x="2" y="21.5" width="44" height="3" fill="${accent}"/>`;
  else if (id === 'twoTone') paint = `<rect x="24" y="6" width="22" height="20" fill="${accent}"/>`;
  else if (id === 'checker') {
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) if ((c + r) % 2 === 0) paint += `<rect x="${34 + c * 4}" y="${6 + r * 5}" width="4" height="5" fill="${accent}"/>`;
  }
  return `<svg viewBox="0 0 48 32" aria-hidden="true"><defs><clipPath id="sc-${id}"><rect x="2" y="6" width="44" height="20" rx="6"/></clipPath></defs>${body}<g clip-path="url(#sc-${id})">${paint}</g><rect x="2" y="6" width="44" height="20" rx="6" fill="none" stroke="${K}" stroke-width="1.5"/></svg>`;
}

// The Design Lab screen: draw the car's side and top, paint it, add stickers, and print templates.
import {
  CarDesign,
  Sticker,
  StickerKind,
  StripeId,
  PALETTE,
  LOCKED_COLORS,
  PRESET_IDS,
  SHAPES,
  PresetShape,
  STATIONS,
  stationX,
  bodyOf,
  carProperties,
  BODY_LENGTH,
  BLOCK_HEIGHT,
  BODY_WIDTH,
  BODY_BOTTOM,
  FRONT_AXLE_X,
  REAR_AXLE_X,
  OZ_TO_G,
} from './car';
import {
  constrain,
  presetToCustom,
  heightLimits,
  widthLimits,
  smooth,
  TOP_PRESETS,
  topPreset,
  STRIPES,
  STICKERS,
  stickerInfo,
  stickerBox,
  clampSticker,
  paintFromSimple,
  normalizeDesign,
  MAX_STICKERS,
  MIN_STICKER,
  MAX_STICKER,
  AXLE_ZONE,
  COLOR_NAMES,
} from './lab';
import { sideView, topView, wheelsSvg, contrast, escXml, stickerSvg } from './art';
import { buildSheets, printSheets, SheetId } from './print';
import { UNLOCKS } from './progress';
import { icon, IconName, shapeIcon, topIcon, stripeIcon } from './icons';

export type LabTab = 'shape' | 'paint' | 'stickers' | 'print';

export interface LabHost {
  design(): CarDesign;
  earned(): Set<string>;
  young(): boolean;
  apply(d: CarDesign): void;
  say(text: string): void;
  click(): void;
}

const L = BODY_LENGTH;
const H = BLOCK_HEIGHT;
const W = BODY_WIDTH;
const SIDE_BOX = { x: -0.3, y: -0.35, w: L + 0.6, h: H + 0.35 + BODY_BOTTOM + 0.15 };
const TOP_BOX = { x: -0.3, y: -W / 2 - 0.3, w: L + 0.6, h: W + 0.6 };

const TABS: { id: LabTab; label: string; ico: IconName; hint: string }[] = [
  { id: 'shape', label: 'Shape', ico: 'pencil', hint: 'Drag your finger along the car to draw its shape. Draw the side, then the top!' },
  { id: 'paint', label: 'Paint', ico: 'brush', hint: 'Pick your colors and a stripe style.' },
  { id: 'stickers', label: 'Stickers', ico: 'sticker', hint: 'Tap a sticker to add it. Then drag it where you want it.' },
  { id: 'print', label: 'Print', ico: 'printer', hint: 'Print real size templates to help you build your real car. Ask a grown-up to help!' },
];

const esc = escXml;
const clone = (d: CarDesign): CarDesign => JSON.parse(JSON.stringify(d));

let host: LabHost;
let root: HTMLElement;
let draft: CarDesign;
let original: CarDesign;
let tab: LabTab = 'shape';
let undo: string[] = [];
let selected = -1;
let placeOn: 'side' | 'top' = 'side';
let sheets: Set<SheetId> = new Set(['cut', 'paint', 'stickers']);
let confirmCancel = false;
let note = '';

export function openLab(h: LabHost, start: LabTab = 'shape') {
  host = h;
  root = document.getElementById('lab')!;
  draft = clone(host.design());
  original = clone(draft);
  tab = start;
  undo = [];
  selected = -1;
  confirmCancel = false;
  note = '';
  root.hidden = false;
  root.innerHTML = `<div class="lab-card" role="dialog" aria-label="Design Lab">
    <header class="lab-head">
      <b class="lab-title">${icon('pencil')}Design Lab</b>
      <nav class="lab-tabs" role="tablist"></nav>
      <div class="lab-head-btns"><button class="btn btn-small" data-lab="cancel">${icon('close')}Cancel</button><button class="btn btn-go btn-small" data-lab="done">${icon('check')}Done</button></div>
    </header>
    <div class="lab-main">
      <div class="lab-stage">
        <div class="lab-view"><div class="lab-view-label">Side</div><svg class="lab-svg" id="labSide" viewBox="${SIDE_BOX.x} ${SIDE_BOX.y} ${SIDE_BOX.w} ${SIDE_BOX.h}"></svg></div>
        <div class="lab-view"><div class="lab-view-label">Top</div><svg class="lab-svg" id="labTop" viewBox="${TOP_BOX.x} ${TOP_BOX.y} ${TOP_BOX.w} ${TOP_BOX.h}"></svg></div>
        <div class="lab-stats" aria-live="polite"></div>
      </div>
      <div class="lab-tools"></div>
    </div>
  </div>`;
  root.querySelector('.lab-head')!.addEventListener('click', onHeadClick);
  root.querySelector('.lab-tools')!.addEventListener('click', onToolClick);
  root.querySelector('.lab-tools')!.addEventListener('input', onToolInput);
  for (const id of ['labSide', 'labTop'] as const) {
    const svg = root.querySelector<SVGSVGElement>('#' + id)!;
    svg.addEventListener('pointerdown', (e) => onPointer(e, svg, id === 'labSide' ? 'side' : 'top', 'down'));
    svg.addEventListener('pointermove', (e) => onPointer(e, svg, id === 'labSide' ? 'side' : 'top', 'move'));
    svg.addEventListener('pointerup', () => endDrag());
    svg.addEventListener('pointercancel', () => endDrag());
  }
  render();
  if (host.young()) host.say(TABS.find((t) => t.id === tab)!.hint);
}

function close() {
  root.hidden = true;
  root.innerHTML = '';
}

// ---------- Editing helpers ----------

function snapshot() {
  undo.push(JSON.stringify(draft));
  if (undo.length > 60) undo.shift();
}

/** Drawing starts from the current shape; a ready-made shape becomes a drawing the first time you change it. */
function ensureCustom() {
  if (draft.shape !== 'custom' || !draft.custom) {
    draft.custom = presetToCustom((draft.shape === 'custom' ? 'wedge' : draft.shape) as PresetShape);
    draft.shape = 'custom';
  }
  return draft.custom;
}

function ensurePaint() {
  if (!draft.paint) draft.paint = paintFromSimple(draft);
  return draft.paint;
}

function have(): Set<string> {
  return host.earned();
}

function stickerLocked(kind: StickerKind): string | null {
  const info = stickerInfo(kind);
  if (!info.unlock || have().has(info.unlock)) return null;
  return UNLOCKS.find((u) => u.value === info.unlock)?.how ?? 'Keep racing';
}

// ---------- Rendering ----------

function render() {
  renderTabs();
  renderViews();
  renderTools();
}

function renderTabs() {
  root.querySelector('.lab-tabs')!.innerHTML = TABS.map(
    (t) => `<button class="tab" role="tab" data-labtab="${t.id}" aria-selected="${t.id === tab}"><span class="ico">${icon(t.ico)}</span>${t.label}</button>`,
  ).join('');
  const cancel = root.querySelector<HTMLButtonElement>('[data-lab="cancel"]')!;
  cancel.innerHTML = confirmCancel ? `${icon('trash')}Throw away changes?` : `${icon('close')}Cancel`;
  cancel.classList.toggle('danger', confirmCancel);
}

function blockOutline(view: 'side' | 'top') {
  return view === 'side'
    ? `<rect x="0" y="0" width="${L}" height="${H}" fill="#fff" fill-opacity="0.55" stroke="#9aa0a6" stroke-width="0.02" stroke-dasharray="0.08 0.05"/>`
    : `<rect x="0" y="${-W / 2}" width="${L}" height="${W}" fill="#fff" fill-opacity="0.55" stroke="#9aa0a6" stroke-width="0.02" stroke-dasharray="0.08 0.05"/>`;
}

function axleZones(view: 'side' | 'top') {
  return [FRONT_AXLE_X, REAR_AXLE_X]
    .map((x) =>
      view === 'top'
        ? `<rect x="${x - AXLE_ZONE}" y="${-W / 2}" width="${AXLE_ZONE * 2}" height="${W}" fill="#ffd6a5" fill-opacity="0.45"/>`
        : `<rect x="${x - 0.4}" y="${H - 0.5}" width="0.8" height="0.5" fill="#ffd6a5" fill-opacity="0.45"/>`,
    )
    .join('');
}

function handles(view: 'side' | 'top') {
  const b = bodyOf(draft);
  let out = '';
  for (let i = 0; i < STATIONS; i++) {
    const x = stationX(i);
    const v = view === 'side' ? H - b.profile(x) : -(b.width ? b.width(x) : W) / 2;
    const locked = view === 'top' ? widthLimits(i)[0] === widthLimits(i)[1] : false;
    out += `<circle cx="${x}" cy="${v.toFixed(3)}" r="0.07" fill="${locked ? '#adb5bd' : '#fb5607'}" stroke="#fff" stroke-width="0.025"/>`;
    if (view === 'top') out += `<circle cx="${x}" cy="${(-v).toFixed(3)}" r="0.05" fill="${locked ? '#adb5bd' : '#fb5607'}" fill-opacity="0.5"/>`;
  }
  return out;
}

function renderViews() {
  const side = root.querySelector('#labSide')!;
  const top = root.querySelector('#labTop')!;
  const shaping = tab === 'shape';
  const interactive = tab === 'stickers';
  side.innerHTML = `${blockOutline('side')}${shaping ? axleZones('side') : ''}${wheelsSvg()}${sideView(draft, { fins: true, outline: true, interactive, selected })}${
    shaping ? handles('side') : ''
  }<text x="0" y="-0.12" class="lab-end">◀ nose</text><text x="${L}" y="-0.12" class="lab-end" text-anchor="end">tail ▶</text>`;
  top.innerHTML = `${blockOutline('top')}${shaping ? axleZones('top') : ''}${topView(draft, { outline: true, interactive, selected })}${shaping ? handles('top') : ''}`;
  root.querySelector('.lab-stage')!.classList.toggle('drawing', shaping);
  renderStats();
}

function stars(n: number) {
  return '●'.repeat(n) + '○'.repeat(5 - n);
}

function renderStats() {
  const p = carProperties(draft);
  const b = bodyOf(draft);
  // 0.30 (needle) .. 0.55 (block): more dots = slips through the air better.
  const slip = Math.max(1, Math.min(5, Math.round(5 - ((b.dragCoefficient - 0.3) / 0.25) * 4)));
  const wood = p.woodG / OZ_TO_G;
  const room = Math.max(0, 5 - (p.massG - p.weightG) / OZ_TO_G);
  root.querySelector('.lab-stats')!.innerHTML = `<span><b>Wood</b> ${wood.toFixed(2)} oz</span>
    <span title="A pointy, low nose pushes less air"><b>Slips through air</b> <i class="dots">${stars(slip)}</i></span>
    <span title="Weight you can add and stay under 5 oz"><b>Room for weights</b> ${room.toFixed(2)} oz</span>`;
}

function swatches(field: 'color' | 'accent' | 'sticker', current: string) {
  const got = have();
  return `<div class="swatches">${PALETTE.map((c) => {
    const locked = LOCKED_COLORS.has(c) && !got.has(c);
    const how = UNLOCKS.find((u) => u.value === c)?.how;
    return `<button class="swatch ${locked ? 'locked' : ''}" style="background:${c}" data-swatch="${field}" data-value="${c}" aria-pressed="${current === c}" aria-label="${locked ? `Locked: ${how}` : COLOR_NAMES[c] ?? c}" title="${locked ? `🔒 ${how}` : COLOR_NAMES[c] ?? ''}" ${locked ? 'disabled' : ''}></button>`;
  }).join('')}</div>`;
}

function stickerThumb(kind: StickerKind) {
  const s: Sticker = { kind, place: 'side', x: 0, y: 0, size: 1, color: kind === 'name' || kind === 'number' ? draft.accent : '#e63946', flip: false };
  if (kind === 'flames') s.color = '#fb5607';
  if (kind === 'bolt') s.color = '#ffbe0b';
  if (kind === 'star') s.color = '#ffbe0b';
  if (s.color === draft.color && kind !== 'flames') s.color = contrast(draft.color);
  const { w } = stickerBox(s, { ...draft, carName: kind === 'name' ? 'Name' : draft.carName });
  const svg = `<svg viewBox="${-w / 2 - 0.05} -0.55 ${w + 0.1} 1.1" aria-hidden="true">${stickerSvgFor(s)}</svg>`;
  return svg;
}

function stickerSvgFor(s: Sticker) {
  // Show the car name sticker as "Name" in the picker so it stays a sensible size.
  return stickerSvg(s, s.kind === 'name' ? { ...draft, carName: 'Name' } : draft, 0, 0, false);
}

function renderTools() {
  const tools = root.querySelector('.lab-tools')!;
  const young = host.young();
  const hint = TABS.find((t) => t.id === tab)!.hint;
  let html = `<p class="hint">${young ? `<button class="btn btn-small hear" data-tool="hear" aria-label="Read it to me">${icon('sound')}</button>` : ''}${hint}</p>`;
  if (note) html += `<p class="lab-note">${note}</p>`;
  if (tab === 'shape') {
    const finNote = draft.shape !== 'custom' && SHAPES[draft.shape as PresetShape]?.fin ? `<p class="hint">Drawing on a ${SHAPES[draft.shape as PresetShape].label} takes off its fin.</p>` : '';
    html += `${finNote}
      <div class="actions tight"><button class="btn btn-small" data-tool="undo" ${undo.length ? '' : 'disabled'}>${icon('undo')}Undo</button><button class="btn btn-small" data-tool="smooth">${icon('smooth')}Smooth</button><button class="btn btn-small" data-tool="reset">${icon('block')}Start over</button></div>
      <h3>Start the side from</h3>
      <div class="choices small">${PRESET_IDS.map((id) => `<button class="choice shape-card" data-tool="preset" data-value="${id}">${shapeIcon(id, draft.color)}${SHAPES[id].label}</button>`).join('')}</div>
      <h3>Start the top from</h3>
      <div class="choices small">${TOP_PRESETS.map((t) => `<button class="choice shape-card" data-tool="toppreset" data-value="${t.id}">${topIcon(t.widths, draft.color)}${t.label}</button>`).join('')}</div>
      <div class="lesson lab-learn"><b>💡 Why shape matters</b>
        <p>${
          young
            ? 'A pointy nose lets air slide past, like a fish swimming. Less wood makes room to add heavy weights at the back!'
            : 'Air drag depends on how much the nose has to shove air aside, so a low, narrow nose helps. Cutting wood away also frees up weight you can put back as tungsten near the tail, where it adds more speed. The orange areas stay thick so the axles have wood to hold on to.'
        }</p></div>`;
  } else if (tab === 'paint') {
    const got = have();
    const stripe = draft.paint?.stripe ?? 'center';
    html += `<h3>Body color</h3>${swatches('color', draft.color)}
      <h3>Stripe color</h3>${swatches('accent', draft.accent)}
      <h3>Stripes</h3><div class="choices small">${STRIPES.map((s) => {
        const locked = s.id === 'checker' && !got.has('checker');
        return `<button class="choice" data-tool="stripe" data-value="${s.id}" aria-pressed="${stripe === s.id}" ${locked ? 'disabled' : ''}><span class="stripe-ico">${stripeIcon(s.id, draft.color, draft.accent)}</span>${locked ? '🔒 ' : ''}${s.label}${locked ? `<small>${UNLOCKS.find((u) => u.value === 'checker')?.how ?? ''}</small>` : ''}</button>`;
      }).join('')}</div>`;
  } else if (tab === 'stickers') {
    const list = draft.paint?.stickers ?? paintFromSimple(draft).stickers;
    const full = list.length >= MAX_STICKERS;
    html += `<div class="seg" role="group" aria-label="Where new stickers go"><span>Put new stickers on the</span>
        <button data-tool="placeOn" data-value="side" aria-pressed="${placeOn === 'side'}">${icon('carSide')}Sides</button><button data-tool="placeOn" data-value="top" aria-pressed="${placeOn === 'top'}">${icon('carTop')}Top</button></div>
      <div class="sticker-grid">${STICKERS.map((s) => {
        const how = stickerLocked(s.kind);
        return `<button class="sticker-btn" data-tool="add" data-value="${s.kind}" ${how || full ? 'disabled' : ''} title="${how ? '🔒 ' + how : s.label}" aria-label="${how ? `Locked: ${how}` : `Add ${s.label}`}">${stickerThumb(s.kind)}<span>${how ? '🔒 ' : ''}${s.label}</span></button>`;
      }).join('')}</div>
      ${full ? `<p class="hint">That's ${MAX_STICKERS} stickers, the most a car can have.</p>` : ''}`;
    const s = list[selected];
    if (s) {
      html += `<div class="sel-box"><h3>${stickerInfo(s.kind).label} sticker</h3>
        <div class="actions tight">
          <button class="btn btn-small" data-tool="size" data-value="-1" ${s.size <= MIN_STICKER ? 'disabled' : ''} aria-label="Smaller">${icon('smaller')}Smaller</button>
          <button class="btn btn-small" data-tool="size" data-value="1" ${s.size >= MAX_STICKER ? 'disabled' : ''} aria-label="Bigger">${icon('bigger')}Bigger</button>
          ${s.kind === 'name' || s.kind === 'number' ? '' : `<button class="btn btn-small" data-tool="flip">${icon('flip')}Flip</button>`}
          <button class="btn btn-small" data-tool="move">${s.place === 'side' ? `${icon('moveUp')}Move to top` : `${icon('moveDown')}Move to sides`}</button>
          <button class="btn btn-small danger" data-tool="delete">${icon('trash')}Remove</button>
        </div>
        ${s.kind === 'number' ? `<div class="stepper"><button data-tool="num" data-value="-1" aria-label="Lower number">−</button><output>${draft.number}</output><button data-tool="num" data-value="1" aria-label="Higher number">+</button></div>` : ''}
        ${s.kind === 'name' ? `<div class="field">Car name<input data-tool="carName" maxlength="18" value="${esc(draft.carName)}"></div>` : ''}
        <h3>Sticker color</h3>${swatches('sticker', s.color)}
        <p class="hint">${s.place === 'side' ? 'Side stickers go on both sides of the car.' : 'This sticker goes on top.'} Size: ${fmtIn(stickerBox(s, draft).w)} × ${fmtIn(stickerBox(s, draft).h)}</p></div>`;
    } else if (list.length) {
      html += `<p class="hint">Tap a sticker on the car to change it.</p>`;
    }
  } else {
    const pages = buildSheets(draft, [...sheets]);
    const hasStickers = (draft.paint ?? paintFromSimple(draft)).stickers.length > 0;
    html += `<div class="print-picks">
        ${pick('cut', 'Cutting guide', 'Trace the side and top onto your block.', 'scissors')}
        ${pick('paint', 'Paint guide', 'Real-size pictures of every side.', 'brush')}
        ${hasStickers ? pick('stickers', 'Sticker sheet', 'Print on sticker paper, or glue them on.', 'sticker') : ''}
      </div>
      <button class="btn btn-go" data-tool="print" ${pages.length ? '' : 'disabled'}>${icon('printer')}Print ${pages.length} page${pages.length === 1 ? '' : 's'}</button>
      <div class="lesson lab-learn"><b>📏 Real size</b><p>Every page has a ruler. Hold a real ruler next to it. If they don't match, print again with the scale set to <b>100%</b> or <b>Actual size</b> (not "Fit to page").</p>
      <p>${young ? 'A grown-up should do all the sawing and drilling.' : 'Ask a grown-up to do the sawing and drilling. Tip: choose "Save as PDF" in the print window to keep a copy.'}</p></div>
      <div class="print-preview">${pages.map((p) => `<div class="pp-page">${p}</div>`).join('')}</div>`;
  }
  tools.innerHTML = html;
}

function pick(id: SheetId, title: string, sub: string, ico: IconName) {
  return `<div class="toggle">${icon(ico, 'ico tico')}<div class="txt"><b>${title}</b><span>${sub}</span></div><button class="switch" role="switch" data-tool="sheet" data-value="${id}" aria-checked="${sheets.has(id)}" aria-label="${title}"></button></div>`;
}

function fmtIn(v: number) {
  const eighths = Math.round(v * 8);
  const whole = Math.floor(eighths / 8);
  let r = eighths % 8;
  let den = 8;
  while (r && r % 2 === 0) {
    r /= 2;
    den /= 2;
  }
  return `${whole ? whole : ''}${whole && r ? ' ' : ''}${r ? `${r}/${den}` : whole ? '' : '0'} in`;
}

// ---------- Events ----------

function onHeadClick(e: Event) {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el) return;
  host.click();
  if (el.dataset.labtab) {
    tab = el.dataset.labtab as LabTab;
    selected = -1;
    note = '';
    confirmCancel = false;
    if (host.young()) host.say(TABS.find((t) => t.id === tab)!.hint);
    render();
    (root.querySelector('.lab-tools') as HTMLElement).scrollTop = 0;
  } else if (el.dataset.lab === 'done') {
    host.apply(normalizeDesign(draft));
    close();
  } else if (el.dataset.lab === 'cancel') {
    if (JSON.stringify(draft) === JSON.stringify(original) || confirmCancel) close();
    else {
      confirmCancel = true;
      renderTabs();
    }
  }
}

function onToolClick(e: Event) {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el || el.hasAttribute('disabled')) return;
  const t = el.dataset.tool;
  const v = el.dataset.value ?? '';
  const sw = el.dataset.swatch;
  host.click();
  confirmCancel = false;
  note = '';
  if (sw) {
    snapshot();
    if (sw === 'sticker') {
      const s = ensurePaint().stickers[selected];
      if (s) s.color = v;
    } else {
      draft[sw as 'color' | 'accent'] = v;
      if (tab === 'paint') ensurePaint();
    }
  } else if (t === 'hear') {
    host.say(TABS.find((x) => x.id === tab)!.hint);
    return;
  } else if (t === 'undo') {
    const prev = undo.pop();
    if (prev) draft = JSON.parse(prev);
    selected = -1;
  } else if (t === 'smooth') {
    snapshot();
    const c = ensureCustom();
    draft.custom = constrain({ side: smooth(c.side), top: smooth(c.top) });
  } else if (t === 'reset') {
    snapshot();
    draft.custom = presetToCustom('block');
    draft.shape = 'custom';
  } else if (t === 'preset') {
    snapshot();
    const c = ensureCustom();
    draft.custom = constrain({ side: presetToCustom(v as PresetShape).side, top: c.top });
  } else if (t === 'toppreset') {
    snapshot();
    draft.custom = topPreset(v, ensureCustom());
  } else if (t === 'stripe') {
    snapshot();
    ensurePaint().stripe = v as StripeId;
  } else if (t === 'placeOn') {
    placeOn = v as 'side' | 'top';
  } else if (t === 'add') {
    snapshot();
    const p = ensurePaint();
    const kind = v as StickerKind;
    let color = kind === 'flames' ? '#fb5607' : kind === 'bolt' || kind === 'star' ? '#ffbe0b' : draft.accent;
    if (color === draft.color) color = contrast(draft.color) === '#ffffff' ? '#ffffff' : '#22223b';
    const b = bodyOf(draft);
    // Spread new stickers out so they don't land on top of each other.
    const x = [3.6, 1.8, 5.4, 2.7, 4.5, 1.2, 6.0, 3.0][p.stickers.length % 8];
    const size = kind === 'name' ? 0.3 : placeOn === 'side' ? Math.max(MIN_STICKER, Math.min(0.6, b.profile(x) * 0.7)) : 0.6;
    const y = placeOn === 'side' ? Math.max(size / 2, b.profile(x) / 2) : 0;
    p.stickers.push(clampSticker({ kind, place: placeOn, x, y, size, color, flip: false }));
    selected = p.stickers.length - 1;
  } else if (t === 'size' || t === 'flip' || t === 'delete' || t === 'move' || t === 'num') {
    snapshot();
    const p = ensurePaint();
    const s = p.stickers[selected];
    if (!s) return render();
    if (t === 'size') s.size = Math.max(MIN_STICKER, Math.min(MAX_STICKER, s.size + Number(v) * 0.125));
    if (t === 'flip') s.flip = !s.flip;
    if (t === 'num') draft.number = Math.max(0, Math.min(99, draft.number + Number(v)));
    if (t === 'move') {
      s.place = s.place === 'side' ? 'top' : 'side';
      s.y = s.place === 'side' ? bodyOf(draft).profile(s.x) / 2 : 0;
    }
    if (t === 'delete') {
      p.stickers.splice(selected, 1);
      selected = -1;
    } else p.stickers[selected] = clampSticker(s);
  } else if (t === 'sheet') {
    if (sheets.has(v as SheetId)) sheets.delete(v as SheetId);
    else sheets.add(v as SheetId);
  } else if (t === 'print') {
    printSheets(buildSheets(normalizeDesign(draft), [...sheets]));
    return;
  }
  render();
}

function onToolInput(e: Event) {
  const el = e.target as HTMLInputElement;
  if (el.dataset.tool === 'carName') {
    draft.carName = el.value;
    renderViews();
  }
}

// ---------- Drawing and dragging ----------

let drag: { mode: 'draw' | 'sticker'; view: 'side' | 'top'; last: number; dx: number; dy: number } | null = null;

function toInches(e: PointerEvent, svg: SVGSVGElement) {
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

function setStation(view: 'side' | 'top', i: number, raw: number) {
  const c = draft.custom!;
  if (view === 'side') {
    const [a, b] = heightLimits(i);
    c.side[i] = Math.round(Math.max(a, Math.min(b, raw)) * 32) / 32;
  } else {
    const [a, b] = widthLimits(i);
    c.top[i] = Math.round(Math.max(a, Math.min(b, raw)) * 32) / 32;
  }
}

function drawAt(view: 'side' | 'top', x: number, y: number) {
  const i = Math.max(0, Math.min(STATIONS - 1, Math.round((x / L) * (STATIONS - 1))));
  const value = view === 'side' ? H - y : Math.abs(y) * 2;
  const from = drag && drag.last >= 0 ? drag.last : i;
  const c = draft.custom!;
  const fromVal = view === 'side' ? c.side[from] : c.top[from];
  // Fill in any stations the finger skipped over.
  const steps = Math.abs(i - from);
  for (let k = 0; k <= steps; k++) {
    const j = from + Math.sign(i - from) * k;
    const t = steps ? k / steps : 1;
    setStation(view, j, j === from && steps ? fromVal : fromVal + (value - fromVal) * t);
  }
  if (drag) drag.last = i;
}

function onPointer(e: PointerEvent, svg: SVGSVGElement, view: 'side' | 'top', phase: 'down' | 'move') {
  const pt = toInches(e, svg);
  if (phase === 'down') {
    confirmCancel = false;
    if (tab === 'shape') {
      e.preventDefault();
      snapshot();
      ensureCustom();
      svg.setPointerCapture(e.pointerId);
      drag = { mode: 'draw', view, last: -1, dx: 0, dy: 0 };
      drawAt(view, pt.x, pt.y);
      renderViews();
    } else if (tab === 'stickers') {
      const hit = (e.target as Element).closest('[data-sticker]');
      if (hit) {
        e.preventDefault();
        snapshot();
        const p = ensurePaint();
        selected = Number(hit.getAttribute('data-sticker'));
        const s = p.stickers[selected];
        const cy = view === 'side' ? H - s.y : -s.y;
        drag = { mode: 'sticker', view, last: 0, dx: s.x - pt.x, dy: cy - pt.y };
        svg.setPointerCapture(e.pointerId);
      } else {
        selected = -1;
      }
      renderViews();
      renderTools();
    }
    return;
  }
  if (!drag || drag.view !== view) return;
  e.preventDefault();
  if (drag.mode === 'draw') {
    drawAt(view, pt.x, pt.y);
  } else {
    const s = draft.paint!.stickers[selected];
    if (!s) return;
    const nx = pt.x + drag.dx;
    const ny = pt.y + drag.dy;
    draft.paint!.stickers[selected] = clampSticker({ ...s, x: nx, y: view === 'side' ? H - ny : -ny });
  }
  renderViews();
}

function endDrag() {
  if (drag?.mode === 'sticker') renderTools();
  if (drag?.mode === 'draw') renderTools();
  drag = null;
}


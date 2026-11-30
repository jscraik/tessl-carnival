import { canvasFont, theme } from '../carnival';
import { palette } from './palette';
import {
  CART_KINDS,
  SUPPLY_KINDS,
  toScreen,
  type BoothSlot,
  type MidwayMap,
  type Point,
  type Prop,
  type Rect,
  type Walker,
} from './world';

/**
 * Flat, isometric vector drawing for the midway, in world pixels. The caller
 * sets up the canvas transform for the camera and zoom.
 */

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];

/** A tile position, `z` pixels above the ground, in world pixels. */
function at(x: number, y: number, z = 0): Pt {
  const s = toScreen(x, y);
  return [s.x, s.y - z];
}

/** Screen size of a one-tile radius circle lying on the ground. */
const ISO_RX = 16 * Math.SQRT2;
const ISO_RY = 8 * Math.SQRT2;

function poly(ctx: Ctx, points: readonly Pt[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx: Ctx, points: readonly Pt[], color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

/** A tile-aligned box, `z` pixels off the ground and `h` pixels tall. */
function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  if (h > 0) {
    poly(
      ctx,
      [at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)],
      left,
    );
    poly(
      ctx,
      [at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h)],
      right,
    );
  }
  poly(
    ctx,
    [at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)],
    top,
  );
}

/** A vertical wall from one ground point to another, in alternating colour strips. */
function stripedWall(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  h: number,
  strips: number,
  colors: readonly string[],
) {
  for (let i = 0; i < strips; i++) {
    const s0 = i / strips;
    const s1 = (i + 1) / strips;
    const x0 = lerp(a.x, b.x, s0);
    const y0 = lerp(a.y, b.y, s0);
    const x1 = lerp(a.x, b.x, s1);
    const y1 = lerp(a.y, b.y, s1);
    poly(
      ctx,
      [at(x0, y0, z), at(x1, y1, z), at(x1, y1, z + h), at(x0, y0, z + h)],
      colors[i % colors.length],
    );
  }
}

/** A scalloped trim hanging from an edge. */
function scallops(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let i = 0; i < count; i++) {
    const p0 = at(lerp(a.x, b.x, i / count), lerp(a.y, b.y, i / count), z);
    const p1 = at(lerp(a.x, b.x, (i + 1) / count), lerp(a.y, b.y, (i + 1) / count), z);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + depth * 2, p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

/** Little triangular flags hanging along a line of screen points. */
function flags(ctx: Ctx, points: readonly Pt[], t: number, size = 5, phase = 0) {
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const flutter = Math.sin(t * 4 + i * 0.9 + phase) * 1.2;
    ctx.fillStyle = palette.bunting[n++ % palette.bunting.length];
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo((x0 + x1) / 2 + flutter, (y0 + y1) / 2 + size * 1.4);
    ctx.closePath();
    ctx.fill();
  }
}

function flag(ctx: Ctx, x: number, y: number, t: number, color: string, size = 1) {
  stroke(
    ctx,
    [
      [x, y],
      [x, y - 14 * size],
    ],
    palette.metalShade,
    1.2,
  );
  const wave = Math.sin(t * 5 + x * 0.1) * 1.5 * size;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 14 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 16 * size + wave, x + 12 * size, y - 14 * size);
  ctx.lineTo(x + 9 * size, y - 11 * size + wave * 0.5);
  ctx.lineTo(x + 12 * size, y - 8 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 10 * size + wave, x, y - 8 * size);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws on a vertical plane facing down-left (parallel to the x axis), so
 * signs and wheels sit in the scene. Local x runs along the plane, local y down.
 */
function onPlane(ctx: Ctx, origin: Pt, paint: () => void) {
  ctx.save();
  ctx.transform(0.894, 0.447, 0, 1, origin[0], origin[1]);
  paint();
  ctx.restore();
}

/** A wooden sign with text, in plane-local coordinates centred on (0, 0). */
function signBoard(
  ctx: Ctx,
  text: string,
  width: number,
  height: number,
  colors: { board: string; edge: string; text: string },
  glow = false,
) {
  ctx.fillStyle = colors.edge;
  ctx.beginPath();
  ctx.roundRect(-width / 2 - 2, -height / 2 - 2, width + 4, height + 4, 4);
  ctx.fill();
  ctx.fillStyle = colors.board;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 3);
  ctx.fill();
  if (glow) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = canvasFont('small', 'bold');
  const fit = Math.min(
    (height * 0.62) / theme.font.small,
    (width - 8) / ctx.measureText(text).width,
  );
  ctx.save();
  ctx.scale(fit, fit);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// ── Ground ────────────────────────────────────────────────────────────────

/** The world-pixel height of the horizon; the field runs off to it. */
export const HORIZON = -24;

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rectPoints(r: Rect, lift = 0): Pt[] {
  return [
    at(r.x, r.y, lift),
    at(r.x + r.w, r.y, lift),
    at(r.x + r.w, r.y + r.h, lift),
    at(r.x, r.y + r.h, lift),
  ];
}

/** The world-pixel box the pre-drawn ground layer covers. */
export function groundBounds(map: MidwayMap): Box {
  return {
    left: -map.height * 16 - 64,
    right: map.width * 16 + 64,
    top: -64,
    bottom: (map.width + map.height) * 8 + 4,
  };
}

/** The snowy field round the yard, filling the view from the horizon down. */
export function drawField(ctx: Ctx, view: Box) {
  ctx.fillStyle = palette.haze;
  ctx.fillRect(view.left, HORIZON, view.right - view.left, 6);
  ctx.fillStyle = palette.snowShade;
  ctx.fillRect(view.left, HORIZON + 6, view.right - view.left, Math.max(0, view.bottom - HORIZON));
}

/**
 * The most pixels the ground layer may use. Safari refuses canvases over
 * 16,777,216 pixels, and a long midway on a sharp screen would pass that.
 */
const MAX_GROUND_PIXELS = 16_000_000;

export interface GroundLayer {
  canvas: HTMLCanvasElement;
  /** Device pixels per world pixel the layer was drawn at. */
  scale: number;
}

/**
 * Draws the parts of the ground that never change (the snow, the trodden
 * tracks, the pines and the wall's back two sides) once, onto an off-screen canvas covering
 * groundBounds(map). It uses `scale` device pixels per world pixel, or less
 * when that would make the canvas too big, so its size stays bounded however
 * long the midway grows.
 */
export function drawGroundLayer(map: MidwayMap, wanted: number): GroundLayer {
  const bounds = groundBounds(map);
  const area = (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
  const scale = Math.min(wanted, Math.sqrt(MAX_GROUND_PIXELS / area));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((bounds.right - bounds.left) * scale);
  canvas.height = Math.ceil((bounds.bottom - bounds.top) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);

  // Fresh snow inside the wall, lying a little deeper than on the tracks.
  poly(ctx, rectPoints({ x: 0, y: 0, w: map.width, h: map.height }), palette.snow);
  for (const path of map.paths) poly(ctx, rectPoints(path, 3), palette.snowEdge);
  for (const path of map.paths) poly(ctx, rectPoints(path), palette.track);

  // Where the snow is packed hardest, the darker ground shows through.
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.ground[y * map.width + x] !== 'path') continue;
      const [px, py] = at(x + 0.2 + hash(x, y, 3) * 0.6, y + 0.2 + hash(x, y, 4) * 0.6);
      if (hash(x, y, 7) < 0.4) oval(ctx, px, py, 3 + hash(x, y, 5) * 4, 1.5, palette.trackDark);
    }
  }

  drawTracks(ctx, map);

  // Footprints, and drifts and sparkles in the untrodden snow.
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      const [px, py] = at(x + hash(x, y, 1), y + hash(x, y, 2));
      if (map.ground[y * map.width + x] === 'path') {
        if (hash(x, y, 10) > 0.6) continue;
        oval(ctx, px - 1.5, py, 1, 0.6, palette.trackDark);
        oval(ctx, px + 1.5, py + 2, 1, 0.6, palette.trackDark);
      } else if (hash(x, y) < 0.35) {
        oval(ctx, px, py, 6, 2, palette.snowShade);
        oval(ctx, px - 1, py - 0.8, 4, 1.2, palette.snowLight);
      }
    }
  }

  // Snowy pines out in the field behind the yard.
  for (let i = 0; i < map.width; i += 2) tree(ctx, i + 0.5 + hash(i, 1) * 0.6, -1.4 - hash(i, 2));
  for (let i = 2; i < map.height; i += 2) tree(ctx, -1.4 - hash(1, i), i + 0.5 + hash(2, i) * 0.6);

  // The far walls stand tall, broken by a square tower behind the stalls.
  stoneWall(ctx, { x: 0, y: 0, w: map.width, h: 1 }, FAR_WALL);
  stoneWall(ctx, { x: 0, y: 0, w: 1, h: map.height }, FAR_WALL);
  tower(ctx, map.width - 8, -0.8);
  return { canvas, scale };
}

/** A smooth line through tile positions, as screen points `z` pixels up. */
function smoothLine(points: readonly Point[], offset = 0, steps = 6): Pt[] {
  const line: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      // Catmull-Rom through p1 and p2, and its direction for the offset.
      const u = k / steps;
      const spline = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (c - a) * u +
          (2 * a - 5 * b + 4 * c - d) * u * u +
          (3 * b - a - 3 * c + d) * u ** 3);
      const slope = (a: number, b: number, c: number, d: number) =>
        0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * u + 3 * (3 * b - a - 3 * c + d) * u * u);
      const x = spline(p0.x, p1.x, p2.x, p3.x);
      const y = spline(p0.y, p1.y, p2.y, p3.y);
      const dx = slope(p0.x, p1.x, p2.x, p3.x);
      const dy = slope(p0.y, p1.y, p2.y, p3.y);
      const length = Math.hypot(dx, dy) || 1;
      line.push(at(x - (dy / length) * offset, y + (dx / length) * offset));
    }
  }
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  const length = Math.hypot(last.x - before.x, last.y - before.y) || 1;
  line.push(
    at(
      last.x - ((last.y - before.y) / length) * offset,
      last.y + ((last.x - before.x) / length) * offset,
    ),
  );
  return line;
}

/**
 * Where traffic has shaped the snow: a cart's two ruts from the gate to the
 * storehouse, slush where people queue at the stalls, a narrow boot trail to
 * the archery shelter and a fainter one into the godswood.
 */
function drawTracks(ctx: Ctx, map: MidwayMap) {
  const { ruts, trail, godswood, queues } = map.tracks;

  for (const queue of queues) {
    poly(ctx, rectPoints(queue), palette.slush);
    for (let i = 0; i < 9; i++) {
      const [px, py] = at(
        queue.x + 0.15 + hash(i, queue.x, 21) * (queue.w - 0.3),
        queue.y + 0.15 + hash(i, queue.y, 22) * (queue.h - 0.3),
      );
      oval(
        ctx,
        px,
        py,
        3 + hash(i, queue.x, 23) * 4,
        1.4 + hash(i, queue.y, 24),
        palette.slushDark,
      );
      if (i % 3 === 0) oval(ctx, px + 3, py - 1, 2.4, 0.9, palette.snowShade);
    }
  }

  // The packed band between the ruts, then the two ruts cut down to the earth.
  stroke(ctx, smoothLine(ruts), palette.snowEdge, 14);
  for (const side of [-0.28, 0.28]) {
    const line = smoothLine(ruts, side);
    stroke(ctx, line, palette.slushDark, 4.5);
    stroke(ctx, line, palette.trackDark, 2.4);
  }

  for (const [route, band, prints] of [
    [trail, palette.track, palette.trackDark],
    [godswood, palette.snowShade, palette.snowEdge],
  ] as const) {
    const line = smoothLine(route);
    stroke(ctx, line, band, 4);
    line.forEach(([x, y], i) => {
      if (i % 2) oval(ctx, x + (i % 4 === 1 ? -1.6 : 1.6), y, 1, 0.6, prints);
    });
  }
}

/** A pine with snow lying on each tier of its branches. */
function tree(ctx: Ctx, x: number, y: number) {
  const [px, py] = at(x, y);
  oval(ctx, px + 4, py + 1, 12, 5, palette.shadow);
  poly(
    ctx,
    [
      [px - 1.5, py],
      [px + 1.5, py],
      [px + 1.5, py - 8],
      [px - 1.5, py - 8],
    ],
    palette.woodDark,
  );
  for (let tier = 0; tier < 3; tier++) {
    const base = py - 6 - tier * 9;
    const half = 11 - tier * 3;
    poly(
      ctx,
      [
        [px - half, base],
        [px + half, base],
        [px, base - 14],
      ],
      palette.pineDark,
    );
    poly(
      ctx,
      [
        [px - half, base],
        [px, base - 14],
        [px, base],
      ],
      palette.pine,
    );
    poly(
      ctx,
      [
        [px - half + 1, base],
        [px - half * 0.4, base - 3],
        [px + half * 0.3, base - 1.5],
        [px + half - 1, base],
        [px + half * 0.2, base + 1],
      ],
      palette.snow,
    );
  }
  poly(
    ctx,
    [
      [px - 2.5, py - 38],
      [px, py - 42],
      [px + 2.5, py - 38],
    ],
    palette.snowLight,
  );
}

/** How high the far walls stand; the near walls stay low enough to see over. */
const FAR_WALL = 28;
const NEAR_WALL = 11;

/** A dry-stone wall `h` pixels high, with snow along its top and drifted against its foot. */
function stoneWall(ctx: Ctx, area: Rect, h = NEAR_WALL) {
  const x = area.x + 0.15;
  const y = area.y + 0.15;
  const w = area.w - 0.3;
  const d = area.h - 0.3;
  poly(ctx, rectPoints({ x: x - 0.12, y: y - 0.12, w: w + 0.24, h: d + 0.24 }), palette.snowShade);
  box(ctx, x, y, w, d, 0, h, palette.stone, palette.stoneShade, palette.stoneDark);
  courses(
    ctx,
    x,
    y,
    w,
    d,
    Array.from({ length: Math.floor((h - 1) / 4) }, (_, i) => 4 + i * 4),
  );
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    w + 0.1,
    d + 0.1,
    h,
    2.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
  // A tall wall has battlements along its top.
  if (h > NEAR_WALL) {
    const length = Math.max(w, d);
    for (let i = 0.2; i < length - 0.3; i += 0.7) {
      const mx = w >= d ? x + i : x;
      const my = w >= d ? y : y + i;
      const mw = w >= d ? 0.35 : w;
      const md = w >= d ? d : 0.35;
      box(ctx, mx, my, mw, md, h + 2.5, 6, palette.stone, palette.stoneShade, palette.stoneDark);
      box(
        ctx,
        mx - 0.02,
        my - 0.02,
        mw + 0.04,
        md + 0.04,
        h + 8.5,
        1.5,
        palette.snowLight,
        palette.snow,
        palette.snowShade,
      );
    }
  }
  // Drifts banked against the foot of the wall.
  const drifts = Math.max(1, Math.round(w + d));
  for (let i = 0; i < drifts; i++) {
    const s = (i + 0.5) / drifts;
    const p = w >= d ? at(x + s * w, y + d + 0.05) : at(x + w + 0.05, y + s * d);
    oval(ctx, p[0], p[1] - 1, 7 + hash(i, area.x + area.y) * 5, 3, palette.snow);
  }
}

/** A square stone tower rising out of the far wall, with a lit arrow slit and battlements. */
function tower(ctx: Ctx, x: number, y: number) {
  const w = 1.8;
  const d = 1.8;
  const h = 92;
  poly(ctx, rectPoints({ x: x - 0.1, y: y - 0.1, w: w + 0.4, h: d + 0.4 }), palette.snowShade);
  box(ctx, x, y, w, d, 0, h, palette.stone, palette.stoneShade, palette.stoneDark);
  courses(
    ctx,
    x,
    y,
    w,
    d,
    Array.from({ length: 11 }, (_, i) => 8 + i * 8),
  );
  for (const z of [44, 70]) {
    poly(
      ctx,
      [
        at(x + 0.84, y + d, z),
        at(x + 0.96, y + d, z),
        at(x + 0.96, y + d, z + 12),
        at(x + 0.84, y + d, z + 12),
      ],
      palette.opening,
    );
    poly(
      ctx,
      [
        at(x + w, y + 0.84, z),
        at(x + w, y + 0.96, z),
        at(x + w, y + 0.96, z + 12),
        at(x + w, y + 0.84, z + 12),
      ],
      palette.goldShade,
    );
  }
  box(
    ctx,
    x - 0.12,
    y - 0.12,
    w + 0.24,
    d + 0.24,
    h,
    4,
    palette.stone,
    palette.stoneShade,
    palette.stoneDark,
  );
  box(
    ctx,
    x - 0.12,
    y - 0.12,
    w + 0.24,
    d + 0.24,
    h + 4,
    2,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
  // Battlements round the top: the back two sides first, then the front two.
  const merlons: [number, number][] = [];
  for (let i = 0; i < 4; i++)
    merlons.push([x - 0.12 + i * 0.6, y - 0.12], [x - 0.12, y - 0.12 + i * 0.6]);
  for (let i = 0; i < 4; i++)
    merlons.push([x - 0.12 + i * 0.6, y + d - 0.18], [x + w - 0.18, y - 0.12 + i * 0.6]);
  for (const [mx, my] of merlons) {
    box(ctx, mx, my, 0.3, 0.3, h + 6, 8, palette.stone, palette.stoneShade, palette.stoneDark);
    box(
      ctx,
      mx - 0.02,
      my - 0.02,
      0.34,
      0.34,
      h + 14,
      1.5,
      palette.snowLight,
      palette.snow,
      palette.snowShade,
    );
  }
  const top = at(x + w / 2, y + d / 2, h + 6);
  flag(ctx, top[0], top[1], 0, palette.grey, 1.4);
}

/** The wall's front two sides, which can stand in front of anything. */
export function drawFrontWall(ctx: Ctx, map: MidwayMap) {
  const h = map.height - 1;
  stoneWall(ctx, { x: map.width - 1, y: 1, w: 1, h: map.height - 1 });
  stoneWall(ctx, { x: 1, y: h, w: map.avenueX - 1, h: 1 });
  stoneWall(ctx, { x: map.avenueX + 2, y: h, w: map.width - map.avenueX - 3, h: 1 });
}

// ── Striped canvas ────────────────────────────────────────────────────────

interface Stripes {
  a: string;
  aShade: string;
  b: string;
  bShade: string;
}

const GOLD: Stripes = {
  a: palette.straw,
  aShade: palette.strawShade,
  b: palette.cream,
  bShade: palette.creamShade,
};
const BLUE: Stripes = {
  a: palette.grey,
  aShade: palette.greyShade,
  b: palette.cream,
  bShade: palette.creamShade,
};

// ── The courtyard's buildings and the godswood ────────────────────────────

/** Courses of stone along the two faces of a box that face the viewer. */
function courses(ctx: Ctx, x: number, y: number, w: number, d: number, heights: readonly number[]) {
  ctx.strokeStyle = palette.stoneDark;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (const z of heights) {
    const a = at(x, y + d, z);
    const b = at(x + w, y + d, z);
    const c = at(x + w, y, z);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
  }
  ctx.stroke();
}

interface Hall {
  /** The ridge runs from u0 to u1, and the gable end at u1 faces us. */
  u0: number;
  u1: number;
  /** The walls either side of the ridge stand at v0 and v1. */
  v0: number;
  v1: number;
  wall: number;
  roof: number;
  /** True when the ridge runs along the x axis, false for the y axis. */
  alongX: boolean;
  /** How high the stone footing under the timber stands. */
  footing: number;
  /** Half the width of the door in the gable end, in tiles, and its height. */
  door: [number, number];
}

/**
 * A log-built hall with a steep, snow-covered gable roof. Returns its own
 * point function, so callers can add windows and chimneys in the same frame.
 */
function timberHall(ctx: Ctx, hall: Hall) {
  const { u0, u1, v0, v1, wall, roof, alongX, footing } = hall;
  const p = (u: number, v: number, z = 0): Pt => (alongX ? at(u, v, z) : at(v, u, z));
  const tile = (u: number, v: number): Point => (alongX ? { x: u, y: v } : { x: v, y: u });
  const vm = (v0 + v1) / 2;
  const half = (v1 - v0) / 2;
  const eave = 0.22;
  const ridge = wall + roof;
  const top = (v: number) => wall + roof * (1 - Math.abs(v - vm) / half);
  // The face that runs along x is lit; the face along y is in shade.
  const gableColor = alongX ? palette.wood : palette.woodLight;
  const sideColor = alongX ? palette.woodLight : palette.wood;

  poly(
    ctx,
    [p(u0 + 0.3, v0 + 0.3), p(u1 + 0.3, v0 + 0.3), p(u1 + 0.3, v1 + 0.3), p(u0 + 0.3, v1 + 0.3)],
    palette.shadow,
  );
  // The back of the roof, mostly hidden behind the front.
  poly(
    ctx,
    [
      p(u0 - 0.1, v0 - eave, wall - 3),
      p(u1 + 0.1, v0 - eave, wall - 3),
      p(u1 + 0.1, vm, ridge),
      p(u0 - 0.1, vm, ridge),
    ],
    palette.snowShade,
  );

  // The gable end, logs up to the eaves and upright boards above.
  poly(
    ctx,
    [p(u1, v1, 0), p(u1, v0, 0), p(u1, v0, wall), p(u1, vm, ridge), p(u1, v1, wall)],
    gableColor,
  );
  // The long wall.
  poly(ctx, [p(u0, v1, 0), p(u1, v1, 0), p(u1, v1, wall), p(u0, v1, wall)], sideColor);
  ctx.strokeStyle = palette.woodDark;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let z = footing + 4; z < wall; z += 4) {
    for (const [a, b] of [
      [p(u1, v0, z), p(u1, v1, z)],
      [p(u0, v1, z), p(u1, v1, z)],
    ]) {
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
  }
  for (let i = 1; i < 8; i++) {
    const v = lerp(v0, v1, i / 8);
    const a = p(u1, v, wall);
    const b = p(u1, v, top(v));
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  // Log ends crossing at the corner.
  for (let z = footing + 2; z < wall; z += 4) {
    const [cx, cy] = p(u1 + 0.04, v1 + 0.04, z);
    oval(ctx, cx, cy, 2, 1.6, palette.board);
  }
  if (footing > 0) {
    poly(
      ctx,
      [p(u1, v1, 0), p(u1, v0, 0), p(u1, v0, footing), p(u1, v1, footing)],
      alongX ? palette.stoneShade : palette.stone,
    );
    poly(
      ctx,
      [p(u0, v1, 0), p(u1, v1, 0), p(u1, v1, footing), p(u0, v1, footing)],
      alongX ? palette.stone : palette.stoneShade,
    );
  }

  // The door, in the gable end.
  const [dw, dh] = hall.door;
  poly(
    ctx,
    [
      p(u1, vm + dw, 0),
      p(u1, vm - dw, 0),
      p(u1, vm - dw, dh),
      p(u1, vm, dh + 3),
      p(u1, vm + dw, dh),
    ],
    palette.opening,
  );
  stroke(
    ctx,
    [
      p(u1, vm + dw, 0),
      p(u1, vm + dw, dh),
      p(u1, vm, dh + 3),
      p(u1, vm - dw, dh),
      p(u1, vm - dw, 0),
    ],
    palette.woodDark,
    1.6,
  );

  // The barge board along the back half of the gable, with snow along its top.
  poly(
    ctx,
    [
      p(u1 + 0.1, vm, ridge),
      p(u1 + 0.1, v0 - eave, wall - 3),
      p(u1 + 0.1, v0 - eave, wall - 6),
      p(u1 + 0.1, vm, ridge - 3),
    ],
    palette.woodDark,
  );
  stroke(ctx, [p(u1 + 0.1, v0 - eave, wall - 2), p(u1 + 0.1, vm, ridge + 1)], palette.snow, 2.4);

  // The front of the roof, under a thick layer of snow.
  poly(
    ctx,
    [
      p(u0 - 0.1, v1 + eave, wall - 3),
      p(u1 + 0.1, v1 + eave, wall - 3),
      p(u1 + 0.1, vm, ridge),
      p(u0 - 0.1, vm, ridge),
    ],
    palette.snow,
  );
  poly(
    ctx,
    [
      p(u0 - 0.1, v1 + eave, wall - 3),
      p(u1 + 0.1, v1 + eave, wall - 3),
      p(u1 + 0.1, v1 + eave, wall - 6),
      p(u0 - 0.1, v1 + eave, wall - 6),
    ],
    palette.woodDark,
  );
  poly(
    ctx,
    [
      p(u1 + 0.1, v1 + eave, wall - 3),
      p(u1 + 0.1, vm, ridge),
      p(u1 + 0.1, vm, ridge - 3),
      p(u1 + 0.1, v1 + eave, wall - 6),
    ],
    palette.woodDark,
  );
  // Snow curling over the eaves, and icicles under them.
  const length = u1 - u0 + 0.2;
  const drips = Math.round(length * 4);
  scallops(ctx, tile(u0 - 0.1, v1 + eave), tile(u1 + 0.1, v1 + eave), wall - 3, drips, 1.5, [
    palette.snowLight,
    palette.snow,
  ]);
  for (let i = 0; i < drips; i += 2) {
    const [ix, iy] = p(u0 + ((i + 0.5) / drips) * length, v1 + eave, wall - 6);
    poly(
      ctx,
      [
        [ix - 1, iy],
        [ix + 1, iy],
        [ix, iy + 3 + hash(i, u0 * 7) * 4],
      ],
      palette.metal,
    );
  }
  stroke(
    ctx,
    [p(u1 + 0.1, v1 + eave, wall - 2), p(u1 + 0.1, vm, ridge + 1)],
    palette.snowLight,
    2.4,
  );
  stroke(ctx, [p(u0 - 0.1, vm, ridge + 1), p(u1 + 0.1, vm, ridge + 1)], palette.snowLight, 3);
  return p;
}

/** A small window, lit from inside, on the hall's long wall at `u`. */
function hallWindow(ctx: Ctx, p: (u: number, v: number, z?: number) => Pt, u: number, v: number) {
  const corners = [p(u - 0.18, v, 14), p(u + 0.18, v, 14), p(u + 0.18, v, 22), p(u - 0.18, v, 22)];
  poly(ctx, corners, palette.gold);
  stroke(ctx, [...corners, corners[0]], palette.woodDark, 1.4);
  const [a, b] = [p(u, v, 14), p(u, v, 22)];
  stroke(ctx, [a, b], palette.woodDark, 0.8);
}

/**
 * The great hall at the head of the avenue: the tallest building in the yard,
 * on a stone footing, its doors facing down the avenue to the gate and smoke
 * rising from its chimney.
 */
function greatHall(ctx: Ctx, prop: Prop, t: number) {
  const x0 = prop.x + 0.25;
  const x1 = prop.x + prop.w - 0.25;
  const y0 = prop.y + 0.2;
  const y1 = prop.y + prop.h - 0.35;
  const wall = 30;
  const roof = 48;
  const hall: Hall = {
    u0: y0,
    u1: y1,
    v0: x0,
    v1: x1,
    wall,
    roof,
    alongX: false,
    footing: 8,
    door: [0.45, 22],
  };

  // The chimney stands on the back slope, so it goes in before the hall.
  const chimney = { x: x0 + 0.55, y: y0 + 0.7 };
  box(
    ctx,
    chimney.x,
    chimney.y,
    0.45,
    0.45,
    wall + 10,
    roof + 4,
    palette.stoneDark,
    palette.stoneShade,
    palette.stoneDark,
  );
  const p = timberHall(ctx, hall);
  box(
    ctx,
    chimney.x - 0.04,
    chimney.y - 0.04,
    0.53,
    0.53,
    wall + roof + 12,
    2,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
  for (const u of [y0 + 0.6, y0 + 1.5, y0 + 2.4]) hallWindow(ctx, p, u, x1);
  // Firelight spilling from the open doors.
  const [gx, gy] = p(y1 + 0.1, (x0 + x1) / 2, 0);
  oval(ctx, gx, gy + 2, 16, 5, palette.glow);
  // Smoke drifting up from the chimney.
  const [sx, sy] = at(chimney.x + 0.22, chimney.y + 0.22, wall + roof + 14);
  for (let i = 0; i < 4; i++) {
    const rise = (t * 6 + i * 9) % 36;
    const fade = 1 - rise / 36;
    ctx.save();
    ctx.globalAlpha *= fade;
    oval(ctx, sx + rise * 0.4, sy - rise, 3 + rise * 0.15, 2.4 + rise * 0.1, palette.cloudShade);
    ctx.restore();
  }
}

/** A stack of split logs against a wall, ends facing us. */
function woodpile(ctx: Ctx, x: number, y: number, w: number) {
  box(ctx, x, y, w, 0.35, 0, 9, palette.woodLight, palette.wood, palette.woodDark);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 * w; i++) {
      const [lx, ly] = at(x + (i + 0.5) / 3 + (row % 2) * 0.08, y + 0.36, 2 + row * 3);
      oval(ctx, lx, ly, 1.5, 1.3, palette.board);
    }
  }
  box(
    ctx,
    x - 0.03,
    y - 0.03,
    w + 0.06,
    0.41,
    9,
    1.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
}

/**
 * A low timber storehouse, long and snow-roofed, with its door in the gable
 * end and firewood stacked along its front.
 */
function storehouse(ctx: Ctx, prop: Prop) {
  const x0 = prop.x + 0.25;
  const x1 = prop.x + prop.w - 0.3;
  const y0 = prop.y + 0.3;
  const y1 = prop.y + prop.h - 1.25;
  const p = timberHall(ctx, {
    u0: x0,
    u1: x1,
    v0: y0,
    v1: y1,
    wall: 20,
    roof: 26,
    alongX: true,
    footing: 0,
    door: [0.38, 15],
  });
  // A hatch to the loft over the door, with straw showing.
  const ym = (y0 + y1) / 2;
  if (prop.variant % 2 === 1) {
    const hatch = [
      p(x1, ym + 0.22, 25),
      p(x1, ym - 0.22, 25),
      p(x1, ym - 0.22, 31),
      p(x1, ym + 0.22, 31),
    ];
    poly(ctx, hatch, palette.straw);
    stroke(ctx, [...hatch, hatch[0]], palette.woodDark, 1.2);
  }
  woodpile(ctx, x0 + 0.4, y1 + 0.3, Math.min(2, x1 - x0 - 1.2));
}

/**
 * The heart tree: a weirwood with white bark and red leaves, a face carved in
 * its trunk, standing in a ring of stones with its leaves fallen on the snow.
 */
function heartTree(ctx: Ctx, prop: Prop, t: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const [x, y] = at(cx, cy);

  oval(ctx, x + 10, y + 5, 2 * ISO_RX, 2 * ISO_RY * 0.9, palette.shadow);
  // Fallen leaves on the snow, and the ring of stones.
  for (let i = 0; i < 22; i++) {
    const angle = hash(i, 1, prop.x) * Math.PI * 2;
    const r = 0.4 + hash(i, 2, prop.y) * 1.4;
    oval(
      ctx,
      x + Math.cos(angle) * r * ISO_RX,
      y + Math.sin(angle) * r * ISO_RY,
      1.6,
      0.9,
      i % 3 ? palette.leaf : palette.leafShade,
    );
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const sx = x + Math.cos(angle) * 1.6 * ISO_RX;
    const sy = y + Math.sin(angle) * 1.6 * ISO_RY;
    oval(ctx, sx, sy, 4, 2.6, palette.stoneShade);
    oval(ctx, sx - 0.5, sy - 1.4, 3.2, 1.6, palette.snow);
  }

  // The trunk: pale and twisted, with roots spreading into the snow.
  poly(
    ctx,
    [
      [x - 16, y + 3],
      [x - 7, y - 4],
      [x - 6, y - 32],
      [x - 15, y - 48],
      [x - 11, y - 50],
      [x - 2, y - 40],
      [x + 1, y - 56],
      [x + 5, y - 55],
      [x + 5, y - 38],
      [x + 15, y - 50],
      [x + 18, y - 46],
      [x + 7, y - 28],
      [x + 7, y - 4],
      [x + 16, y + 4],
      [x + 5, y + 2],
      [x, y + 4],
      [x - 6, y + 2],
    ],
    palette.bark,
  );
  poly(
    ctx,
    [
      [x + 2, y + 3],
      [x + 7, y - 4],
      [x + 7, y - 28],
      [x + 15, y - 46],
      [x + 18, y - 46],
      [x + 7, y - 28],
      [x + 7, y - 4],
      [x + 16, y + 4],
      [x + 5, y + 2],
    ],
    palette.barkShade,
  );
  poly(
    ctx,
    [
      [x + 3, y + 2],
      [x + 3, y - 30],
      [x + 7, y - 28],
      [x + 7, y - 4],
    ],
    palette.barkShade,
  );
  for (const [kx, ky] of [
    [-4, -8],
    [4, -34],
    [-3, -38],
  ])
    stroke(
      ctx,
      [
        [x + kx, y + ky],
        [x + kx + 1, y + ky - 3],
      ],
      palette.barkDark,
      0.8,
    );
  // The face carved in the trunk, weeping red sap.
  oval(ctx, x - 2.6, y - 20, 1.6, 1, palette.opening);
  oval(ctx, x + 2.6, y - 20, 1.6, 1, palette.opening);
  stroke(
    ctx,
    [
      [x - 2.6, y - 19],
      [x - 2.9, y - 14],
    ],
    palette.leaf,
    1,
  );
  stroke(
    ctx,
    [
      [x + 2.6, y - 19],
      [x + 2.4, y - 15],
    ],
    palette.leaf,
    1,
  );
  stroke(
    ctx,
    [
      [x, y - 18],
      [x, y - 15],
    ],
    palette.barkDark,
    0.8,
  );
  oval(ctx, x, y - 11, 2.4, 1.3, palette.opening);

  // The crown: many small clumps of red leaves, darker underneath, spreading
  // wide and flat like a weirwood's, with snow lying on the top ones.
  const sway = Math.sin(t * 0.8) * 0.8;
  const clumps: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const angle = hash(i, 3, prop.x) * Math.PI * 2;
    const reach = Math.sqrt(hash(i, 4, prop.y));
    clumps.push([
      Math.cos(angle) * reach * 34,
      -64 + Math.sin(angle) * reach * 16,
      6 + hash(i, 5) * 5,
    ]);
  }
  clumps.sort((a, b) => a[1] - b[1]);
  // Branches reaching up into the crown.
  for (const [dx, dy] of clumps.filter((_, i) => i % 4 === 0))
    stroke(
      ctx,
      [
        [x + dx * 0.3, y - 46],
        [x + dx * 0.8, y + dy + 4],
      ],
      palette.barkShade,
      1.6,
    );
  for (const [dx, dy, r] of clumps) {
    const cx2 = x + dx + sway;
    oval(ctx, cx2, y + dy + 2, r, r * 0.75, palette.leafShade);
    oval(ctx, cx2 - 1, y + dy, r * 0.85, r * 0.62, palette.leaf);
    oval(ctx, cx2 - 2, y + dy - r * 0.3, r * 0.4, r * 0.26, palette.leafLight);
  }
  for (const [dx, dy, r] of clumps.slice(0, 9))
    oval(ctx, x + dx + sway - 1, y + dy - r * 0.5, r * 0.65, r * 0.22, palette.snow);
  // A few leaves always on their way down.
  for (let i = 0; i < 3; i++) {
    const fall = (t * 10 + i * 23) % 60;
    oval(ctx, x - 20 + i * 18 + Math.sin(t * 2 + i) * 4, y - 48 + fall, 1.6, 1, palette.leaf);
  }
}

/** One tile of the godswood's low stone wall, running along x (variant 0) or y (variant 1). */
function lowWall(ctx: Ctx, prop: Prop) {
  const alongX = prop.variant === 0;
  const x = alongX ? prop.x : prop.x + 0.32;
  const y = alongX ? prop.y + 0.32 : prop.y;
  const w = alongX ? 1 : 0.36;
  const d = alongX ? 0.36 : 1;
  box(ctx, x, y, w, d, 0, 9, palette.stoneShade, palette.stoneShade, palette.stoneDark);
  courses(ctx, x, y, w, d, [4.5]);
  box(
    ctx,
    x - 0.03,
    y - 0.03,
    w + 0.06,
    d + 0.06,
    9,
    1.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
}

/** A cask on its side or standing, in plane-local pixels round (0, 0). */
function cask(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r * 1.2, palette.wood);
  oval(ctx, x - r * 0.25, y, r * 0.6, r * 1.1, palette.woodLight);
  for (const dy of [-0.6, 0.6]) {
    ctx.fillStyle = palette.metalShade;
    ctx.fillRect(x - r, y + dy * r - 0.6, r * 2, 1.2);
  }
}

/** What's stacked beside a stall: flour sacks, split firewood, or staves and hoops. */
function supplies(ctx: Ctx, prop: Prop) {
  const kind = prop.variant % SUPPLY_KINDS.length;
  const [cx, cy] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, cx + 3, cy + 1, 12, 4, palette.shadow);
  if (kind === 0) {
    // Flour sacks, slumped against each other.
    for (const [dx, dy] of [
      [-5, 0],
      [5, 1],
      [0, -7],
    ]) {
      oval(ctx, cx + dx, cy + dy - 5, 5.5, 6.5, palette.creamShade);
      oval(ctx, cx + dx - 1, cy + dy - 6, 4.2, 5.4, palette.cream);
      stroke(
        ctx,
        [
          [cx + dx - 1.5, cy + dy - 11.5],
          [cx + dx + 1.5, cy + dy - 11.5],
        ],
        palette.woodDark,
        1,
      );
    }
  } else if (kind === 1) {
    // Split firewood, stacked under a cap of snow, and the chopping block.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) {
        const lx = cx - 9 + row * 3 + i * 6;
        const ly = cy - 3 - row * 5;
        oval(ctx, lx, ly, 3, 2.6, palette.woodDark);
        oval(ctx, lx, ly, 2.1, 1.8, palette.woodLight);
      }
    }
    oval(ctx, cx, cy - 18, 8, 2.2, palette.snow);
    box(
      ctx,
      prop.x + 0.7,
      prop.y + 0.62,
      0.2,
      0.2,
      0,
      5,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
    const blade = at(prop.x + 0.8, prop.y + 0.72, 5);
    stroke(ctx, [blade, [blade[0] + 4, blade[1] - 9]], palette.woodLight, 1.2);
    poly(
      ctx,
      [blade, [blade[0] - 3, blade[1] - 2], [blade[0] - 2, blade[1] + 1.5]],
      palette.metalShade,
    );
  } else {
    // Staves leaning on a finished cask, and iron hoops waiting to go on.
    for (let i = 0; i < 5; i++)
      stroke(
        ctx,
        [
          [cx - 9 + i * 1.6, cy],
          [cx - 6 + i * 2, cy - 16],
        ],
        palette.woodLight,
        1.4,
      );
    cask(ctx, cx + 4, cy - 6, 5.5);
    ctx.strokeStyle = palette.metalShade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy + 1, 6, 2.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A market stall: a baker's table, a steaming broth pot, or a cooper's cart of casks. */
function cart(ctx: Ctx, prop: Prop, t: number) {
  const kind = prop.variant % CART_KINDS.length;
  const look = visitorLook(prop.x + prop.y);
  // The stallholder stands behind it.
  const vendor = at(prop.x + 0.5, prop.y + 0.12);
  person(ctx, vendor[0], vendor[1], { ...look, cap: palette.woolShade[kind] });
  const [cx, cy] = at(prop.x + 0.5, prop.y + 0.55);

  if (kind === 0) {
    // A trestle table of loaves under a cloth.
    const x = prop.x + 0.12;
    const y = prop.y + 0.32;
    poly(ctx, rectPoints({ x: x + 0.15, y: y + 0.15, w: 0.76, h: 0.42 }), palette.shadow);
    for (const lx of [x + 0.06, x + 0.68])
      box(
        ctx,
        lx,
        y + 0.1,
        0.04,
        0.24,
        0,
        12,
        palette.woodDark,
        palette.woodDark,
        palette.woodDark,
      );
    box(ctx, x, y, 0.76, 0.42, 12, 2, palette.cream, palette.creamShade, palette.creamShade);
    const top = at(x + 0.38, y + 0.21, 14);
    for (let i = 0; i < 5; i++) {
      const lx = top[0] - 10 + i * 5;
      const ly = top[1] - 1 + (i % 2) * 2;
      oval(ctx, lx, ly, 3.6, 2.2, palette.goldShade);
      oval(ctx, lx - 0.8, ly - 0.8, 2.2, 1.1, palette.straw);
    }
    oval(ctx, top[0] + 10, top[1] - 4, 4, 3, palette.strawShade);
  } else if (kind === 1) {
    // An iron pot on a tripod over the fire, steaming.
    oval(ctx, cx + 2, cy + 1, 12, 4, palette.shadow);
    for (const dx of [-9, 9, 0])
      stroke(
        ctx,
        [
          [cx + dx, cy + (dx === 0 ? -3 : 2)],
          [cx, cy - 26],
        ],
        palette.woodDark,
        1.4,
      );
    const flicker = Math.sin(t * 11) * 1.2;
    poly(
      ctx,
      [
        [cx - 6, cy],
        [cx + 6, cy],
        [cx + 2, cy - 7 - flicker],
        [cx, cy - 4],
        [cx - 3, cy - 8 + flicker],
      ],
      palette.goldShade,
    );
    poly(
      ctx,
      [
        [cx - 3, cy],
        [cx + 3, cy],
        [cx, cy - 5 - flicker],
      ],
      palette.gold,
    );
    stroke(
      ctx,
      [
        [cx, cy - 26],
        [cx, cy - 20],
      ],
      palette.ink,
      0.8,
    );
    oval(ctx, cx, cy - 12, 8, 7, palette.ink);
    oval(ctx, cx, cy - 18, 8, 2.4, palette.greyShade);
    oval(ctx, cx, cy - 18, 6.5, 1.6, palette.woodLight);
    for (let i = 0; i < 3; i++) {
      const age = (t * 0.5 + i / 3) % 1;
      ctx.save();
      ctx.globalAlpha *= 0.8 * (1 - age);
      oval(
        ctx,
        cx + Math.sin(age * 5 + i) * 3,
        cy - 22 - age * 20,
        2.5 + age * 4,
        2 + age * 2.5,
        palette.snowLight,
      );
      ctx.restore();
    }
  } else {
    // A two-wheeled handcart with casks lashed on.
    const x = prop.x + 0.1;
    const y = prop.y + 0.3;
    poly(ctx, rectPoints({ x: x + 0.15, y: y + 0.15, w: 0.8, h: 0.45 }), palette.shadow);
    box(ctx, x, y, 0.8, 0.45, 7, 4, palette.woodLight, palette.wood, palette.woodDark);
    stroke(ctx, [at(x + 0.8, y + 0.22, 9), at(x + 1.05, y + 0.22, 3)], palette.woodDark, 1.6);
    const [wx, wy] = at(x + 0.4, y + 0.47, 6);
    wheel(ctx, wx, wy, 6);
    const deck = at(x + 0.4, y + 0.22, 11);
    onPlane(ctx, deck, () => {
      cask(ctx, -6, -5, 5);
      cask(ctx, 5, -5, 5);
      cask(ctx, 0, -14, 4.6);
    });
  }

  // A painted board over the stall, with what it sells.
  const sign = at(prop.x + 0.5, prop.y + 0.5, 42);
  onPlane(ctx, sign, () =>
    signBoard(ctx, CART_KINDS[kind].toUpperCase(), 30, 9, {
      board: palette.board,
      edge: palette.woodDark,
      text: palette.ink,
    }),
  );
}

// ── Square things ─────────────────────────────────────────────────────────

/** A tent with a ridged roof running along the x axis. */
function peakedTent(ctx: Ctx, prop: Prop, t: number) {
  const colors = prop.variant % 2 === 0 ? BLUE : GOLD;
  const x0 = prop.x + 0.2;
  const x1 = prop.x + prop.w - 0.2;
  const y0 = prop.y + 0.25;
  const y1 = prop.y + prop.h - 0.25;
  const ym = (y0 + y1) / 2;
  const wall = 24;
  const roof = 26;
  const eave = 0.18;

  poly(ctx, rectPoints({ x: x0 + 0.3, y: y0 + 0.3, w: x1 - x0, h: y1 - y0 }), palette.shadow);
  // The back of the roof, mostly hidden behind the front.
  poly(
    ctx,
    [
      at(x0 - 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x0 - 0.1, ym, wall + roof),
    ],
    colors.aShade,
  );

  // The gable end, striped up to the roof line.
  const strips = 10;
  const half = (y1 - y0) / 2;
  const height = (y: number) => wall + roof * (1 - Math.abs(y - ym) / half);
  for (let i = 0; i < strips; i++) {
    const ya = lerp(y1, y0, i / strips);
    const yb = lerp(y1, y0, (i + 1) / strips);
    const points: Pt[] = [at(x1, ya, 0), at(x1, yb, 0), at(x1, yb, height(yb))];
    if ((ya - ym) * (yb - ym) < 0) points.push(at(x1, ym, height(ym)));
    points.push(at(x1, ya, height(ya)));
    poly(ctx, points, i % 2 === 0 ? colors.aShade : colors.bShade);
  }
  stripedWall(ctx, { x: x0, y: y1 }, { x: x1, y: y1 }, 0, wall, 14, [colors.a, colors.b]);
  // The entrance, on the gable end.
  const door = [
    at(x1, ym + 0.35, 0),
    at(x1, ym - 0.35, 0),
    at(x1, ym - 0.2, wall * 0.8),
    at(x1, ym, wall * 0.95),
    at(x1, ym + 0.2, wall * 0.8),
  ];
  poly(ctx, door, palette.opening);
  stroke(ctx, [door[0], door[4], door[3]], palette.gold, 1.6);
  stroke(ctx, [door[1], door[2], door[3]], palette.gold, 1.6);

  // The front of the roof.
  const roofStrips = 12;
  for (let i = 0; i < roofStrips; i++) {
    const xa = lerp(x0 - 0.1, x1 + 0.1, i / roofStrips);
    const xb = lerp(x0 - 0.1, x1 + 0.1, (i + 1) / roofStrips);
    poly(
      ctx,
      [
        at(xa, y1 + eave, wall - 3),
        at(xb, y1 + eave, wall - 3),
        at(xb, ym, wall + roof),
        at(xa, ym, wall + roof),
      ],
      i % 2 === 0 ? colors.a : colors.b,
    );
  }
  poly(
    ctx,
    [
      at(x1 + 0.1, y1 + eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x1 + 0.1, ym, wall + roof - 2),
      at(x1 + 0.1, y1 + eave, wall - 5),
    ],
    colors.aShade,
  );
  scallops(ctx, { x: x0 - 0.1, y: y1 + eave }, { x: x1 + 0.1, y: y1 + eave }, wall - 3, 12, 3, [
    colors.a,
    colors.b,
  ]);
  const eaveLine: Pt[] = [];
  for (let i = 0; i <= 16; i++) eaveLine.push(at(lerp(x0, x1, i / 16), y1 + eave, wall - 7));
  flags(ctx, eaveLine, t, 3.5, prop.x);
  const ridgeFront = at(x1 + 0.1, ym, wall + roof);
  const ridgeBack = at(x0 - 0.1, ym, wall + roof);
  flag(ctx, ridgeBack[0], ridgeBack[1], t, palette.gold);
  flag(ctx, ridgeFront[0], ridgeFront[1], t + 1, palette.grey);
}

function wheel(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, palette.woodDark);
  oval(ctx, x, y, r * 0.65, r * 0.65, palette.gold);
  oval(ctx, x, y, r * 0.25, r * 0.25, palette.woodDark);
}

function wagon(ctx: Ctx, prop: Prop) {
  const body =
    prop.variant % 2 === 0
      ? { top: palette.wood, left: palette.wood, right: palette.woodDark }
      : { top: palette.grey, left: palette.grey, right: palette.greyShade };
  const x = prop.x + 0.1;
  const y = prop.y + 0.1;
  const w = prop.w - 0.2;
  const d = prop.h - 0.25;
  poly(ctx, rectPoints({ x: x + 0.3, y: y + 0.3, w, h: d }), palette.shadow);
  box(ctx, x, y, w, d, 7, 24, body.top, body.left, body.right);
  // Cage bars along the side.
  for (let i = 1; i < 14; i++) {
    const bx = lerp(x + 0.3, x + w - 0.3, i / 14);
    stroke(ctx, [at(bx, y + d, 11), at(bx, y + d, 27)], palette.cream, 1.4);
  }
  poly(
    ctx,
    [
      at(x + 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 12.5),
      at(x + 0.25, y + d, 12.5),
    ],
    palette.woodLight,
  );
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    w + 0.1,
    d + 0.1,
    31,
    3,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
  // A gold crest on the side, and the wheels.
  const crest = at(x + w / 2, y + d, 33);
  oval(ctx, crest[0], crest[1] - 2, 7, 4, palette.gold);
  for (const wx of [x + 0.45, x + w - 0.45]) {
    const p = at(wx, y + d + 0.02, 6);
    wheel(ctx, p[0], p[1], 6);
  }
}

function person(
  ctx: Ctx,
  x: number,
  y: number,
  look: Look,
  options: { swing?: number; back?: boolean; dir?: number; player?: boolean; t?: number } = {},
) {
  const swing = options.swing ?? 0;
  const dir = options.dir ?? 1;
  oval(ctx, x, y, 5, 2, palette.shadow);
  if (options.player) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  stroke(
    ctx,
    [
      [x - 1.6, y - 8],
      [x - 1.6 + swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  stroke(
    ctx,
    [
      [x + 1.6, y - 8],
      [x + 1.6 - swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  // A wool cloak over the shoulders, sleeves and all, falling past the knees.
  stroke(
    ctx,
    [
      [x - 4, y - 15],
      [x - 5 - swing, y - 9],
    ],
    look.shirt,
    2.4,
  );
  stroke(
    ctx,
    [
      [x + 4, y - 15],
      [x + 5 + swing, y - 9],
    ],
    look.shirt,
    2.4,
  );
  poly(
    ctx,
    [
      [x - 3.6, y - 17],
      [x + 3.6, y - 17],
      [x + 5.4 + swing * 0.4, y - 4.5],
      [x - 5.4 + swing * 0.4, y - 4.5],
    ],
    look.shirt,
  );
  oval(ctx, x - 5 - swing, y - 8.6, 1.1, 1.1, look.skin);
  oval(ctx, x + 5 + swing, y - 8.6, 1.1, 1.1, look.skin);
  oval(ctx, x, y - 16.6, 4.6, 1.8, look.fur ?? palette.furs[0]);
  oval(ctx, x, y - 20.5, 4, 4, look.skin);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  if (options.back) ctx.arc(x, y - 20.8, 4.2, 0, Math.PI * 2);
  else ctx.arc(x, y - 21, 4.2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (!options.back) {
    oval(ctx, x - 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
    oval(ctx, x + 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
  }
  if (look.cap) {
    ctx.fillStyle = look.cap;
    ctx.beginPath();
    ctx.arc(x, y - 22, 4.4, Math.PI, Math.PI * 2);
    ctx.fill();
    if (!options.back)
      poly(
        ctx,
        [
          [x, y - 22.5],
          [x + dir * 7, y - 22.5],
          [x + dir * 7, y - 21.3],
          [x, y - 21.3],
        ],
        look.cap,
      );
  }
  if (options.player) {
    const hop = Math.sin((options.t ?? 0) * 5) * 1.5;
    poly(
      ctx,
      [
        [x - 4, y - 34 + hop],
        [x + 4, y - 34 + hop],
        [x, y - 29 + hop],
      ],
      palette.gold,
    );
  }
}

function ticketBooth(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.15;
  const y = prop.y + 0.15;
  poly(ctx, rectPoints({ x: x + 0.2, y: y + 0.2, w: 0.7, h: 0.7 }), palette.shadow);
  box(ctx, x, y, 0.7, 0.7, 0, 26, palette.cream, palette.wood, palette.woodDark);
  poly(
    ctx,
    [
      at(x + 0.15, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 20),
      at(x + 0.15, y + 0.7, 20),
    ],
    palette.opening,
  );
  for (let i = 0; i < 6; i++) {
    const xa = lerp(x - 0.05, x + 0.75, i / 6);
    const xb = lerp(x - 0.05, x + 0.75, (i + 1) / 6);
    poly(
      ctx,
      [at(xa, y + 0.7, 23), at(xb, y + 0.7, 23), at(xb, y + 0.95, 17), at(xa, y + 0.95, 17)],
      i % 2 ? palette.cream : palette.grey,
    );
  }
  box(ctx, x - 0.05, y - 0.05, 0.8, 0.8, 26, 3, palette.grey, palette.greyShade, palette.greyShade);
  onPlane(ctx, at(x + 0.35, y + 0.35, 38), () =>
    signBoard(ctx, 'TICKETS', 28, 9, {
      board: palette.cream,
      edge: palette.woodDark,
      text: palette.ink,
    }),
  );
}

function bench(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.12;
  const y = prop.y + 0.4;
  for (const lx of [x + 0.08, x + 0.68])
    box(ctx, lx, y + 0.05, 0.05, 0.2, 0, 6, palette.woodDark, palette.woodDark, palette.woodDark);
  box(ctx, x, y, 0.76, 0.26, 6, 2, palette.woodLight, palette.wood, palette.woodDark);
  box(ctx, x, y - 0.02, 0.76, 0.06, 8, 7, palette.woodLight, palette.wood, palette.woodDark);
}

function planter(ctx: Ctx, prop: Prop) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 3, c[1] + 1, 10, 4, palette.shadow);
  box(
    ctx,
    prop.x + 0.28,
    prop.y + 0.28,
    0.44,
    0.44,
    0,
    8,
    palette.creamShade,
    palette.cream,
    palette.creamShade,
  );
  oval(ctx, c[0] - 3, c[1] - 13, 5, 5, palette.pine);
  oval(ctx, c[0] + 3, c[1] - 13, 5, 5, palette.pineDark);
  oval(ctx, c[0], c[1] - 17, 5, 5, palette.pineLight);
  oval(ctx, c[0] - 1, c[1] - 20, 4, 2, palette.snow);
}

/** How high the top of a bunting pole is. */
const POLE_HEIGHT = 44;

/** A timber post along the market route, with a lantern hung from an arm at the top. */
function buntingPole(ctx: Ctx, prop: Prop, t: number) {
  const [x, y] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, x + 2, y + 1, 4, 1.6, palette.shadow);
  poly(
    ctx,
    [
      [x - 1.4, y],
      [x + 1.4, y],
      [x + 1.4, y - POLE_HEIGHT],
      [x - 1.4, y - POLE_HEIGHT],
    ],
    palette.wood,
  );
  poly(
    ctx,
    [
      [x + 0.4, y],
      [x + 1.4, y],
      [x + 1.4, y - POLE_HEIGHT],
      [x + 0.4, y - POLE_HEIGHT],
    ],
    palette.woodDark,
  );
  oval(ctx, x, y - POLE_HEIGHT - 0.5, 2.2, 1.2, palette.snow);
  // Variant 0 stands left of the avenue, so its lantern hangs out to the right.
  const side = prop.variant === 0 ? 1 : -1;
  stroke(
    ctx,
    [
      [x, y - POLE_HEIGHT + 6],
      [x + side * 7, y - POLE_HEIGHT + 6],
    ],
    palette.woodDark,
    1.4,
  );
  lantern(ctx, [x + side * 6, y - POLE_HEIGHT + 10], t + prop.x + prop.y, false);
}

/** Bunting between the poles, skipping any strung outside the view. */
export function drawBunting(ctx: Ctx, map: MidwayMap, t: number, view: Box) {
  map.bunting.forEach(([a, b], n) => {
    const p = at(a.x + 0.5, a.y + 0.5, POLE_HEIGHT - 2);
    const q = at(b.x + 0.5, b.y + 0.5, POLE_HEIGHT - 2);
    if (Math.max(p[0], q[0]) < view.left || Math.min(p[0], q[0]) > view.right) return;
    if (Math.max(p[1], q[1]) + 20 < view.top || Math.min(p[1], q[1]) > view.bottom) return;
    const sag = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.12;
    const points: Pt[] = [];
    const count = 12;
    for (let i = 0; i <= count; i++) {
      const s = i / count;
      points.push([lerp(p[0], q[0], s), lerp(p[1], q[1], s) + 4 * sag * s * (1 - s)]);
    }
    stroke(ctx, points, palette.woodDark, 0.6);
    flags(ctx, points, t, 4, n);
  });
}

/** The straw boss of an archery target, its face painted in rings. */
function strawTarget(ctx: Ctx, x: number, y: number, z: number) {
  const [cx, cy] = at(x, y, z);
  stroke(
    ctx,
    [
      [cx - 6, cy + z],
      [cx - 2, cy + 6],
    ],
    palette.woodDark,
    1.6,
  );
  stroke(
    ctx,
    [
      [cx + 6, cy + z],
      [cx + 2, cy + 6],
    ],
    palette.woodDark,
    1.6,
  );
  onPlane(ctx, [cx, cy], () => {
    oval(ctx, 0, 0, 10, 10, palette.strawShade);
    oval(ctx, -0.6, -0.6, 9, 9, palette.straw);
    oval(ctx, -0.6, -0.6, 6, 6, palette.cream);
    oval(ctx, -0.6, -0.6, 3.6, 3.6, palette.redShade);
    oval(ctx, -0.6, -0.6, 1.4, 1.4, palette.gold);
    ctx.strokeStyle = palette.strawShade;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = -6; i <= 6; i += 3) {
      ctx.moveTo(-9, i);
      ctx.lineTo(9, i);
    }
    ctx.stroke();
  });
}

/**
 * A timber lean-to against the back wall, where the archery butts are kept
 * out of the snow between market days.
 */
function leanTo(ctx: Ctx, prop: Prop) {
  const x0 = prop.x + 0.2;
  const x1 = prop.x + prop.w - 0.2;
  const y0 = prop.y + 0.1;
  const y1 = prop.y + prop.h - 0.6;
  const back = 44;
  const front = 32;

  poly(ctx, rectPoints({ x: x0 + 0.3, y: y0 + 0.3, w: x1 - x0, h: y1 - y0 }), palette.shadow);
  // The back wall and the end wall, in rough planks.
  poly(ctx, [at(x0, y0, 0), at(x1, y0, 0), at(x1, y0, back), at(x0, y0, back)], palette.woodDark);
  poly(ctx, [at(x1, y1, 0), at(x1, y0, 0), at(x1, y0, back), at(x1, y1, front)], palette.wood);
  for (let i = 1; i < 5; i++) {
    const yy = lerp(y1, y0, i / 5);
    stroke(ctx, [at(x1, yy, 0), at(x1, yy, lerp(front, back, i / 5))], palette.woodDark, 0.6);
  }
  // Straw on the floor, and two targets stored under the roof.
  poly(ctx, rectPoints({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 1), palette.strawShade);
  strawTarget(ctx, x0 + 0.9, y1 - 0.3, 11);
  strawTarget(ctx, x0 + 2.1, y1 - 0.3, 11);
  // A bundle of practice arrows leaning in the corner.
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = at(x1 - 0.35 - i * 0.06, y1 - 0.4, 0);
    stroke(
      ctx,
      [
        [ax, ay],
        [ax + 3 - i, ay - 20],
      ],
      palette.woodLight,
      0.9,
    );
    oval(ctx, ax + 3 - i, ay - 21, 1, 1.6, palette.cream);
  }
  // The front posts.
  for (const px of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.1])
    box(
      ctx,
      px,
      y1 - 0.08,
      0.08,
      0.08,
      0,
      front,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
  // The roof, sloping down to the front, with a thick layer of snow on it.
  const eave = 0.25;
  poly(
    ctx,
    [
      at(x0 - 0.1, y0, back),
      at(x1 + 0.1, y0, back),
      at(x1 + 0.1, y1 + eave, front - 3),
      at(x0 - 0.1, y1 + eave, front - 3),
    ],
    palette.woodDark,
  );
  poly(
    ctx,
    [
      at(x0 - 0.12, y0 - 0.02, back + 3),
      at(x1 + 0.12, y0 - 0.02, back + 3),
      at(x1 + 0.12, y1 + eave + 0.02, front),
      at(x0 - 0.12, y1 + eave + 0.02, front),
    ],
    palette.snow,
  );
  poly(
    ctx,
    [
      at(x0 - 0.12, y1 + eave + 0.02, front),
      at(x1 + 0.12, y1 + eave + 0.02, front),
      at(x1 + 0.12, y1 + eave + 0.02, front - 3),
      at(x0 - 0.12, y1 + eave + 0.02, front - 3),
    ],
    palette.snowShade,
  );
  poly(
    ctx,
    [
      at(x1 + 0.12, y1 + eave + 0.02, front),
      at(x1 + 0.12, y0 - 0.02, back + 3),
      at(x1 + 0.12, y0 - 0.02, back),
      at(x1 + 0.12, y1 + eave + 0.02, front - 3),
    ],
    palette.snowShade,
  );
}

// ── Booths ────────────────────────────────────────────────────────────────

/** Timber stalls, each under a plain awning of a different wool. */
const BOOTH_SCHEMES = palette.wool.map((awning, i) => ({
  wall: i % 2 === 0 ? palette.woodLight : palette.wood,
  wallShade: i % 2 === 0 ? palette.wood : palette.woodDark,
  awning,
  awningShade: palette.woolShade[i],
}));
const CLOSED_SCHEME = {
  wall: palette.closed,
  wallShade: palette.closedShade,
  awning: palette.closed,
  awningShade: palette.closedShade,
} as const;

const BOOTH_WALL = 34;
/** How far above a booth's footprint its sign hangs. */
export const BOOTH_SIGN_HEIGHT = BOOTH_WALL + 22;

/** A lantern hanging from a hook at screen point `p`, with warm light round it. */
function lantern(ctx: Ctx, p: Pt, t: number, bright: boolean) {
  const [x, y] = p;
  const flicker = 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13) * 0.03;
  const r = (bright ? 22 : 16) * flicker;
  const light = ctx.createRadialGradient(x, y + 4, 0, x, y + 4, r);
  light.addColorStop(0, palette.glow);
  light.addColorStop(1, palette.glowEdge);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, r, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  stroke(
    ctx,
    [
      [x, y - 4],
      [x, y],
    ],
    palette.woodDark,
    0.8,
  );
  ctx.fillStyle = palette.woodDark;
  ctx.fillRect(x - 2.4, y, 4.8, 1.4);
  ctx.fillRect(x - 2.4, y + 6.6, 4.8, 1.4);
  ctx.fillStyle = palette.gold;
  ctx.fillRect(x - 1.8, y + 1.4, 3.6, 5.2);
  oval(ctx, x, y + 4, 1, 1.6, palette.cream);
}

function booth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  const open = slot.gameId !== undefined;
  const scheme = open ? BOOTH_SCHEMES[slot.index % BOOTH_SCHEMES.length] : CLOSED_SCHEME;
  const x0 = slot.x + 0.15;
  const y0 = slot.y + 0.15;
  const s = 1.7;
  const x1 = x0 + s;
  const y1 = y0 + s;
  const wall = BOOTH_WALL;

  poly(ctx, rectPoints({ x: x0 + 0.35, y: y0 + 0.35, w: s, h: s }), palette.shadow);
  box(ctx, x0, y0, s, s, 0, wall, scheme.wall, scheme.wall, scheme.wallShade);
  // Upright planks on the two walls we can see.
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    stroke(ctx, [at(lerp(x0, x1, f), y1, 0), at(lerp(x0, x1, f), y1, wall)], scheme.wallShade, 0.6);
    stroke(ctx, [at(x1, lerp(y1, y0, f), 0), at(x1, lerp(y1, y0, f), wall)], palette.woodDark, 0.6);
  }

  // A window and counter on both faces we can see.
  const windows = [
    { a: { x: x0 + 0.15, y: y1 }, b: { x: x1 - 0.15, y: y1 }, out: { x: 0, y: 1 } },
    { a: { x: x1, y: y1 - 0.15 }, b: { x: x1, y: y0 + 0.15 }, out: { x: 1, y: 0 } },
  ];
  windows.forEach(({ a, b, out }, side) => {
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(b.x, b.y, wall - 7), at(a.x, a.y, wall - 7)],
      palette.opening,
    );
    if (open) {
      for (let i = 0; i < 4; i++) {
        const p = at(lerp(a.x, b.x, (i + 0.5) / 4), lerp(a.y, b.y, (i + 0.5) / 4), 13);
        const hop = Math.sin(t * 2 + i + slot.index + side) > 0.9 ? 1.5 : 0;
        const color = palette.prizes[(i + side + slot.index) % palette.prizes.length];
        oval(ctx, p[0], p[1] - hop, 2.6, 2.6, color);
        oval(ctx, p[0] - 1.6, p[1] - 2.4 - hop, 1, 1, color);
        oval(ctx, p[0] + 1.6, p[1] - 2.4 - hop, 1, 1, color);
      }
    } else {
      // Shutters down.
      for (let i = 0; i < 4; i++) {
        const z = 9 + i * 3;
        poly(
          ctx,
          [at(a.x, a.y, z), at(b.x, b.y, z), at(b.x, b.y, z + 2.2), at(a.x, a.y, z + 2.2)],
          palette.metalShade,
        );
      }
    }
    const lip = 0.14;
    const aOut = { x: a.x + out.x * lip, y: a.y + out.y * lip };
    const bOut = { x: b.x + out.x * lip, y: b.y + out.y * lip };
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(bOut.x, bOut.y, 9), at(aOut.x, aOut.y, 9)],
      palette.woodLight,
    );
    poly(
      ctx,
      [at(aOut.x, aOut.y, 9), at(bOut.x, bOut.y, 9), at(bOut.x, bOut.y, 7), at(aOut.x, aOut.y, 7)],
      palette.woodDark,
    );
  });

  box(
    ctx,
    x0 - 0.06,
    y0 - 0.06,
    s + 0.12,
    s + 0.12,
    wall,
    3,
    palette.woodDark,
    scheme.wallShade,
    scheme.wallShade,
  );
  box(
    ctx,
    x0 - 0.1,
    y0 - 0.1,
    s + 0.2,
    s + 0.2,
    wall + 3,
    2.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );

  // Timber uprights hold up the front edge of the awnings over a stall that's open.
  const reach = open ? 0.42 : 0.12;
  const front = y1 + 0.06 + reach;
  const side = x1 + 0.06 + reach;
  if (open) {
    for (const [px, py] of [
      [x0 - 0.02, front - 0.04],
      [x1 + 0.02, front - 0.04],
      [side - 0.04, y0 - 0.02],
    ])
      box(ctx, px, py, 0.07, 0.07, 0, wall - 8, palette.woodLight, palette.wood, palette.woodDark);
  }
  // Plain wool awnings over each window, with a darker hem.
  poly(
    ctx,
    [
      at(x1 + 0.06, y1 + 0.06, wall),
      at(x1 + 0.06, y0 - 0.06, wall),
      at(side, y0 - 0.06, wall - 8),
      at(side, y1 + 0.06, wall - 8),
    ],
    scheme.awningShade,
  );
  poly(
    ctx,
    [
      at(x0 - 0.06, y1 + 0.06, wall),
      at(x1 + 0.06, y1 + 0.06, wall),
      at(x1 + 0.06, front, wall - 8),
      at(x0 - 0.06, front, wall - 8),
    ],
    scheme.awning,
  );
  stroke(
    ctx,
    [at(side, y1 + 0.06, wall - 8.5), at(side, y0 - 0.06, wall - 8.5)],
    palette.woodDark,
    1,
  );
  stroke(
    ctx,
    [at(x0 - 0.06, front, wall - 8.5), at(x1 + 0.06, front, wall - 8.5)],
    scheme.awningShade,
    1.4,
  );

  // Snow along the top of each awning, where it meets the roof.
  stroke(
    ctx,
    [at(x1 + 0.08, y1 + 0.08, wall + 0.5), at(x1 + 0.08, y0 - 0.06, wall + 0.5)],
    palette.snow,
    2.2,
  );
  stroke(
    ctx,
    [at(x0 - 0.06, y1 + 0.08, wall + 0.5), at(x1 + 0.08, y1 + 0.08, wall + 0.5)],
    palette.snowLight,
    2.2,
  );

  // Lanterns hang at the front corners of a stall that's open to play.
  if (open) {
    for (const [lx, ly] of [
      [x0 + 0.05, front],
      [side, front],
      [side, y0 + 0.05],
    ]) {
      lantern(ctx, at(lx, ly, wall - 11), t + lx + ly, glow);
    }
  }

  // A painted board on the roof, with the game's name on it.
  const signAt = at(x0 + s / 2, y0 + s / 2, BOOTH_SIGN_HEIGHT - 6);
  onPlane(ctx, signAt, () => {
    ctx.fillStyle = palette.woodDark;
    ctx.fillRect(-20, 2, 2, 12);
    ctx.fillRect(18, 2, 2, 12);
    signBoard(
      ctx,
      name,
      60,
      16,
      open
        ? { board: palette.cream, edge: palette.woodDark, text: palette.ink }
        : { board: palette.metal, edge: palette.closedShade, text: palette.closedShade },
      glow,
    );
  });
}

// ── Bounds, for clicks and for fading things in front of the player ───────

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * The screen box a booth and its sign are drawn in. The sides and bottom
 * reach the outer edge of the side lanterns' light at its brightest flicker,
 * so a booth is never culled while its lanterns are still on screen.
 */
export function boothBounds(slot: BoothSlot): Box {
  const c = toScreen(slot.x + 1, slot.y + 1);
  return { left: c.x - 58, right: c.x + 58, top: c.y - BOOTH_SIGN_HEIGHT - 30, bottom: c.y + 22 };
}

/**
 * The screen box a click picks a booth in: the booth and its sign, without
 * the lantern light, so a click on a rear booth's sign never lands on the
 * booth in front of it.
 */
export function boothContains(slot: BoothSlot, point: Point): boolean {
  const c = toScreen(slot.x + 1, slot.y + 1);
  const dx = point.x - c.x;
  const dy = point.y - c.y;
  // Invert the sign's onPlane transform to test its board and round target.
  const u = dx / 0.894;
  const v = dy + BOOTH_SIGN_HEIGHT - 6 - u * 0.447;
  if (Math.abs(u) <= 32 && Math.abs(v) <= 10) return true;
  if (slot.gameId !== undefined && Math.hypot(u, v + 18) <= 9) return true;
  // A vertical prism projects to a hexagon. The roof overhangs its walls.
  const side = Math.abs(dx);
  if (side <= 27.2 && dy >= -BOOTH_WALL - 13.6 + side / 2 && dy <= 13.6 - side / 2) return true;
  if (side <= 30.4 && Math.abs(dy + BOOTH_WALL + 4) <= 15.2 - side / 2 + 1.5) return true;
  // Each front awning projects to a sloping parallelogram. Mirror the two faces.
  const reach = slot.gameId !== undefined ? 0.42 : 0.12;
  const drop = 8 + reach * 16;
  const fraction = (dy + BOOTH_WALL - 14.56 + side / 2) / drop;
  const lip = Math.min(1, Math.max(0, fraction)) * reach * 16;
  return fraction >= 0 && fraction <= 1 + 2.5 / drop && side >= lip && side <= 29.12 + lip;
}

const PROP_HEIGHTS: Record<Prop['kind'], number> = {
  'great-hall': 96,
  storehouse: 78,
  'peaked-tent': 56,
  'lean-to': 60,
  'heart-tree': 92,
  'low-wall': 12,
  wagon: 38,
  cart: 50,
  'ticket-booth': 46,
  bench: 16,
  planter: 22,
  supplies: 24,
  'bunting-pole': POLE_HEIGHT,
};

/**
 * How far an avenue post's lantern glow reaches sideways from the post: the
 * lantern hangs 6 px out and its glow is up to 16 px across, with flicker.
 */
const POST_LANTERN_REACH = 6 + 16 * 1.08;

/**
 * How far the heart tree reaches sideways from its trunk: its crown spreads
 * 45 px, and its shadow falls 10 px to the right of that.
 */
const HEART_TREE_REACH = 2 * ISO_RX + 10;

/** Roughly the screen box a prop is drawn in. */
export function propBounds(prop: Prop): Box {
  const c = toScreen(prop.x + prop.w / 2, prop.y + prop.h / 2);
  const half = ((prop.w + prop.h) * 16) / 2;
  const footprint = ((prop.w + prop.h) * 8) / 2;
  const box = {
    left: c.x - half,
    right: c.x + half,
    top: c.y - footprint - PROP_HEIGHTS[prop.kind],
    bottom: c.y + footprint,
  };
  if (prop.kind === 'bunting-pole') {
    // Variant 0 hangs its lantern out to the right, the other to the left.
    if (prop.variant === 0) box.right = Math.max(box.right, c.x + POST_LANTERN_REACH);
    else box.left = Math.min(box.left, c.x - POST_LANTERN_REACH);
  }
  if (prop.kind === 'heart-tree') {
    box.left = Math.min(box.left, c.x - HEART_TREE_REACH);
    box.right = Math.max(box.right, c.x + HEART_TREE_REACH);
  }
  return box;
}

// ── People ────────────────────────────────────────────────────────────────

export interface Look {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  /** The fur collar on the cloak. */
  fur?: string;
  cap?: string;
}

export function visitorLook(n: number): Look {
  return {
    skin: palette.skins[n % palette.skins.length],
    hair: palette.hairs[(n * 3 + 1) % palette.hairs.length],
    shirt: palette.shirts[(n * 2 + 1) % palette.shirts.length],
    pants: palette.pants[n % palette.pants.length],
    fur: palette.furs[(n * 5 + 2) % palette.furs.length],
  };
}

export const PLAYER_LOOK: Look = {
  skin: palette.skins[0],
  hair: palette.hairs[2],
  shirt: palette.redShade,
  pants: palette.pants[0],
  fur: palette.furs[1],
  cap: palette.gold,
};

export function drawWalker(ctx: Ctx, walker: Walker, look: Look, player = false, t = 0) {
  const p = toScreen(walker.x, walker.y);
  const swing = walker.walking ? Math.sin(walker.stride * Math.PI * 2.2) : 0;
  person(ctx, p.x, p.y, look, {
    swing,
    back: walker.facing === 'back',
    dir: walker.flipped ? -1 : 1,
    player,
    t,
  });
}

// ── The gate ──────────────────────────────────────────────────────────────

const ARCH_HEIGHT = 58;
const ARCH_LEFT = -0.45;
const ARCH_RIGHT = 2.2;

export function archBounds(map: MidwayMap): Box {
  const y = map.height - 1;
  const left = toScreen(map.avenueX + ARCH_LEFT - 0.6, y + 0.3);
  const right = toScreen(map.avenueX + ARCH_RIGHT + 0.8, y - 0.3);
  return { left: left.x, right: right.x, top: right.y - ARCH_HEIGHT - 40, bottom: left.y };
}

export function drawArch(ctx: Ctx, map: MidwayMap, t: number) {
  const y = map.height - 0.75;
  const left = map.avenueX + ARCH_LEFT;
  const right = map.avenueX + ARCH_RIGHT;
  const pier = 0.5;
  for (const px of [left - 0.08, right - 0.08]) {
    oval(ctx, ...at(px + pier / 2, y + pier + 0.05), 12, 4, palette.snow);
    box(
      ctx,
      px,
      y - 0.2,
      pier,
      pier,
      0,
      ARCH_HEIGHT,
      palette.stone,
      palette.stoneShade,
      palette.stoneDark,
    );
    ctx.strokeStyle = palette.stoneDark;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let z = 8; z < ARCH_HEIGHT; z += 8) {
      const a = at(px, y - 0.2 + pier, z);
      const b = at(px + pier, y - 0.2 + pier, z);
      const c = at(px + pier, y - 0.2, z);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
    }
    ctx.stroke();
  }
  // The lintel across the top, with snow lying on it.
  box(
    ctx,
    left - 0.2,
    y - 0.24,
    right - left + 0.46,
    0.5,
    ARCH_HEIGHT,
    10,
    palette.stone,
    palette.stoneShade,
    palette.stoneDark,
  );
  box(
    ctx,
    left - 0.26,
    y - 0.3,
    right - left + 0.58,
    0.62,
    ARCH_HEIGHT + 10,
    3,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
  const centre = at((left + right + 0.26) / 2, y + 0.27, ARCH_HEIGHT + 5);
  onPlane(ctx, centre, () => {
    signBoard(ctx, 'WINTERFELL', 76, 11, {
      board: palette.stoneShade,
      edge: palette.stoneDark,
      text: palette.snowLight,
    });
    direwolfBanner(ctx, 0, 7, t);
  });
  for (const px of [left, right]) {
    const top = at(px + 0.13, y - 0.02, ARCH_HEIGHT + 13);
    flag(ctx, top[0], top[1], t + px, palette.grey);
  }
}

/** A pale banner hanging from (x, y), with a grey direwolf's head on it. */
function direwolfBanner(ctx: Ctx, x: number, y: number, t: number) {
  const sway = Math.sin(t * 1.6) * 0.8;
  const w = 28;
  const h = 34;
  ctx.fillStyle = palette.woodDark;
  ctx.fillRect(x - w / 2 - 2, y - 1, w + 4, 2);
  ctx.fillStyle = palette.cream;
  ctx.strokeStyle = palette.creamShade;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + w / 2 + sway, y + h);
  ctx.lineTo(x + sway, y + h - 6);
  ctx.lineTo(x - w / 2 + sway, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The direwolf: a wolf's head in profile, ears up, looking left.
  ctx.save();
  ctx.translate(x + sway * 0.5, y + 13);
  ctx.scale(1.35, 1.35);
  poly(
    ctx,
    [
      [-8, 1],
      [-4.5, -1.5],
      [-2.5, -4],
      [-1.5, -9],
      [0.8, -5],
      [2.5, -8.5],
      [3.8, -4],
      [6, -1],
      [7, 4],
      [8, 9],
      [3, 8],
      [1, 4.5],
      [-2.5, 3],
      [-5, 3.2],
      [-8, 2.4],
    ],
    palette.grey,
  );
  poly(
    ctx,
    [
      [-8, 2.4],
      [-5, 3.2],
      [-2.5, 3],
      [-4, 4.6],
      [-6.5, 3.8],
    ],
    palette.greyShade,
  );
  oval(ctx, -2.2, -1.6, 0.9, 0.6, palette.cream);
  oval(ctx, -8.2, 1.4, 0.9, 0.8, palette.ink);
  ctx.restore();
}

// ── The sky ───────────────────────────────────────────────────────────────

export interface Cloud {
  x: number;
  y: number;
  size: number;
  speed: number;
}

export function drawCloud(ctx: Ctx, x: number, y: number, size: number) {
  ctx.fillStyle = palette.cloud;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y - 8 * size, 60 * size, 12 * size, 6 * size);
  ctx.arc(x - 14 * size, y - 8 * size, 11 * size, 0, Math.PI * 2);
  ctx.arc(x + 4 * size, y - 13 * size, 15 * size, 0, Math.PI * 2);
  ctx.arc(x + 20 * size, y - 6 * size, 9 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.cloudShade;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y, 60 * size, 4 * size, 2 * size);
  ctx.fill();
}

// ── Everything else ───────────────────────────────────────────────────────

export function drawProp(ctx: Ctx, prop: Prop, t: number) {
  switch (prop.kind) {
    case 'great-hall':
      return greatHall(ctx, prop, t);
    case 'storehouse':
      return storehouse(ctx, prop);
    case 'peaked-tent':
      return peakedTent(ctx, prop, t);
    case 'lean-to':
      return leanTo(ctx, prop);
    case 'heart-tree':
      return heartTree(ctx, prop, t);
    case 'low-wall':
      return lowWall(ctx, prop);
    case 'wagon':
      return wagon(ctx, prop);
    case 'cart':
      return cart(ctx, prop, t);
    case 'ticket-booth':
      return ticketBooth(ctx, prop);
    case 'bench':
      return bench(ctx, prop);
    case 'planter':
      return planter(ctx, prop);
    case 'supplies':
      return supplies(ctx, prop);
    case 'bunting-pole':
      return buntingPole(ctx, prop, t);
  }
}

export function drawBooth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  booth(ctx, slot, name, t, glow);
}

/** A rounded callout with a line of text, pointing down at a screen point. */
export function label(ctx: Ctx, text: string, x: number, y: number) {
  const { colors, radius } = theme;
  ctx.font = canvasFont('small', 'bold');
  const width = ctx.measureText(text).width + 22;
  const height = theme.font.small + 14;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, Math.min(radius, height / 2));
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y + height / 2);
  ctx.lineTo(x + 6, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

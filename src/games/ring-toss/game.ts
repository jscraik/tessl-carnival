import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** A ring scores when it lands this close to the middle of a bottle neck. */
export const NECK_RADIUS = 14;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.5;
/** How far, in pixels, the aim sways either side of the pointer. */
export const SWAY = 18;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 40 } as const;
const BOTTLES_PER_ROW = 5;
/** Back to front: rows further back score more. */
const ROWS = [
  { y: 110, points: 30 },
  { y: 180, points: 20 },
  { y: 250, points: 10 },
];

export interface Bottle {
  x: number;
  y: number;
  points: number;
  /** Rings that have landed on this bottle this round. */
  rings: number;
}

export interface Throw {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the ring left the player's hand. */
  age: number;
}

export interface Miss {
  x: number;
  y: number;
}

export interface RingTossState {
  bottles: Bottle[];
  /** The ring in the air, if any. Rings are thrown one at a time. */
  ring: Throw | null;
  misses: Miss[];
  ringsLeft: number;
  score: number;
  /** Seconds since the round started, which drives the sway. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const spacing = WIDTH / (BOTTLES_PER_ROW + 1);
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: spacing * (i + 1),
      y: row.y,
      points: row.points,
      rings: 0,
    })),
  );
  return {
    bottles,
    ring: null,
    misses: [],
    ringsLeft: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/**
 * Where a throw aimed at the pointer will land, swaying side to side over time.
 * Rings only go forwards, so it never lands level with or behind the thrower.
 */
export function swayedAim(aimX: number, aimY: number, time: number): { x: number; y: number } {
  return {
    x: aimX + Math.sin(time * 3) * SWAY,
    y: Math.min(aimY + Math.sin(time * 4.3) * SWAY * 0.5, THROWER.y - 1),
  };
}

/** The bottle whose neck a ring landing at (x, y) goes over, if any. */
export function bottleAt(bottles: readonly Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS);
}

/** Throws one ring towards the aim point. Returns false if nothing was thrown. */
export function toss(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.ringsLeft === 0 || state.ring) return false;
  const target = swayedAim(aimX, aimY, state.time);
  state.ring = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: target.x,
    toY: target.y,
    age: 0,
  };
  state.ringsLeft -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const ring = state.ring;
  if (ring) {
    ring.age += dt;
    if (ring.age >= FLIGHT_TIME) {
      const bottle = bottleAt(state.bottles, ring.toX, ring.toY);
      if (bottle) {
        bottle.rings += 1;
        state.score += bottle.points;
      } else {
        state.misses.push({ x: ring.toX, y: ring.toY });
      }
      state.ring = null;
    }
  }

  if (state.ringsLeft === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.ellipse(x, y, NECK_RADIUS * scale, NECK_RADIUS * 0.45 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Shelves under each row of bottles.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(40, row.y + 40, WIDTH - 80, 8);
  }

  // Each bottle's neck tip is at (x, y), where a ring has to land.
  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 12, bottle.y + 16, 24, 24);
    ctx.fillRect(bottle.x - 5, bottle.y, 10, 16);
    ctx.fillStyle = colors.stripeB;
    ctx.beginPath();
    ctx.arc(bottle.x, bottle.y, 5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < bottle.rings; i++) drawRing(ctx, bottle.x, bottle.y + 14 - i * 4, 0.9);
  }

  ctx.globalAlpha = 0.5;
  for (const miss of state.misses) drawRing(ctx, miss.x, miss.y, 0.9);
  ctx.globalAlpha = 1;

  if (state.ring) {
    const { fromX, fromY, toX, toY, age } = state.ring;
    const t = Math.min(age / FLIGHT_TIME, 1);
    // A little arc, and the ring shrinks as it flies away from the player.
    const lift = Math.sin(t * Math.PI) * 60;
    drawRing(ctx, fromX + (toX - fromX) * t, fromY + (toY - fromY) * t - lift, 1.4 - t * 0.5);
  } else if (state.phase === 'playing' && state.ringsLeft > 0) {
    const target = swayedAim(aim.x, aim.y, state.time);
    ctx.strokeStyle = colors.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 6, 0, Math.PI * 2);
    ctx.moveTo(target.x - 12, target.y);
    ctx.lineTo(target.x + 12, target.y);
    ctx.moveTo(target.x, target.y - 12);
    ctx.lineTo(target.x, target.y + 12);
    ctx.stroke();
    drawRing(ctx, THROWER.x, THROWER.y, 1.4);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: ROWS[1].y };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        toss(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;

import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  SWAY,
  THROWER,
  bottleAt,
  createState,
  step,
  swayedAim,
  toss,
  type RingTossState,
} from './game';

/** Aims so the swayed throw lands exactly on (x, y) at the state's current time. */
function aimAt(state: RingTossState, x: number, y: number) {
  const offset = swayedAim(0, 0, state.time);
  return { x: x - offset.x, y: y - offset.y };
}

function throwAndLand(state: RingTossState, x: number, y: number) {
  const aim = aimAt(state, x, y);
  toss(state, aim.x, aim.y);
  step(state, FLIGHT_TIME);
}

describe('ring toss', () => {
  it('starts with every ring and no score', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(toss(state, 400, 150)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    toss(state, 400, 150);
    expect(toss(state, 400, 150)).toBe(false);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(toss(state, 400, 150)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('never throws backwards, even when aimed behind the player', () => {
    const state = createState();
    toss(state, THROWER.x, THROWER.y + 100);
    expect(state.ring!.toY).toBeLessThan(THROWER.y);
  });

  it('previews the same landing point the throw uses, even aimed behind the player', () => {
    const state = createState();
    const preview = swayedAim(THROWER.x, THROWER.y + 20, state.time);
    toss(state, THROWER.x, THROWER.y + 20);
    expect({ x: state.ring!.toX, y: state.ring!.toY }).toEqual(preview);
  });

  it('sways the aim but keeps it near the pointer', () => {
    for (const time of [0, 0.3, 1.7, 5]) {
      const aim = swayedAim(400, 200, time);
      expect(Math.abs(aim.x - 400)).toBeLessThanOrEqual(SWAY);
      expect(Math.abs(aim.y - 200)).toBeLessThanOrEqual(SWAY);
    }
    expect(swayedAim(400, 200, 0.3)).not.toEqual(swayedAim(400, 200, 0.6));
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwAndLand(state, bottle.x + NECK_RADIUS - 1, bottle.y);
    expect(state.score).toBe(bottle.points);
    expect(bottle.rings).toBe(1);
    expect(state.ring).toBeNull();
  });

  it('does not score a ring that misses every neck', () => {
    const state = createState();
    throwAndLand(state, 10, 400);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('does not score until the ring lands', () => {
    const state = createState();
    const bottle = state.bottles[0];
    const aim = aimAt(state, bottle.x, bottle.y);
    toss(state, aim.x, aim.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(bottle.points);
  });

  it('scores bottles further back higher', () => {
    const state = createState();
    const back = state.bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = state.bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
  });

  it('finds the bottle under a landing point and nothing between bottles', () => {
    const { bottles } = createState();
    expect(bottleAt(bottles, bottles[2].x, bottles[2].y)).toBe(bottles[2]);
    expect(bottleAt(bottles, bottles[2].x + NECK_RADIUS + 1, bottles[2].y)).toBeUndefined();
  });

  it('ends the round when the last ring lands', () => {
    const state = createState();
    state.ringsLeft = 1;
    toss(state, 400, 150);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });

  it('ends the round after every ring is thrown', () => {
    const state = createState();
    for (let i = 0; i < RINGS_PER_ROUND; i++) throwAndLand(state, 10, 400);
    expect(state.ringsLeft).toBe(0);
    expect(state.phase).toBe('over');
    expect(toss(state, 400, 150)).toBe(false);
  });
});

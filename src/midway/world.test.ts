import { describe, expect, it } from 'vitest';
import {
  boothInReach,
  canStand,
  createVisitors,
  createWalker,
  findPath,
  followPath,
  inputDirection,
  isBlocked,
  layoutMidway,
  pathToBooth,
  seededRandom,
  toScreen,
  toTile,
  updateVisitor,
  walk,
} from './world';

describe('layoutMidway', () => {
  it('gives every game its own booth, nearest the gate first', () => {
    const map = layoutMidway(['water-cannon', 'ring-toss', 'hook-a-duck']);
    const open = map.booths.filter((b) => b.gameId);
    expect(open.map((b) => b.gameId)).toEqual(['water-cannon', 'ring-toss', 'hook-a-duck']);
    expect(open[0].y).toBeGreaterThan(open[2].y);
  });

  it('fills spare slots with coming-soon booths', () => {
    const map = layoutMidway(['water-cannon']);
    expect(map.booths).toHaveLength(4);
    expect(map.booths.filter((b) => !b.gameId)).toHaveLength(3);
  });

  it('grows the avenue as games are added', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `game-${i}`);
    const small = layoutMidway(ids.slice(0, 1));
    const big = layoutMidway(ids);
    expect(big.booths.filter((b) => b.gameId)).toHaveLength(9);
    expect(big.height).toBeGreaterThan(small.height);
  });

  it('blocks booths and keeps the edge fenced', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(isBlocked(map, booth.x, booth.y)).toBe(true);
    expect(isBlocked(map, 0, 5)).toBe(true);
    expect(isBlocked(map, map.width - 1, 5)).toBe(true);
    expect(isBlocked(map, -1, 0)).toBe(true);
  });

  it('lets the player reach every booth from the gate', () => {
    const ids = Array.from({ length: 7 }, (_, i) => `game-${i}`);
    const map = layoutMidway(ids);
    expect(canStand(map, map.spawn.x, map.spawn.y)).toBe(true);
    for (const booth of map.booths) {
      const path = pathToBooth(map, map.spawn, booth);
      expect(path, `booth ${booth.index}`).toBeDefined();
      expect(boothInReach(map, path!.at(-1)!)).toBe(booth);
    }
  });

  it('never stacks booths and scenery on the same tile, however many games there are', () => {
    for (const count of [0, 1, 4, 9, 15]) {
      const map = layoutMidway(Array.from({ length: count }, (_, i) => `game-${i}`));
      const taken = new Set<string>();
      for (const thing of [...map.booths, ...map.props]) {
        for (let y = thing.y; y < thing.y + thing.h; y++) {
          for (let x = thing.x; x < thing.x + thing.w; x++) {
            expect(taken.has(`${x},${y}`), `${count} games: ${x},${y}`).toBe(false);
            expect(x > 0 && y > 0 && x < map.width - 1 && y < map.height - 1).toBe(true);
            taken.add(`${x},${y}`);
          }
        }
      }
    }
  });

  it('keeps the avenue clear from the gate to the great hall', () => {
    const map = layoutMidway(['water-cannon']);
    for (let y = 6; y < map.height - 1; y++) {
      expect(isBlocked(map, map.avenueX, y)).toBe(false);
      expect(isBlocked(map, map.avenueX + 1, y)).toBe(false);
    }
  });

  it('puts the great hall against the far wall, at the head of the avenue', () => {
    const map = layoutMidway(['water-cannon']);
    const hall = map.props.find((p) => p.kind === 'great-hall')!;
    expect(hall.y).toBe(1);
    expect(hall.x).toBeLessThanOrEqual(map.avenueX);
    expect(hall.x + hall.w).toBeGreaterThanOrEqual(map.avenueX + 2);
  });

  it('runs two cart ruts from the gate to a storehouse door, over open ground', () => {
    for (const count of [1, 2, 9]) {
      const map = layoutMidway(Array.from({ length: count }, (_, i) => `game-${i}`));
      const { ruts } = map.tracks;
      const start = ruts[0];
      expect(start.y).toBeGreaterThan(map.height - 1);
      expect(start.x).toBeGreaterThan(map.avenueX);
      expect(start.x).toBeLessThan(map.avenueX + 2);
      const end = ruts.at(-1)!;
      const store = map.props.find(
        (p) => p.kind === 'storehouse' && end.x === p.x + p.w && end.y > p.y && end.y < p.y + p.h,
      );
      expect(store, `${count} games`).toBeDefined();
      for (const point of ruts.slice(1, -1)) {
        expect(isBlocked(map, Math.floor(point.x), Math.floor(point.y))).toBe(false);
      }
    }
  });

  it('builds the courtyard round a great hall, storehouses and a heart tree', () => {
    const map = layoutMidway(['water-cannon']);
    const kinds = map.props.map((prop) => prop.kind);
    expect(kinds.filter((kind) => kind === 'great-hall')).toHaveLength(1);
    expect(kinds.filter((kind) => kind === 'storehouse')).toHaveLength(3);
    expect(kinds.filter((kind) => kind === 'heart-tree')).toHaveLength(1);
    const hall = map.props.find((prop) => prop.kind === 'great-hall')!;
    expect(hall.x + hall.w / 2).toBe(map.avenueX + 1);
  });

  it('leaves room to walk behind the heart tree and the storehouse by the gate', () => {
    const map = layoutMidway(['water-cannon', 'ring-toss']);
    for (const kind of ['heart-tree', 'storehouse'] as const) {
      const prop = map.props.filter((p) => p.kind === kind).at(-1)!;
      for (let x = prop.x; x < prop.x + prop.w; x++) {
        const behind = { x: x + 0.5, y: prop.y - 0.5 };
        expect(canStand(map, behind.x, behind.y), `${kind} at ${x}`).toBe(true);
        expect(findPath(map, map.spawn, behind), `${kind} at ${x}`).toBeDefined();
      }
    }
  });

  it('leads a boot trail from the avenue to the archery shelter', () => {
    const map = layoutMidway(['water-cannon']);
    const shelter = map.props.find((p) => p.kind === 'lean-to')!;
    const end = map.tracks.trail.at(-1)!;
    expect(end.x).toBeGreaterThan(shelter.x);
    expect(end.x).toBeLessThan(shelter.x + shelter.w);
    // It ends under the front of the shelter's roof, where the targets are.
    expect(end.y).toBeGreaterThan(shelter.y + shelter.h - 1);
    expect(map.ground[Math.floor(map.tracks.trail[0].y) * map.width + 7]).toBe('path');
  });

  it('tramples slush in front of each open stall only', () => {
    const map = layoutMidway(['water-cannon', 'ring-toss']);
    expect(map.tracks.queues).toHaveLength(2);
  });

  it('walls the heart tree into the godswood, with one way in', () => {
    const map = layoutMidway(['water-cannon', 'ring-toss']);
    const tree = map.props.find((p) => p.kind === 'heart-tree')!;
    const walls = map.props.filter((p) => p.kind === 'low-wall');
    const left = Math.min(...walls.map((w) => w.x));
    const top = Math.min(...walls.map((w) => w.y));
    expect(tree.x).toBeGreaterThan(left);
    expect(tree.y).toBeGreaterThan(top);
    // The only open tiles on the enclosure's edge are the gap in its wall.
    const gaps: string[] = [];
    for (let x = left; x < map.width - 1; x++)
      if (!isBlocked(map, x, top)) gaps.push(`${x},${top}`);
    for (let y = top; y < map.height - 1; y++)
      if (!isBlocked(map, left, y)) gaps.push(`${left},${y}`);
    expect(gaps).toHaveLength(1);
    const path = findPath(map, map.spawn, { x: tree.x - 0.5, y: tree.y + 0.5 });
    expect(path).toBeDefined();
    expect(path!.some((p) => `${Math.floor(p.x)},${Math.floor(p.y)}` === gaps[0])).toBe(true);
  });

  it('stacks supplies beside every market stall', () => {
    const map = layoutMidway(Array.from({ length: 9 }, (_, i) => `game-${i}`));
    const carts = map.props.filter((p) => p.kind === 'cart');
    expect(carts.length).toBeGreaterThan(0);
    for (const cart of carts) {
      const near = map.props.find(
        (p) =>
          p.kind === 'supplies' &&
          p.variant === cart.variant &&
          Math.abs(p.x - cart.x) + Math.abs(p.y - cart.y) === 1,
      );
      expect(near, `cart at ${cart.x},${cart.y}`).toBeDefined();
    }
  });

  it('is the same on every visit', () => {
    expect(layoutMidway(['a'])).toEqual(layoutMidway(['a']));
  });
});

describe('isometric projection', () => {
  it('turns tiles into screen pixels and back', () => {
    expect(toScreen(1, 0)).toEqual({ x: 16, y: 8 });
    expect(toScreen(0, 1)).toEqual({ x: -16, y: 8 });
    const back = toTile(toScreen(3.25, 7.5).x, toScreen(3.25, 7.5).y);
    expect(back.x).toBeCloseTo(3.25);
    expect(back.y).toBeCloseTo(7.5);
  });

  it('walks up the screen when up is pressed', () => {
    const up = inputDirection(0, -1);
    const step = toScreen(up.x, up.y);
    expect(step.x).toBeCloseTo(0);
    expect(step.y).toBeLessThan(0);
    expect(Math.hypot(up.x, up.y)).toBeCloseTo(1);
    expect(inputDirection(0, 0)).toEqual({ x: 0, y: 0 });
  });
});

describe('walking', () => {
  it('moves freely across open ground', () => {
    const map = layoutMidway([]);
    const walker = createWalker(map.spawn);
    walk(map, walker, { x: 0, y: -1 }, 0.25);
    expect(walker.y).toBeCloseTo(map.spawn.y - 0.25 * 4.2);
    expect(walker.walking).toBe(true);
    expect(walker.facing).toBe('back');
  });

  it("can't walk through a booth", () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    const walker = createWalker({ x: booth.x + 1, y: booth.y + booth.h + 0.5 });
    for (let i = 0; i < 60; i++) walk(map, walker, { x: 0, y: -1 }, 1 / 60);
    expect(walker.y).toBeGreaterThanOrEqual(booth.y + booth.h + 0.3 - 1e-9);
  });

  it('follows a path to the end', () => {
    const map = layoutMidway([]);
    const walker = createWalker(map.spawn);
    walker.path = findPath(map, walker, { x: map.avenueX, y: 5 })!;
    let done = false;
    for (let i = 0; i < 600 && !done; i++) done = followPath(walker, 1 / 30);
    expect(done).toBe(true);
    expect(walker.x).toBe(map.avenueX + 0.5);
    expect(walker.y).toBe(5.5);
  });
});

describe('findPath', () => {
  it('goes round booths rather than through them', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    const path = findPath(
      map,
      { x: booth.x - 0.5, y: booth.y + 1 },
      { x: booth.x + booth.w, y: booth.y + 1 },
    )!;
    expect(path).toBeDefined();
    for (const step of path)
      expect(isBlocked(map, Math.floor(step.x), Math.floor(step.y))).toBe(false);
  });

  it('gives up on tiles nobody can stand on', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(findPath(map, map.spawn, { x: booth.x, y: booth.y })).toBeUndefined();
  });
});

describe('boothInReach', () => {
  it('finds the booth the player is standing at, and nothing out in the open', () => {
    const map = layoutMidway(['water-cannon']);
    const booth = map.booths[0];
    expect(boothInReach(map, { x: booth.x + 1, y: booth.y + booth.h + 0.5 })).toBe(booth);
    expect(boothInReach(map, map.spawn)).toBeUndefined();
  });
});

describe('visitors', () => {
  it('stroll the midway without walking into anything', () => {
    const map = layoutMidway(['water-cannon']);
    const random = seededRandom(1);
    const visitors = createVisitors(map, 5, random);
    for (let i = 0; i < 900; i++) {
      for (const visitor of visitors) updateVisitor(map, visitor, 1 / 30, random);
    }
    for (const visitor of visitors) {
      expect(isBlocked(map, Math.floor(visitor.x), Math.floor(visitor.y))).toBe(false);
      expect(visitor.stride).toBeGreaterThan(0);
    }
  });
});

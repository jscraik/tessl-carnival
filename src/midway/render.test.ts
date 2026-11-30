import { describe, expect, it } from 'vitest';
import { BOOTH_SIGN_HEIGHT, boothContains, propBounds, type Box } from './render';
import { layoutMidway, toScreen } from './world';

const { booths } = layoutMidway(['a', 'b', 'c', 'd', 'e', 'f']);

it('picks the visible centre and edges of each sign in drawing order', () => {
  for (const booth of booths) {
    const c = toScreen(booth.x + 1, booth.y + 1);
    for (const u of [-29, 0, 29]) {
      const point = { x: c.x + 0.894 * u, y: c.y - BOOTH_SIGN_HEIGHT + 6 + 0.447 * u };
      const picked = booths
        .filter((slot) => boothContains(slot, point))
        .sort((a, b) => b.x + b.y - a.x - a.y)[0];
      expect(picked).toBe(booth);
    }
    for (const dx of [-34, 34]) {
      expect(boothContains(booth, { x: c.x + dx, y: c.y - 23 })).toBe(true);
    }
  }
});

const inside = (box: Box, x: number, y: number) =>
  x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

describe('avenue post bounds', () => {
  const map = layoutMidway(['a', 'b', 'c']);
  const posts = map.props.filter((prop) => prop.kind === 'bunting-pole');

  it('covers the post, its lantern and the widest glow', () => {
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      const box = propBounds(post);
      const c = toScreen(post.x + 0.5, post.y + 0.5);
      const side = post.variant === 0 ? 1 : -1;
      // The post's snowy cap, and the edge of the glow round the lantern.
      expect(inside(box, c.x, c.y - 45.7)).toBe(true);
      expect(inside(box, c.x + side * (6 + 16 * 1.08), c.y - 30)).toBe(true);
      expect(inside(box, c.x + side * 6, c.y - 30 - 16 * 1.08 * 0.8)).toBe(true);
    }
  });
});

describe('heart tree bounds', () => {
  it('covers its crown and its shadow', () => {
    const map = layoutMidway(['a', 'b']);
    const tree = map.props.find((prop) => prop.kind === 'heart-tree')!;
    const box = propBounds(tree);
    const c = toScreen(tree.x + tree.w / 2, tree.y + tree.h / 2);
    // The crown's widest clumps, its top, and the far edge of the shadow.
    expect(inside(box, c.x - 46, c.y - 64)).toBe(true);
    expect(inside(box, c.x + 46, c.y - 64)).toBe(true);
    expect(inside(box, c.x, c.y - 91)).toBe(true);
    expect(inside(box, c.x + 55, c.y + 5)).toBe(true);
  });
});

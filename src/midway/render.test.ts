import { describe, expect, it } from 'vitest';
import { BOOTH_SIGN_HEIGHT, boothBounds, boothHitBounds, propBounds, type Box } from './render';
import { layoutMidway, toScreen } from './world';

const inside = (box: Box, x: number, y: number) =>
  x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

describe('booth bounds', () => {
  const map = layoutMidway(['a', 'b', 'c', 'd', 'e', 'f']);

  it('keeps the click box inside the drawing box', () => {
    for (const booth of map.booths) {
      const hit = boothHitBounds(booth);
      const drawn = boothBounds(booth);
      expect(hit.left).toBeGreaterThanOrEqual(drawn.left);
      expect(hit.right).toBeLessThanOrEqual(drawn.right);
      expect(hit.top).toBeGreaterThanOrEqual(drawn.top);
      expect(hit.bottom).toBeLessThanOrEqual(drawn.bottom);
    }
  });

  it("never picks the booth in front when you click the centre of a rear booth's sign", () => {
    for (const rear of map.booths) {
      const c = toScreen(rear.x + 1, rear.y + 1);
      const sign = { x: c.x, y: c.y - BOOTH_SIGN_HEIGHT + 6 };
      for (const front of map.booths) {
        if (front === rear || front.x + front.y <= rear.x + rear.y) continue;
        expect(inside(boothHitBounds(front), sign.x, sign.y)).toBe(false);
      }
    }
  });
});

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

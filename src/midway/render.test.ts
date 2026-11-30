import { describe, expect, it } from 'vitest';
import { BOOTH_SIGN_HEIGHT, boothBounds, boothHitBounds, type Box } from './render';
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

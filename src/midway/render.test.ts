import { expect, it } from 'vitest';
import { BOOTH_SIGN_HEIGHT, boothContains } from './render';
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

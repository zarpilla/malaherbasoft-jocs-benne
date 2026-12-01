import { describe, expect, it } from 'vitest';
import { inventoryMaxScrollOffset } from '../src/engine/gui/inventoryScroll';

describe('inventoryMaxScrollOffset', () => {
  it('does not scroll when everything fits', () => {
    for (const n of [0, 1, 7, 8, 14]) expect(inventoryMaxScrollOffset(n, 2, 7, 'vertical')).toBe(0);
  });
  it('stops when the last row with items is the last of the panel', () => {
    expect(inventoryMaxScrollOffset(15, 2, 7, 'vertical')).toBe(7);
    expect(inventoryMaxScrollOffset(21, 2, 7, 'vertical')).toBe(7);
    expect(inventoryMaxScrollOffset(22, 2, 7, 'vertical')).toBe(14);
  });
  it('comes back up when items are taken away (15 → 8, the second row on top)', () => {
    expect(Math.min(7, inventoryMaxScrollOffset(8, 2, 7, 'vertical'))).toBe(0);
  });
  it('works with a single row and horizontally', () => {
    expect(inventoryMaxScrollOffset(9, 1, 6, 'vertical')).toBe(6);
    expect(inventoryMaxScrollOffset(9, 1, 6, 'horizontal')).toBe(3);
  });
});

/**
 * The furthest an inventory panel can be scrolled (index of the item in its first slot), for `n` items.
 * Vertically it moves by whole rows, until the last row with items is the panel's last row: with fewer items
 * (the game takes some away) the view comes back up, and there is never a nearly empty page with items hidden above.
 */
export function inventoryMaxScrollOffset(
  n: number,
  rows: number,
  cols: number,
  direction: 'horizontal' | 'vertical' | undefined,
): number {
  if (n <= 0 || rows <= 0 || cols <= 0) {
    return 0;
  }
  if (direction === 'horizontal') {
    return Math.max(0, n - rows * cols);
  }
  return Math.max(0, Math.ceil(n / cols) - rows) * cols;
}

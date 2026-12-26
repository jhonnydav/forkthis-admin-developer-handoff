/** Fit a column series to its actual category count. Narrow screens may scroll
 * only the plot; wide screens should not spread a small group of bars across
 * an arbitrarily large panel. Every category retains a readable label slot. */
export function columnPlotBounds(count: number, minSlot = 64, idealSlot = 112, axis = 0) {
  const columns = Math.max(1, count)
  return { minWidth: columns * minSlot + axis, maxWidth: columns * idealSlot + axis }
}

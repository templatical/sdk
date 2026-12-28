/**
 * A unitless zero is a valid length on its own but not inside `calc()` or
 * `max()`, which need `0px` to subtract from or add to.
 *
 * The digits after the integer zeros must stay tied to the dot: `0+\.?0*` lets
 * two runs of zeros match the same input and backtracks quadratically.
 */
export function normalizeRadius(radius: string): string {
  return /^[+-]?(?:0+(?:\.0*)?|\.0+)$/.test(radius) ? "0px" : radius;
}

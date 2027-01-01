// Minimum dictionary matches, indexed by starting level.
export const minimum = [
  Infinity,
  7000,
  3500,
  2200,
  1500,
  1000,
  650,
  450,
  301,
  180,
  100,
];
export function levelFor(matches) {
  return minimum.findIndex((n) => matches >= n);
}

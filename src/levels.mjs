// Minimum dictionary matches, indexed by starting level.
export const turnsPerPlayer = 3;
export const minimum = [
  Infinity,
  8500,
  4200,
  2600,
  1800,
  1200,
  800,
  550,
  360,
  220,
  120,
];
export function levelFor(matches) {
  return minimum.findIndex((n) => matches >= n);
}

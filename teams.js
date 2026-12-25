// Shared by the server, the live race screens and the offline preview.
export const TEAM_SIZE = 5;
// Use the roster size before the first round's offline removals.
export function metersPerTap(count, signal = "go") {
  if (!count) return 0;
  const multiplier = signal === "turbo" ? 2 : signal === "storm" ? 0.5 : 1;
  return (TEAM_SIZE * multiplier) / count;
}

export const LANES = 8;
export const names = [
  "Red Rocket",
  "Blue Blizzard",
  "Green Elf",
  "Golden Star",
  "Purple Magic",
  "Orange Flame",
  "Pink Candy",
  "Snow Knight",
  "Mint Comet",
  "Ruby Bells",
  "Lime Flash",
  "Coral Dash",
  "Indigo Sky",
  "Aqua Frost",
  "Peach Glow",
  "Silver Moon",
];
export const MAX_TEAMS = names.length;
export const colors = [
  "#ff5059",
  "#40a5ff",
  "#31dc9b",
  "#ffcf39",
  "#b994ff",
  "#ff9141",
  "#ff82cb",
  "#e1f7ff",
  "#83ffe2",
  "#ff477e",
  "#b8ef4a",
  "#ff887c",
  "#929aff",
  "#22d8ff",
  "#ffc895",
  "#b4c7e5",
];
export const points = [100, 80, 60, 50, 40, 30, 20, 10, 8, 7, 6, 5, 4, 3, 2, 1];

// Equal distances use the photo finish time, then preserve the previous
// lane positions without breaking shared ranks. Never reorder team IDs.
export const order = (a, b) =>
  Number(a.count === 0) - Number(b.count === 0) ||
  Math.round(b.d * 1e6) - Math.round(a.d * 1e6) ||
  (a.finish ?? Infinity) - (b.finish ?? Infinity) ||
  0;
export function ranks(teams) {
  const sorted = teams
    .slice()
    .sort((a, b) => order(a, b) || (a.slot ?? a.i) - (b.slot ?? b.i));
  sorted.forEach((t, i) => {
    t.slot = i;
    t.rank = i && order(t, sorted[i - 1]) === 0 ? sorted[i - 1].rank : i + 1;
  });
}

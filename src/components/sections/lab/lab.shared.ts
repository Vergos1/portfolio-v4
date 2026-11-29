export type FlipSort = 'year' | 'type' | 'name';
export type FlipTile = { year: number; type: string; name: string };
export const FLIP_START: FlipSort = 'year';
export const flipOrder = (locale: string): Record<FlipSort, (a: FlipTile, b: FlipTile) => number> => ({
  year: (a, b) => b.year - a.year || a.name.localeCompare(b.name, locale),
  type: (a, b) => a.type.localeCompare(b.type),
  name: (a, b) => a.name.localeCompare(b.name, locale),
});

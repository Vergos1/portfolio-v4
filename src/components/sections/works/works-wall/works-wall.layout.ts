const ROWS = [[7, 5], [4, 4, 4], [5, 7], [6, 6], [8, 4]];

export const OFF = 'is-off';
export const isOff = (card: HTMLElement) => card.classList.contains(OFF);

export type Slot = { col: string; big: boolean };

export function slots(count: number): Slot[] {
  const out: Slot[] = [];
  let i = 0, r = 0;
  while (i < count) {
    let row = ROWS[r % ROWS.length];
    const left = count - i;
    if (left < row.length) row = left === 1 ? [12] : left === 2 ? [7, 5] : [4, 4, 4];
    for (const span of row) {
      if (i >= count) break;
      out.push({ col: span === 12 ? '3 / span 8' : `span ${span}`, big: span >= 7 });
      i++;
    }
    r++;
  }
  return out;
}

/** Re-apply slots to the cards still on the wall. The slot goes into --col, not an inline grid-column:
    Flip resets the inline grid-area when a flip ends, which would wipe it. */
export function layout(cards: HTMLElement[]) {
  const vis = cards.filter(c => !isOff(c));
  slots(vis.length).forEach((s, i) => { vis[i].style.setProperty('--col', s.col); vis[i].classList.toggle('big', s.big); });
}

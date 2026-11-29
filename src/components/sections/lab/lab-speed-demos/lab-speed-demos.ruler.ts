export type ZoneRuler = {
  pen: (label: string, v: number) => void;
  tag: (v: number) => void;
  clear: () => void;
};

export function zoneRuler(root: HTMLElement, { max, fmt, keep = 6 }: { max: number; fmt: (v: number) => string; keep?: number }): ZoneRuler {
  const strip = root.querySelector<HTMLElement>('.zr-strip')!, tag = root.querySelector<HTMLElement>('.zr-tag')!, tagText = tag.querySelector('b')!;
  const pens: HTMLElement[] = [];
  const pos = (v: number) => Math.max(0, Math.min(1, v / max)).toFixed(4);
  return {
    pen(label, v) {
      const el = document.createElement('i');
      // a crowded neighbour keeps its tick but hides its number, so the newest number stays readable
      pens.forEach(o => { if (Math.abs(+o.style.getPropertyValue('--p') - +pos(v)) < 0.06) o.classList.add('q'); });
      el.className = 'zr-pen';
      el.style.setProperty('--p', pos(v));
      el.style.setProperty('--r', (Math.random() * 6 - 3).toFixed(1) + 'deg');
      const b = document.createElement('b'); b.textContent = label; el.appendChild(b);
      strip.appendChild(el); pens.push(el);
      while (pens.length > keep) pens.shift()!.remove();
    },
    tag(v) { tagText.textContent = fmt(v); tag.style.setProperty('--p', pos(v)); tag.hidden = false; },
    clear() { pens.splice(0).forEach(el => el.remove()); tag.hidden = true; tagText.textContent = ''; },
  };
}

export const HAS_EVENT_TIMING = (() => {
  try { return PerformanceObserver.supportedEntryTypes.includes('event') && 'interactionId' in PerformanceEventTiming.prototype; } catch { return false; }
})();

export const spin = (ms: number) => { const end = performance.now() + ms; while (performance.now() < end) { } };

const task = () => new Promise<void>(ok => { const mc = new MessageChannel(); mc.port1.onmessage = () => ok(); mc.port2.postMessage(0); });

export const afterPaint = () => new Promise<number>(ok => requestAnimationFrame(() => task().then(() => ok(performance.now()))));

type Scheduler = { yield?: () => Promise<void> };
export const yieldToMain = (): Promise<void> => {
  const s = (globalThis as { scheduler?: Scheduler }).scheduler;
  return s && typeof s.yield === 'function' ? s.yield() : task();
};

export type TimingEntry = { name: string; startTime: number; duration: number; processingStart: number; processingEnd: number; interactionId?: number };
export type Split = { total: number; wait: number; hand: number; paint: number };

/* INP's maths, as in web-vitals' attribution build: total = the longest entry of the interaction,
   waiting = first entry's processingStart − startTime, handler = Σ processing, to paint = the rest.
   The sum runs over the union of processing spans: a keyboard click is dispatched inside keypress or keyup and must count once. */
export function split(g: TimingEntry[]): Split {
  const total = Math.max(...g.map(e => e.duration));
  const first = g.reduce((a, b) => (b.startTime < a.startTime ? b : a));
  const wait = Math.max(0, first.processingStart - first.startTime);
  let hand = 0, a = 0, b = 0, open = false;
  for (const [s, e] of g.map(x => [x.processingStart, x.processingEnd]).sort((x, y) => x[0] - y[0])) {
    if (open && s <= b) { b = Math.max(b, e); continue; }
    if (open) hand += b - a;
    a = s; b = Math.max(s, e); open = true;
  }
  if (open) hand += b - a;
  hand = Math.min(hand, Math.max(0, total - wait));
  return { total, wait, hand, paint: Math.max(0, total - wait - hand) };
}

import type { LabDemoEntry } from '@/types';

export const LAB_DEMOS: readonly LabDemoEntry[] = [
  { id: 'd8', load: () => import('./layout-shift/layout-shift.demo').then(m => m.layoutShift) },
  { id: 'd9', load: () => import('./input-delay/input-delay.demo').then(m => m.inputDelay) },
  { id: 'd10', load: () => import('./bus-lane/bus-lane.demo').then(m => m.busLane) },
];

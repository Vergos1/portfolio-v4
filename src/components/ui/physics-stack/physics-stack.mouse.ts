'use client';
/* Matter.js mouse for <PhysicsStack>: grab and throw the labels with the pointer, and take the mouse off again.
   Matter 0.20 has no call that removes the listeners Mouse.create() puts on its element (Mouse.setElement).
   Matter itself comes in as an argument: it is a lazy chunk (lib loadMatter). */
import type MatterJS from 'matter-js';
import type { Matter } from '@/lib';

type MouseHandler = 'mousemove' | 'mousedown' | 'mouseup' | 'mousewheel';
type MouseWithHandlers = MatterJS.Mouse & Record<MouseHandler, EventListener>;

const MOUSE_EVENTS: readonly (readonly [string, MouseHandler])[] = [
  ['mousemove', 'mousemove'], ['mousedown', 'mousedown'], ['mouseup', 'mouseup'], ['wheel', 'mousewheel'],
  ['touchmove', 'mousemove'], ['touchstart', 'mousedown'], ['touchend', 'mouseup'],
];
/** Names the wheel listener had across Matter versions: the wheel keeps scrolling the page instead of feeding Matter. */
const WHEEL_EVENTS = ['mousewheel', 'DOMMouseScroll', 'wheel'];

export function grabWithMouse(Matter: Matter, engine: MatterJS.Engine, el: HTMLElement): () => void {
  const mouse = Matter.Mouse.create(el) as MouseWithHandlers;
  WHEEL_EVENTS.forEach(ev => el.removeEventListener(ev, mouse.mousewheel));
  Matter.Composite.add(engine.world, Matter.MouseConstraint.create(engine, {
    mouse, constraint: { stiffness: 0.08, damping: 0.1, render: { visible: false } } as MatterJS.IConstraintDefinition,
  }));
  return () => {
    MOUSE_EVENTS.forEach(([ev, handler]) => el.removeEventListener(ev, mouse[handler]));
    Matter.Mouse.clearSourceEvents(mouse);
  };
}

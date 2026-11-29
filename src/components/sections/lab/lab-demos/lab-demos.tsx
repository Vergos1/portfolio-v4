'use client';
import { useEffect } from 'react';
import type MatterJS from 'matter-js';
import { Flip } from 'gsap/Flip';
import { prefersReduced, finePointer, memeSrc, onPressReveal, loadMatter, type Matter, currentTheme, onThemeChange, themeToken } from '@/lib';
import { gsap } from '@/lib/gsap';
import { LAB_PAGE_TURN_PIN, MATTER_IDLE_MS } from '@/constants';
import { flipOrder, type FlipSort, type FlipTile } from '../lab.shared';

type Props = {
  words: string[];
  pics: string[];
  startPic: string;
  halftone: string;
  texts: { paused: string; d1h2t: string; d7nogl: string };
  locale: string;
};

type Body = MatterJS.Body & { el: HTMLElement; w: number; h: number; cat?: boolean };

export function LabDemos({ words, pics, startPic, halftone, texts, locale }: Props) {
  useEffect(() => {
    const start = (): (() => void) | undefined => {
    const root = document.getElementById('main');
    if (!root) return;
    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
    const reduce = prefersReduced(), fine = finePointer();
    const G = gsap;
    G.registerPlugin(Flip);

    const off: (() => void)[] = [];
    const on = (el: EventTarget, ev: string, fn: (e: never) => void, opt?: AddEventListenerOptions) => {
      el.addEventListener(ev, fn as EventListener, opt); off.push(() => el.removeEventListener(ev, fn as EventListener, opt));
    };
    const tick = (fn: () => void) => { G.ticker.add(fn); off.push(() => G.ticker.remove(fn)); };
    const ctx = G.context(() => {}, root);

    const vis: Record<string, boolean> = {};
    const watchers: Record<string, ((v: boolean) => void)[]> = {};
    const io = new IntersectionObserver(es => es.forEach(e => {
      const id = (e.target as HTMLElement).id; vis[id] = e.isIntersecting;
      e.target.querySelector('.stage')?.classList.toggle('paused', !e.isIntersecting);
      (watchers[id] || []).forEach(fn => fn(e.isIntersecting));
    }), { rootMargin: '80px 0px' });
    $$('.demo').forEach(d => { (d.querySelector('.stage') as HTMLElement).dataset.paused = texts.paused; io.observe(d); });
    off.push(() => io.disconnect());
    const onVis = (id: string, fn: (v: boolean) => void) => (watchers[id] = watchers[id] || []).push(fn);

    (() => {
      const box = $('#d1 .runaway'), stage = $('#d1 .stage');
      const cs = [...box.querySelectorAll<HTMLElement>('.c')];
      if (!fine) $('#d1 .hint').textContent = texts.d1h2t;
      if (reduce) { $('#d1 .rs').hidden = true; return; }
      const qx = cs.map(c => G.quickTo(c, 'x', { duration: 0.5, ease: 'power3' })), qy = cs.map(c => G.quickTo(c, 'y', { duration: 0.5, ease: 'power3' }));
      let home: number[][] = [];
      const measure = () => { G.set(cs, { x: 0, y: 0 }); home = cs.map(c => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
      const scatter = () => ctx.add(() => G.timeline()
        .to(cs, { x: () => G.utils.random(-260, 260), y: () => G.utils.random(-140, 140), rotation: () => G.utils.random(-160, 160), duration: 0.45, ease: 'power3.out', stagger: { each: 0.015, from: 'random' } })
        .to(cs, { x: 0, y: 0, rotation: (_i: number, el: HTMLElement) => +(el.dataset.r || 0), duration: 1.1, ease: 'elastic.out(1,.4)', stagger: { each: 0.02, from: 'random' } }, '+=.15'));
      if (fine) {
        on(stage, 'pointerenter', measure);
        on(stage, 'pointermove', (e: PointerEvent) => {
          if (!vis.d1) return;
          cs.forEach((_c, i) => {
            const [hx, hy] = home[i] || [0, 0], dx = hx - e.clientX, dy = hy - e.clientY, d = Math.hypot(dx, dy) || 1, R = 190;
            const k = Math.max(0, 1 - d / R) ** 1.6 * 110; qx[i](dx / d * k); qy[i](dy / d * k);
          });
        });
        on(stage, 'pointerleave', () => cs.forEach((_c, i) => { qx[i](0); qy[i](0); }));
        on(window, 'scroll', () => { home = []; }, { passive: true });
        on(stage, 'pointermove', () => { if (!home.length) measure(); });
      } else on(stage, 'click', scatter);
      on($('#d1 .rs'), 'click', scatter);
      ctx.add(() => G.from(cs, { y: -120, rotation: () => G.utils.random(-90, 90), opacity: 0, duration: 0.8, ease: 'back.out(1.6)', stagger: { each: 0.04, from: 'random' }, scrollTrigger: { trigger: '#d1', start: 'top 80%', once: true } }));
    })();

    (() => {
      const stage = $('#d2 .stage'), addcat = $<HTMLButtonElement>('#d2 .addcat');
      const added: HTMLElement[] = [];
      off.push(() => added.forEach(el => el.remove()));
      if (reduce) {
        const wrap = document.createElement('div'); wrap.style.cssText = 'padding:18px;display:flex;flex-wrap:wrap;gap:10px'; let sn = 0;
        const fill = (k: number) => { wrap.innerHTML = Array.from({ length: k }, () => sn++).map(i => `<span class="dymo ${['', 'o', 'l'][i % 3]}" style="position:static">${words[i % words.length]}</span>`).join(''); };
        fill(10); stage.appendChild(wrap); added.push(wrap); addcat.hidden = true;
        on($('#d2clear'), 'click', () => fill(4));
        return;
      }
      let Engine!: Matter['Engine'], Runner!: Matter['Runner'], Bodies!: Matter['Bodies'], Composite!: Matter['Composite'], Mouse!: Matter['Mouse'], MouseConstraint!: Matter['MouseConstraint'];
      let engine: MatterJS.Engine | null = null, runner: MatterJS.Runner | null = null, bodies: Body[] = [], walls: MatterJS.Body[] = [], n = 0, started = false;
      let dead = false, running = false;
      off.push(() => { dead = true; });
      const matter = new Promise<void>((res, rej) => {
        const fetchIt = () => loadMatter().then(m => { ({ Engine, Runner, Bodies, Composite, Mouse, MouseConstraint } = m); res(); }, rej);
        if ('requestIdleCallback' in window) { const id = requestIdleCallback(fetchIt, { timeout: MATTER_IDLE_MS }); off.push(() => cancelIdleCallback(id)); }
        else fetchIt();
      });
      const cap = fine ? 36 : 20;
      const add = (x: number, y: number) => {
        const el = document.createElement('span'); el.className = 'dymo ' + ['', 'o', 'l'][n % 3]; el.textContent = words[n++ % words.length]; el.setAttribute('aria-hidden', 'true');
        stage.appendChild(el); added.push(el);
        const w = el.offsetWidth, h = el.offsetHeight;
        const b = Bodies.rectangle(x, y, w, h, { chamfer: { radius: 2 }, restitution: 0.3, friction: 0.4, angle: G.utils.random(-0.6, 0.6) }) as Body; b.el = el; b.w = w; b.h = h;
        Composite.add(engine!.world, b); bodies.push(b);
        if (bodies.length > cap) { const old = bodies.shift()!; Composite.remove(engine!.world, old); old.el.remove(); }
      };
      const build = () => {
        if (!engine) return;
        const W = stage.clientWidth, H = stage.clientHeight, st = { isStatic: true };
        if (walls.length) Composite.remove(engine.world, walls);
        walls = [Bodies.rectangle(W / 2, H + 40, W * 3, 80, st), Bodies.rectangle(-40, H / 2, 80, H * 4, st), Bodies.rectangle(W + 40, H / 2, 80, H * 4, st)];
        Composite.add(engine.world, walls);
      };
      const start = () => {
        if (started) return; started = true;
        engine = Engine.create({ gravity: { x: 0, y: 1.1, scale: 0.001 }, positionIterations: 14, velocityIterations: 10 }); runner = Runner.create(); build();
        for (let i = 0; i < (fine ? 9 : 6); i++) add(G.utils.random(60, stage.clientWidth - 60), -40 - i * 50);
        if (fine) {
          const mouse = Mouse.create(stage);
          const m = mouse as unknown as { element: HTMLElement; mousewheel: EventListener };
          ['mousewheel', 'DOMMouseScroll', 'wheel'].forEach(ev => m.element.removeEventListener(ev, m.mousewheel));
          Composite.add(engine.world, MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.08, damping: 0.1, render: { visible: false } } as MatterJS.IConstraintDefinition }));
        }
        tick(() => { if (!vis.d2) return; for (const b of bodies) b.el.style.transform = `translate(${b.position.x - b.w / 2}px,${b.position.y - b.h / 2}px) rotate(${b.angle}rad)`; });
        let down: number[] | null = null;
        on(stage, 'pointerdown', (e: PointerEvent) => { down = [e.clientX, e.clientY]; });
        on(stage, 'click', (e: MouseEvent) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = stage.getBoundingClientRect(); add(e.clientX - r.left, Math.min(e.clientY - r.top, 40)); });
        on(window, 'resize', build);
      };
      const run = () => {
        const go = !!vis.d2 && !dead;
        if (go === running || (go && !Runner)) return;
        running = go;
        if (go) { start(); Runner.run(runner!, engine!); } else if (runner) Runner.stop(runner);
      };
      onVis('d2', run);
      matter.then(run, () => {});
      off.push(() => { if (runner) Runner.stop(runner); if (engine) { Composite.clear(engine.world, false); Engine.clear(engine); } });
      on($('#d2clear'), 'click', () => {
        if (!started) return;
        bodies.forEach(b => { Composite.remove(engine!.world, b); b.el.remove(); }); bodies = [];
        for (let i = 0; i < 4; i++) add(G.utils.random(60, stage.clientWidth - 60), -40 - i * 60);
      });
      const CATS = ['m37', 'm45', 'm48', 'm49', 'm50', 'm39']; let ci = 0;
      on(addcat, 'click', (e: MouseEvent) => {
        e.stopPropagation(); if (!started) return;
        const el = document.createElement('img'); el.src = memeSrc(CATS[ci++ % CATS.length]); el.alt = ''; el.className = 'labcat'; el.draggable = false; el.setAttribute('aria-hidden', 'true');
        stage.appendChild(el); added.push(el);
        const s = fine ? 74 : 60; el.style.width = el.style.height = s + 'px';
        const b = Bodies.rectangle(G.utils.random(s, stage.clientWidth - s), -s, s, s, { chamfer: { radius: 3 }, restitution: 0.35, friction: 0.4, angle: G.utils.random(-0.5, 0.5) }) as Body;
        b.el = el; b.w = s; b.h = s; b.cat = true; Composite.add(engine!.world, b); bodies.push(b);
      });
      const mo = new MutationObserver(() => {
        if (!engine || !document.documentElement.classList.contains('memes-off')) return;
        bodies = bodies.filter(b => { if (!b.cat) return true; Composite.remove(engine!.world, b); b.el.remove(); return false; });
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      off.push(() => mo.disconnect());
    })();

    (() => {
      const stage = $('#d3 .stage'), cv = $<HTMLCanvasElement>('#d3 canvas'), ctx2 = cv.getContext('2d')!, btn = $('#d3 .rs');
      const img = new Image(); img.src = halftone;
      let W = 0, H = 0, dpr = 1, dots: number[] = [], raf = 0, auto = !fine, tm = 0, color = false, prepT = 0;
      const step = fine ? 9 : 12, lens = { x: -999, y: -999, r: fine ? 110 : 80 };
      const offc = document.createElement('canvas'), octx = offc.getContext('2d', { willReadFrequently: true })!;
      const fit = (): [number, number, number, number] => { const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s; return [(W - w) / 2, (H - h) / 2, w, h]; };
      type Pal = { paper: string; ink: string; orange: string; lime: string; night: boolean };
      let pal: Pal | null = null;
      const palette = (): Pal => ({ paper: themeToken('paper'), ink: themeToken('ink'), orange: themeToken('orange'), lime: themeToken('lime'), night: currentTheme() === 'dark' });
      const draw = () => {
        raf = 0; if (!W) return;
        const p = pal || (pal = palette());
        ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2.fillStyle = p.paper; ctx2.fillRect(0, 0, W, H);
        ctx2.fillStyle = color ? p.orange : p.ink;
        ctx2.beginPath();
        for (let i = 0; i < dots.length; i += 3) { const r = (p.night ? dots[i + 2] : 1 - dots[i + 2]) * step * 0.62; if (r < 0.4) continue; ctx2.moveTo(dots[i] + r, dots[i + 1]); ctx2.arc(dots[i], dots[i + 1], r, 0, Math.PI * 2); }
        ctx2.fill();
        if (lens.x > -500) {
          ctx2.save(); ctx2.beginPath(); ctx2.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2); ctx2.clip();
          const z = 1.35; ctx2.translate(lens.x, lens.y); ctx2.scale(z, z); ctx2.translate(-lens.x, -lens.y);
          ctx2.drawImage(offc, 0, 0, W, H); ctx2.restore();
          ctx2.lineWidth = 3; ctx2.strokeStyle = p.ink; ctx2.beginPath(); ctx2.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2); ctx2.stroke();
          ctx2.strokeStyle = p.lime; ctx2.lineWidth = 2; ctx2.beginPath(); ctx2.arc(lens.x, lens.y, lens.r + 4, 0, Math.PI * 2); ctx2.stroke();
        }
      };
      const prep = () => {
        if (!img.complete || !img.naturalWidth) return;
        dpr = Math.min(devicePixelRatio || 1, 2); W = stage.clientWidth; H = stage.clientHeight;
        cv.width = W * dpr; cv.height = H * dpr; offc.width = W; offc.height = H;
        octx.drawImage(img, ...fit());
        let data: Uint8ClampedArray | null; try { data = octx.getImageData(0, 0, W, H).data; } catch { data = null; }
        dots = [];
        for (let y = step / 2; y < H; y += step) for (let x = step / 2 + ((y / step) % 2 ? step / 2 : 0); x < W; x += step) {
          let l = 0.5; if (data) { const i = (Math.floor(y) * W + Math.floor(x)) * 4; l = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255; }
          dots.push(x, y, l);
        }
        draw();
      };
      const req = () => { if (!raf) raf = requestAnimationFrame(draw); };
      off.push(onThemeChange(() => { pal = null; req(); }));
      img.onload = prep; if (img.complete) prep();
      off.push(() => { img.onload = null; cancelAnimationFrame(raf); clearTimeout(prepT); });
      on(window, 'resize', () => { clearTimeout(prepT); prepT = window.setTimeout(prep, 150); });
      const ro = new ResizeObserver(() => { if (stage.clientWidth === W && stage.clientHeight === H) return; clearTimeout(prepT); prepT = window.setTimeout(prep, 120); });
      ro.observe(stage); off.push(() => ro.disconnect());
      on(stage, 'pointermove', (e: PointerEvent) => { const r = stage.getBoundingClientRect(); lens.x = e.clientX - r.left; lens.y = e.clientY - r.top; auto = false; req(); });
      on(stage, 'pointerleave', () => { if (fine) { lens.x = -999; req(); } });
      on(btn, 'click', () => { color = !color; btn.setAttribute('aria-pressed', String(color)); req(); });
      if (!fine && !reduce) tick(() => { if (!vis.d3 || !auto || !W) return; tm += 0.012; lens.x = W / 2 + Math.sin(tm * 1.3) * W * 0.32; lens.y = H / 2 + Math.sin(tm * 2.1) * H * 0.28; req(); });
    })();

    (() => {
      const grid = $('#fgrid'), btns = $$<HTMLButtonElement>('#d4 [data-sort]'), dense = $('#d4 [data-dense]');
      type T = HTMLElement;
      const order = flipOrder(locale);
      const tileOf = (el: T): FlipTile => ({ year: +el.dataset.year!, type: el.dataset.type!, name: el.dataset.name! });
      // the grid keeps the height of its loose layout: absolute tiles during a Flip and the dense mode never shrink the row (and demo 3 beside it)
      let holdT = 0;
      const hold = () => { const d = grid.classList.contains('dense'); grid.style.minHeight = ''; if (d) grid.classList.remove('dense'); const h = grid.offsetHeight; if (d) grid.classList.add('dense'); grid.style.minHeight = h + 'px'; };
      hold(); on(window, 'resize', () => { clearTimeout(holdT); holdT = window.setTimeout(hold, 150); });
      on(window, 'load', hold); void document.fonts?.ready.then(() => { if (grid.isConnected) hold(); });
      off.push(() => { clearTimeout(holdT); grid.style.minHeight = ''; });
      const run = (change: (tiles: T[]) => void) => {
        const tiles = [...grid.querySelectorAll<T>('.ft')];
        grid.style.minHeight = Math.max(parseFloat(grid.style.minHeight) || 0, grid.offsetHeight) + 'px';
        const state = Flip.getState(tiles);
        change(tiles);
        if (!reduce) ctx.add(() => Flip.from(state, { duration: 0.8, ease: 'zine', absolute: true, stagger: 0.025, spin: false, onEnter: els => G.from(els, { opacity: 0, scale: 0.6 }) }));
      };
      btns.forEach(b => on(b, 'click', () => {
        const k = b.dataset.sort!;
        if (k !== 'shuffle') btns.forEach(x => x.dataset.sort !== 'shuffle' && x.setAttribute('aria-pressed', String(x === b)));
        run(tiles => {
          const sorted = k === 'shuffle' ? tiles.map(v => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(v => v[1]) : tiles.slice().sort((a, b) => order[k as FlipSort](tileOf(a), tileOf(b)));
          sorted.forEach(el => grid.appendChild(el));
        });
      }));
      on(dense, 'click', () => { const isOn = !grid.classList.contains('dense'); dense.setAttribute('aria-pressed', String(isOn)); run(() => grid.classList.toggle('dense', isOn)); });
    })();

    (() => {
      const stage = $('#d5 .stage'), btn = $('#d5 .rs');
      const vf = () => { $('#mag').classList.add('vf'); near.disconnect(); };
      const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) vf(); }, { rootMargin: '100% 0px' });
      near.observe($('#d5'));
      let idle = 0;
      const later = () => { idle = 'requestIdleCallback' in window ? requestIdleCallback(vf, { timeout: 3000 }) : setTimeout(vf, 1500) as unknown as number; };
      if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
      off.push(() => {
        near.disconnect(); removeEventListener('load', later);
        if ('cancelIdleCallback' in window) cancelIdleCallback(idle); else clearTimeout(idle);
      });
      const ls = [...$('#mag').querySelectorAll<HTMLElement>('span')];
      const cur = ls.map(() => ({ w: 250, x: 0, y: 0 })), tgt = ls.map(() => ({ w: 250, x: 0, y: 0 }));
      if (!fine) $('#d5 .hint').style.display = 'none';
      if (reduce) { ls.forEach(s => { s.style.fontVariationSettings = '"wght" 700'; }); btn.hidden = true; return; }
      let mx = -1e4, my = -1e4, wave = !fine, wt = 0, centers: number[][] = [];
      const measure = () => { centers = ls.map(s => { const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
      on(stage, 'pointerenter', measure);
      on(stage, 'pointermove', (e: PointerEvent) => { mx = e.clientX; my = e.clientY; wave = false; if (!centers.length) measure(); });
      on(stage, 'pointerleave', () => { mx = my = -1e4; });
      on(window, 'scroll', () => { centers = []; }, { passive: true });
      on(btn, 'click', () => { wave = !wave; wt = 0; });
      tick(() => {
        if (!vis.d5) return;
        wt += 0.05;
        ls.forEach((s, i) => {
          const T = tgt[i];
          if (wave) { const k = 0.5 + 0.5 * Math.sin(wt - i * 0.6); T.w = 200 + 700 * k; T.x = 0; T.y = -k * 18; }
          else if (centers[i]) { const dx = mx - centers[i][0], dy = my - centers[i][1], d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - d / 320); T.w = 200 + 700 * k * k; T.x = dx / d * k * 22; T.y = dy / d * k * 22; }
          else { T.w = 250; T.x = 0; T.y = 0; }
          const C = cur[i]; C.w += (T.w - C.w) * 0.14; C.x += (T.x - C.x) * 0.14; C.y += (T.y - C.y) * 0.14;
          s.style.fontVariationSettings = `"wght" ${C.w.toFixed(0)}`; s.style.transform = `translate(${C.x.toFixed(1)}px,${C.y.toFixed(1)}px)`;
        });
      });
    })();

    (() => {
      const lfs = $$('#mini .lf'), no = $('#pgno');
      if (reduce) return;
      // like the book of works on the home page: the card holds still on screen while the scroll turns its pages.
      // Demos 6 and 7 share a row on two columns: the row is pinned, so the neighbour never stretches over the pin distance
      const turn = (pinEl: HTMLElement) => () => {
        const tl = G.timeline({ scrollTrigger: { trigger: pinEl, start: () => (pinEl.offsetHeight > innerHeight ? 'top top' : 'center center'), end: () => '+=' + Math.round(innerHeight * LAB_PAGE_TURN_PIN), pin: true, scrub: 0.6, invalidateOnRefresh: true, onUpdate: s => { no.textContent = Math.min(4, 1 + Math.floor(s.progress * 3.999)) + '/4'; } } });
        lfs.forEach((lf, i) => tl.to(lf, { rotationY: -180, duration: 1, ease: 'power1.inOut' }, i).set(lf, { zIndex: 20 + i }, i + 0.5));
      };
      const mm = G.matchMedia(root);
      mm.add('(min-width: 901px)', turn($('#d67')));
      mm.add('(max-width: 900px)', turn($('#d6')));
      off.push(() => mm.revert());
    })();

    (() => {
      const box = $('#d7'), cv = $<HTMLCanvasElement>('#d7 canvas');
      const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false });
      if (!gl) { box.classList.add('nogl'); $('#d7 .hint').textContent = texts.d7nogl; return; }
      // free the GPU context once the canvas has really left the page (browsers cap live WebGL contexts).
      // A StrictMode remount keeps the same canvas in the DOM, so the context must stay alive then.
      const lose = gl.getExtension('WEBGL_lose_context');
      off.push(() => { setTimeout(() => { if (!cv.isConnected) lose?.loseContext(); }, 0); });
      initGL(gl);
    })();
    function initGL(gl: WebGLRenderingContext) {
      const box = $('#d7'), stage = $('#d7 .stage'), cv = $<HTMLCanvasElement>('#d7 canvas'), btn = $('#d7 .rs'), fb = $<HTMLImageElement>('#d7 .fallback');
      const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
      const fs = `precision mediump float;varying vec2 v;uniform sampler2D tex;uniform float t;uniform vec2 m;uniform float s;uniform vec2 res;uniform vec2 img;
        void main(){
          vec2 uv=v; uv.y=1.-uv.y;
          float ra=res.x/res.y, ia=img.x/img.y; vec2 sc=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.); uv=(uv-.5)*sc+.5;
          vec2 q=v; q.y=1.-q.y;
          float w=sin(q.y*14.+t*1.4)*.006+sin(q.x*9.-t*1.1)*.005;
          vec2 d=q-m; d.x*=ra; float r=length(d);
          float rip=sin(r*55.-t*7.)*.018*exp(-r*7.)*s;
          vec2 o=vec2(w)+normalize(d+1e-5)*rip;
          float sh=.004+s*.01;
          float cr=texture2D(tex,uv+o+vec2(sh,0.)).r, cg=texture2D(tex,uv+o).g, cb=texture2D(tex,uv+o-vec2(sh,0.)).b;
          gl_FragColor=vec4(cr,cg,cb,1.);
        }`;
      const sh = (type: number, src: string) => { const o = gl.createShader(type)!; gl.shaderSource(o, src); gl.compileShader(o); return o; };
      const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { box.classList.add('nogl'); return; }
      gl.useProgram(pr);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const U = (n: string) => gl.getUniformLocation(pr, n), uT = U('t'), uM = U('m'), uS = U('s'), uR = U('res'), uI = U('img');
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      let pi = Math.max(0, pics.indexOf(startPic)), iw = 16, ih = 10, ready = false, alive = true, raf = 0;
      let mx = 0.5, my = 0.5, sp = 0, lx = 0, ly = 0, tt = 0, W = 0, H = 0;
      const frame = () => { if (!ready) return; gl.uniform1f(uT, tt); gl.uniform2f(uM, mx, my); gl.uniform1f(uS, sp); gl.uniform2f(uR, W, H); gl.uniform2f(uI, iw, ih); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const load = () => {
        const im = new Image();
        im.onload = () => {
          if (!alive) return;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); iw = im.width; ih = im.height; ready = true; fb.src = im.src; frame(); } catch { box.classList.add('nogl'); }
        };
        im.src = pics[pi];
      };
      load();
      const size = () => { const q = fine ? Math.min(devicePixelRatio || 1, 1.5) : 1; W = stage.clientWidth; H = stage.clientHeight; cv.width = W * q; cv.height = H * q; gl.viewport(0, 0, cv.width, cv.height); };
      size(); on(window, 'resize', size);
      on(stage, 'pointermove', (e: PointerEvent) => { const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; sp = Math.min(1, sp + Math.hypot(x - lx, y - ly) * 6); lx = x; ly = y; mx = x; my = y; });
      on(btn, 'click', () => { pi = (pi + 1) % pics.length; load(); });
      const loop = () => { if (vis.d7) { tt += reduce ? 0 : 0.016; if (!fine && !reduce) { mx = 0.5 + Math.sin(tt * 0.7) * 0.3; my = 0.5 + Math.cos(tt * 0.5) * 0.25; sp = 0.5; } sp *= 0.965; frame(); } raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      off.push(() => { alive = false; cancelAnimationFrame(raf); });
    }

    if (!reduce) ctx.add(() => $$('.demo').forEach((d, i) => G.from(d, { y: 80, rotation: G.utils.random(-4, 4), opacity: d.getBoundingClientRect().top < innerHeight ? 1 : 0 , duration: 0.9, ease: 'back.out(1.3)', delay: (i % 2) * 0.08, scrollTrigger: { trigger: d, start: 'top 92%', once: true } })));

    return () => { off.forEach(f => f()); ctx.revert(); };
    };
    let undo: (() => void) | undefined;
    const offReveal = onPressReveal(() => { undo = start(); });
    return () => { offReveal(); undo?.(); };
    // the page remounts on locale change; props are static per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

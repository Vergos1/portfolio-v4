'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { playViewerFilm } from '@/lib';
import { FILM_SEEK_STEP } from '@/constants';
import type { CaseFilmTexts, Film } from '@/types';

const ICON = {
  play: 'M5 3l12 7-12 7z',
  pause: 'M4 3h4v14H4zM12 3h4v14h-4z',
  replay: 'M10 2V0L5.5 3.5 10 7V4.5A5.5 5.5 0 1 1 4.5 10H2a8 8 0 1 0 8-8z',
  full: 'M2 2h6v2.5H4.5V8H2zM12 2h6v6h-2.5V4.5H12zM2 12h2.5v3.5H8V18H2zM15.5 12H18v6h-6v-2.5h3.5z',
  sound: 'M2 7h4l5-4v14l-5-4H2zM13.5 6.5a5 5 0 0 1 0 7l-1.4-1.4a3 3 0 0 0 0-4.2zM15.6 4.4a8 8 0 0 1 0 11.2l-1.4-1.4a6 6 0 0 0 0-8.4z',
  muted: 'M2 7h4l5-4v14l-5-4H2zM13 7.4L14.4 6l2 2 2-2 1.4 1.4-2 2 2 2-1.4 1.4-2-2-2 2L13 11.4l2-2z',
} as const;
const Icon = ({ k }: { k: keyof typeof ICON }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={ICON[k]} /></svg>;
const clock = (s: number) => { const n = Math.max(0, Math.floor(s || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

type Props = { film: Film; poster: string; ratio: number; label: string; t: CaseFilmTexts };

export function CaseFilmPlayer({ film, poster, ratio, label, t }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [st, setSt] = useState({ c: 0, d: 0, paused: false, ended: false });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const sync = () => setSt({ c: v.currentTime || 0, d: Number.isFinite(v.duration) ? v.duration : 0, paused: v.paused, ended: v.ended });
    const waiting = () => setLoading(true), ready = () => setLoading(false);
    // a source that fails (the event does not bubble, so it is caught on the way down): once nothing is left to try,
    let timer = 0;
    const error = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE || (v.error && !v.querySelector('source[type="video/webm"]'))) setFailed(true);
      });
    };
    const evs = ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata', 'ended', 'seeked'] as const;
    evs.forEach(e => v.addEventListener(e, sync));
    v.addEventListener('waiting', waiting);
    v.addEventListener('playing', ready);
    v.addEventListener('canplay', ready);
    v.addEventListener('error', error, true);
    const stop = playViewerFilm(v);
    return () => {
      evs.forEach(e => v.removeEventListener(e, sync));
      v.removeEventListener('waiting', waiting);
      v.removeEventListener('playing', ready);
      v.removeEventListener('canplay', ready);
      v.removeEventListener('error', error, true);
      clearTimeout(timer);
      stop();
    };
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.ended || v.paused) {
      if (v.ended) v.currentTime = 0;
      v.play().catch(() => { });
    } else v.pause();
  };
  const jump = (sec: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, sec), v.duration || 0);
    setSt(s => ({ ...s, c: v.currentTime }));
  };
  const goFull = () => {
    const box = wrap.current, v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (box?.requestFullscreen) box.requestFullscreen().catch(() => {});
    else v?.webkitEnterFullscreen?.(); // iOS: only the video itself goes full screen
  };

  const k = st.ended ? 'replay' : st.paused ? 'play' : 'pause';
  const name = { replay: t.replay, play: t.play, pause: t.pause }[k];
  const at = t.at.replace('{a}', clock(st.c)).replace('{b}', clock(st.d));
  return (
    <div className="vw-film" ref={wrap} onKeyDown={e => { if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); toggle(); } }}>
      <div className="vw-media" style={{ '--ar': ratio } as CSSProperties}>
        <video ref={video} playsInline preload="none" poster={poster} aria-label={label} onClick={toggle}
          data-webm={film.webm} data-mp4={film.mp4} data-webm-sm={film.small?.webm} data-mp4-sm={film.small?.mp4} />
        <span className="vw-state" hidden={!failed && !loading}>{failed ? t.error : t.loading}</span>
      </div>
      <div className="vw-strip">
        <button type="button" className="btn vw-play" aria-label={name} onClick={toggle}><Icon k={k} /></button>
        <input type="range" className="vw-seek" min={0} max={st.d} step={0.1} value={st.c} aria-label={t.seek} aria-valuetext={at}
          style={{ '--p': st.d ? `${(st.c / st.d) * 100}%` : '0%' } as CSSProperties}
          onChange={e => jump(Number(e.currentTarget.value))}
          onKeyDown={e => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault(); e.stopPropagation(); // the seek bar takes its arrows; the viewer does not turn the picture
            jump((video.current?.currentTime ?? 0) + (e.key === 'ArrowRight' ? FILM_SEEK_STEP : -FILM_SEEK_STEP));
          }} />
        <span className="vw-time">{clock(st.c)} / {clock(st.d)}</span>
        {film.audio && (
          <button type="button" className="btn p vw-mute" aria-label={muted ? t.unmute : t.mute}
            onClick={() => { const v = video.current; if (v) { v.muted = !v.muted; setMuted(v.muted); } }}><Icon k={muted ? 'muted' : 'sound'} /></button>
        )}
        <button type="button" className="btn p vw-full" aria-label={t.full} onClick={goFull}><Icon k="full" /></button>
      </div>
    </div>
  );
}

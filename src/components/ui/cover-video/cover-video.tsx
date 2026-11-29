'use client';
import { useRef } from 'react';
import { useCoverVideo } from '@/hooks';
import type { ProjectVideo } from '@/types';

export function CoverVideo({ video, host }: { video: ProjectVideo; host: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useCoverVideo(ref, host);
  return (
    <video ref={ref} className="pv" muted playsInline loop preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture
      data-webm={video.webm} data-mp4={video.mp4} />
  );
}

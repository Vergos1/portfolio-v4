'use client';
import { useEffect, useState } from 'react';

const ANNOUNCE_AFTER_MS = 800;

export function BriefCount({ left, show, label }: { left: number; show: boolean; label: (left: number) => string }) {
  const text = show ? label(left) : '';
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(text), ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <>
      {show && <span className={`count${left === 0 ? ' end' : ''}`} aria-hidden="true">{text}</span>}
      <span className="sr" aria-live="polite">{spoken}</span>
    </>
  );
}

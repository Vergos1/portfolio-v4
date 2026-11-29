'use client';
const claimed = new Set<string>();
export const oncePerDocument = (key: string): boolean => (claimed.has(key) ? false : (claimed.add(key), true));

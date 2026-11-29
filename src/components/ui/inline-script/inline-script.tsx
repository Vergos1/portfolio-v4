'use client';
/* Inline <script> that runs before hydration without React's dev warning
   (pattern from the Next.js docs "preventing flash before hydration"):
   executable on the server render, inert text on the client, mismatch suppressed. */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}


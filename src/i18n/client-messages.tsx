import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

type Messages = Awaited<ReturnType<typeof getMessages>>;
type Namespace = keyof Messages & string;

/**
 * NextIntlClientProvider with only the namespaces its client components read. A provider without `messages` hands every
 * namespace of the locale to the browser on every page (all of it serialised into the RSC payload); this one passes
 * `namespaces` and nothing else. Nested providers do not merge: wrap only client components that need no other namespace.
 */
export async function ClientMessages({ namespaces, children }: { namespaces: readonly Namespace[]; children: ReactNode }) {
  const all = await getMessages();
  const messages = Object.fromEntries(namespaces.filter(ns => ns in all).map(ns => [ns, all[ns]]));
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}

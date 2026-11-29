import type { MetadataRoute } from 'next';
import { SITE_NAME } from '@/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME.uk, short_name: SITE_NAME.uk, lang: 'uk', start_url: '/', display: 'browser',
    background_color: '#EEEAE1', theme_color: '#EEEAE1',
    icons: [{ src: '/icon.png', sizes: '192x192', type: 'image/png' }, { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  };
}

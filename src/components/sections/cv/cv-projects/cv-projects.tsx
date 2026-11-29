import Image from 'next/image';
import type { Locale } from '@/i18n/routing';
import { getTranslations } from 'next-intl/server';
import { IMG_W, IMG_H } from '@/constants';
import { Link } from '@/i18n/navigation';
import { projectFor } from '@/content/projects';

export async function CvProjects({ locale }: { locale: Locale }) {
  const t = await getTranslations('cv');
  const picks = ['orthogon', 'polaris', 'tesma', 'bot'].map(s => projectFor(locale, s)).filter(p => !!p);
  return (
    <section className="cvrow" aria-labelledby="h-pr"><h2 id="h-pr"><span>{t('sPr')}</span>{' '}<small>{t('sPrS')}</small></h2><div className="body">
        <div className="picks" id="picks">
          {picks.map(p => (
            <Link className="pick" key={p.slug} href={`/works/${p.slug}`} data-print={`${p.title}, ${p.year}`}>
              {/* sized by .pick img (16/10) exactly like the prototype: a 120 px column (90 px on phones); hidden in print */}
              <Image src={p.cover} width={IMG_W} height={IMG_H} alt="" sizes="(max-width: 480px) 90px, 120px" />
              <div><b>{p.title}</b><span>{p.role}. <strong>{p.result.big}</strong> {p.result.label}</span><em>{p.stack}</em></div>
            </Link>
          ))}
        </div>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}

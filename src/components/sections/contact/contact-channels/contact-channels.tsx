import type { Locale } from '@/i18n/routing';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ClientMessages } from '@/i18n/client-messages';
import { CONTACTS } from '@/config';
import { BriefForm } from '@/components/forms';

export async function ContactChannels({ locale }: { locale: Locale }) {
  const t = await getTranslations('contact');
  const tc = await getTranslations('common');
  return (
    <section className="ct" aria-label={locale === 'en' ? 'Contacts and brief' : 'Контакти й анкета'}>
        <div className="side">
          <h2>{t('sideH')}</h2>
          <p>{t('sideP')}</p>
          <div className="chan">
            {CONTACTS.map(({ id, value: v }) => (
              <div key={id}><b id={id}>{v}</b><button type="button" data-copy={id}>{tc('copy')}</button></div>
            ))}
          </div>
          <div className="ringrow">
            {/* the name repeats what the link shows, centre word first, then the rotating ring (WCAG 2.5.3);
                the space keeps the two apart in the link's text, as the line break does in the prototype */}
            <a className="ringbtn" href="#form" aria-label={t('ringLabel')}>
              <b>{t('ringB')}</b>{' '}
              <svg viewBox="0 0 170 170" aria-hidden="true" className="ring"><defs><path id="rp-ct" d="M85,85 m-70,0 a70,70 0 1,1 140,0 a70,70 0 1,1 -140,0" /></defs><text><textPath href="#rp-ct" textLength="428" lengthAdjust="spacing">{t('ring')}</textPath></text></svg>
            </a>
            <p>{t('ringNote')}</p>
          </div>
          <Link className="lnk" href="/cv">{t('cvLink')}</Link>
        </div>

        <ClientMessages namespaces={['form', 'formFull']}><BriefForm full id="form" /></ClientMessages>
      </section>
  );
}

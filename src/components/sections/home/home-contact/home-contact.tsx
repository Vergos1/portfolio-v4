import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ClientMessages } from '@/i18n/client-messages';
import { contact } from '@/config';
import { Cut } from '@/components/ui';
import { BriefForm } from '@/components/forms';

export async function HomeContact() {
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  return (
    <section className="contact" id="contact" aria-labelledby="ct-h">
        <div className="grid">
          <div className="left">
            <h2 id="ct-h"><Cut text={t('ctB')} seed={81} /></h2>
            <p>{t('ctP')}</p>
            <div className="chan">
              <div><b id="c-mail">{contact('c-mail').value.split('@')[0]}@<wbr />{contact('c-mail').value.split('@')[1]}</b><button type="button" data-copy="c-mail">{tc('copy')}</button></div>
              <div><b id="c-tg">{contact('c-tg').value}</b><button type="button" data-copy="c-tg">{tc('copy')}</button></div>
              <div><b>{contact('c-dj').value}</b><span className="mono" style={{ fontSize: 11 }}>{tc('profile')}</span></div>
            </div>
            <Link className="lnk" href="/contact">{t('fullForm')}</Link>
          </div>
          <ClientMessages namespaces={['form', 'formFull']}><BriefForm /></ClientMessages>
        </div>
      </section>
  );
}

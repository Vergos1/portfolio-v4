import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

export async function LabNerd() {
  const t = await getTranslations('lab');
  return (
    <aside className="nerd" aria-labelledby="nerd-t">
        <div className="nerd-slot">
          <figure className="meme"><span className="tape" aria-hidden="true" /><Image src="/memes/m47.jpg" width={640} height={640} sizes="210px" alt={t('nerdAlt')} /><figcaption>{t('nerdCap')}</figcaption></figure>
          <div className="memeph" aria-hidden="true"><span>{t('nerdPhTop')}</span><b>{t('nerdPhBig')}</b><span>{t('nerdPhBot')}</span></div>
        </div>
        <div className="nerd-txt">
          <h2 id="nerd-t">{t('nerdT')}</h2>
          <p>{t('nerdP')}</p>
          <p className="egg mono">{t('egg')}</p>
        </div>
      </aside>
  );
}

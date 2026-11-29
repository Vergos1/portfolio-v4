'use client';
/* «Котики: увімк/вимк». Stored per viewer in localStorage `memes`; html.memes-off hides every .meme.
   An inline script in the layout sets the class before paint, so there is no flash of cats; the one right after the
   switch gives it the stored state (label and aria-pressed) from the first paint too. suppressHydrationWarning lets
   React keep that DOM until useCats() reads the stored choice right after hydration.
   One steady name («Котики»: the start of what it shows, read from the text, so the name is what is seen), the state
   only in aria-pressed (the «: увімк / вимк» after it is aria-hidden: a name that changes with the state would say it
   twice), the longer explanation its description. */
import { useEffect, useLayoutEffect } from 'react';
import { useTranslations } from 'next-intl';
import { refreshMotion, toast } from '@/lib';
import { readCats, useCats, writeCats } from '@/hooks';
import { CATS_NOTE_ID, CATS_SWITCH_ID, MEME, catsSwitchScript } from '@/constants';
import { InlineScript } from '@/components/ui';

export function CatsToggle() {
  const t = useTranslations('common');
  const on = useCats();
  // the УКР/ENG switch remounts the layout and React re-takes <html> without the boot script's class: back before paint
  useLayoutEffect(() => { if (!readCats()) document.documentElement.classList.add('memes-off'); }, []);
  const name = t('memesName');
  const stateOf = (v: boolean) => { const label = v ? t('memesOn') : t('memesOff'); return label.startsWith(name) ? label.slice(name.length) : ` ${label}`; };
  useEffect(() => { document.documentElement.classList.toggle('memes-off', !on); }, [on]);
  const flip = () => {
    const v = !on;
    writeCats(v);
    document.documentElement.classList.toggle('memes-off', !v);
    refreshMotion();
    toast(v ? { img: MEME.catsBack, text: t('catsBack') } : { text: t('catsSerious') });
  };
  return (
    <>
      <button type="button" className="cats" id={CATS_SWITCH_ID} aria-pressed={on} aria-describedby={CATS_NOTE_ID} onClick={flip} suppressHydrationWarning>
        <i aria-hidden="true" />
        <span><span>{name}</span><span aria-hidden="true" data-cats-state="" suppressHydrationWarning>{stateOf(on)}</span></span>
      </button>
      <span id={CATS_NOTE_ID} hidden>{t('memesLabel')}</span>
      <InlineScript html={catsSwitchScript(stateOf(false))} />
    </>
  );
}

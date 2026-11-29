export const STORAGE_KEYS = { memes: 'memes', theme: 'theme' } as const;
export const RETIRED_STORAGE_KEYS = ['caseWipe'] as const;
export const PRESS_KEYS = { seen: 'pressSeen', at: 'pressAt', arrive: 'pressArrive', off: 'pressOff' } as const;
export const MEMES_CHANGE_EVENT = 'memes-change';
export const CATS_BOOT_SCRIPT = `try{if(localStorage.getItem('${STORAGE_KEYS.memes}')==='off')document.documentElement.classList.add('memes-off')}catch(e){}`;

export const CATS_SWITCH_ID = 'cats';
export const CATS_NOTE_ID = 'cats-note';
export const catsSwitchScript = (offState: string) =>
  `try{const b=document.getElementById('${CATS_SWITCH_ID}');if(b&&document.documentElement.classList.contains('memes-off')){` +
  `b.setAttribute('aria-pressed','false');b.querySelector('[data-cats-state]').textContent=${JSON.stringify(offState).replace(/</g, '\\u003c')}}}catch(e){}`;

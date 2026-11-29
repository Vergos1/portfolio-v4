import type { Theme } from '@/types';
import { STORAGE_KEYS } from './storage';

export const THEME_COLOR: Readonly<Record<Theme, string>> = { light: '#EEEAE1', dark: '#13120F' };
export const THEME_DARK_QUERY = '(prefers-color-scheme: dark)';
export const THEME_CHANGE_EVENT = 'themechange';
export const THEME_SWITCH_ID = 'theme-switch';

export const THEME_BOOT_SCRIPT =
  `(function(){var d=document.documentElement,t;try{t=localStorage.getItem('${STORAGE_KEYS.theme}')}catch(e){}` +
  `if(t!=='dark'&&t!=='light')t=matchMedia('${THEME_DARK_QUERY}').matches?'dark':'light';d.setAttribute('data-theme',t);` +
  `var m=document.createElement('meta');m.name='theme-color';m.content=t==='dark'?'${THEME_COLOR.dark}':'${THEME_COLOR.light}';` +
  `document.head.appendChild(m)})()`;

export const THEME_SWITCH_SCRIPT =
  `try{var g=document.getElementById('${THEME_SWITCH_ID}'),t=document.documentElement.getAttribute('data-theme');` +
  `if(g)g.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.value===t))})}catch(e){}`;

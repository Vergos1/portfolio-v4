/* The contact rules of the brief, checked as pure functions (the browser and the server share them). */
import { test, expect } from '@playwright/test';
import { contactOk, emailOk, parseTelegram } from '@/constants';
import { phoneOf } from '@/constants/brief.phone';

test.beforeEach(({ isMobile }) => { test.skip(isMobile, 'pure functions: one run is enough'); });

test('email: real addresses pass, anything that could add a recipient or markup does not', () => {
  for (const ok of ['olena@company.ua', 'o.koval+brief@sub.example.com.ua', 'олена@приклад.укр']) expect(emailOk(ok), ok).toBe(true);
  for (const bad of ['victim,attacker@evil.com', 'a@b.com,evil.com', 'a;b@c.com', '<script>@x.com', '"a"@b.com', 'a@b.com?bcc=x', 'a@-b.com', 'a@b..com', 'a@b', 'a b@c.com', `${'o'.repeat(65)}@example.com`]) expect(emailOk(bad), bad).toBe(false);
});

test('telegram: a username or a phone number', () => {
  for (const raw of ['olena_k', '@olena_k', 't.me/olena_k', 'https://t.me/olena_k']) expect(parseTelegram(raw), raw).toEqual({ username: 'olena_k' });
  expect(parseTelegram('+380 67 123-45-67')).toEqual({ phone: '+380 67 123-45-67' });
  for (const bad of ['abcd', 'a'.repeat(33), 'olena k', 'олена', 't.me/olena_k/extra', 'https://evil.com/x']) expect(parseTelegram(bad), bad).toBeNull();
});

test('phone: any country, Ukrainian when written without +, the whole string must be the number', () => {
  expect(phoneOf('067 123-45-67')).toBe('+380671234567');
  expect(phoneOf('+1 (213) 373-4253')).toBe('+12133734253');
  expect(phoneOf('+44 20 7946 0958')).toBe('+442079460958');
  for (const bad of ['12345', '+999 123 456 789', 'call me 067 123 45 67', '067123456789012345']) expect(phoneOf(bad), bad).toBeNull();
});

test('each way of replying has its own rule', () => {
  expect(contactOk('email', 'olena@company.ua')).toBe(true);
  expect(contactOk('telegram', '@olena_k')).toBe(true);
  expect(contactOk('whatsapp', '067 123 45 67')).toBe(true);
  expect(contactOk('whatsapp', '@olena_k')).toBe(false);
  expect(contactOk('other', 'Viber +380671234567')).toBe(true);
  expect(contactOk('other', 'ok')).toBe(false);
});

'use client';
import { useId, useMemo, useRef, useState, useEffect } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { prefersReduced, postBrief, wait, loadGsap, loadDrawSVG, track } from '@/lib';
import { BRIEF_LIMITS, BRIEF_MIN_FILL_MS, BRIEF_NEEDS_FULL, BRIEF_NEEDS_HOME, BRIEF_VIAS, ERROR_CAT_STAGES } from '@/constants';
import type { BriefField, BriefVia } from '@/types';
import { BriefCaptcha, type BriefCaptchaHandle } from '../brief-captcha';
import { BriefCount } from '../brief-count';
import { BriefThanks, type BriefThanksHandle } from '../brief-thanks';
import { CONTACT_ERROR_KEY, CONTACT_INPUT, ERROR_KEY, FIELDS, fieldOf, fieldOk, inputOf, loadPhoneRules, readBrief, viaOf } from './brief-form.fields';

const catFor = (fails: number) => [...ERROR_CAT_STAGES].reverse().find(s => fails >= s.from) ?? ERROR_CAT_STAGES[0];
const TICKS = ['M7 20 L15 29 L33 4', 'M6 21 L14 30 L34 3', 'M7 19 L16 29 L32 5', 'M6 20 L15 30 L33 4'];
const NO_ERRORS: Record<BriefField, string> = { name: '', contact: '', msg: '' };
const VIA_KEY: Record<BriefVia, string> = { email: 'vEmail', telegram: 'vTelegram', whatsapp: 'vWhatsapp', other: 'vOther' };
/** Margin on top of the minimum fill time: the server's clock starts a moment before the challenge reaches us. */
const FILL_MARGIN_MS = 250;

export function BriefForm({ onResult, full = false, id: formId }: { onResult?: (r: 'ok' | 'error') => void; full?: boolean; id?: string }) {
  const tf = useTranslations('form');
  const tx = useTranslations('formFull');
  const t = (k: string, v?: Record<string, string | number>) => (full && tx.has(k) ? tx(k, v) : tf(k, v));
  const locale = useLocale() === 'en' ? 'en' : 'uk';
  const uid = useId().replace(/:/g, '');
  const formRef = useRef<HTMLFormElement>(null);
  const errRef = useRef<HTMLElement>(null);
  const captcha = useRef<BriefCaptchaHandle>(null);
  const thanks = useRef<BriefThanksHandle>(null);
  /** Set synchronously on submit: a double click never sends twice, whatever React has rendered by then. */
  const busy = useRef(false);
  const started = useRef(false);
  const place = full ? 'contact' : 'home';
  const [errors, setErrors] = useState(NO_ERRORS);
  const [fails, setFails] = useState(0);
  const [failKind, setFailKind] = useState<'fields' | 'send'>('fields');
  const [errOn, setErrOn] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [sendErr, setSendErr] = useState('');
  const [summary, setSummary] = useState('');
  const [msgLen, setMsgLen] = useState(0);
  const [via, setVia] = useState<BriefVia>('email');

  const powStrings = useMemo(() => ({
    label: tf('powLabel'), verifying: tf('powVerifying'), verified: tf('powVerified'), error: tf('powError'),
    expired: tf('powExpired'), verificationRequired: tf('powRequired'), waitAlert: tf('powWait'),
  }), [tf]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    let live = true, undo: (() => void) | undefined;
    void Promise.all([loadGsap(), loadDrawSVG()]).then(([{ gsap }]) => {
      if (!live) return;
      const ctx = gsap.context(() => {
        gsap.utils.toArray<SVGPathElement>('.ck path', form).forEach(p => {
          const box = p.closest('.ck')?.querySelector('input');
          gsap.set(p, { drawSVG: box?.checked ? '100%' : '0%' });
        });
        if (prefersReduced()) return;
        gsap.from(form, { y: 80, opacity: 0, duration: 1, ease: 'back.out(1.2)', scrollTrigger: { trigger: form, start: 'top 85%' } });
      }, form);
      undo = () => ctx.revert();
    }, () => {});
    return () => { live = false; undo?.(); };
  }, []);

  const tick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const p = e.currentTarget.parentElement?.querySelector('path');
    const on = e.currentTarget.checked;
    if (p) void Promise.all([loadGsap(), loadDrawSVG()]).then(([{ gsap }]) => { gsap.to(p, { drawSVG: on ? '100%' : '0%', duration: on ? 0.45 : 0.25 }); }, () => {});
  };

  const mark = (form: HTMLFormElement, k: BriefField) => {
    const message = fieldOk(form, k) ? '' : t(k === 'contact' ? CONTACT_ERROR_KEY[viaOf(form)] : ERROR_KEY[k]);
    inputOf(form, k)?.setCustomValidity(message);
    setErrors(e => (e[k] === message ? e : { ...e, [k]: message }));
    return message;
  };

  const fail = (form: HTMLFormElement, kind: 'fields' | 'send') => {
    const reduce = prefersReduced();
    setFails(f => f + 1); setFailKind(kind); setErrOn(true);
    track('form_error', { form_place: place, reason: kind });
    onResult?.('error');
    if (reduce) return;
    void loadGsap().then(({ gsap }) => {
      requestAnimationFrame(() => {
        if (errRef.current) gsap.fromTo(errRef.current, { scale: 2.2, rotation: -30, opacity: 0 }, { scale: 1, rotation: 8, opacity: 1, duration: 0.35, ease: 'power4.in' });
      });
      gsap.fromTo(form, { x: 0 }, { keyframes: { x: [-10, 9, -7, 5, -2, 0] }, duration: 0.45, ease: 'none' });
    }, () => {});
  };

  const succeed = (form: HTMLFormElement) => {
    setFails(0); setErrOn(false); setPhase('sent');
    const sent = readBrief(form, place, locale);
    track('generate_lead', {
      lead_source: place, language: locale, reply_via: sent.via, task_type: sent.need.join(','),
      ...(sent.budget ? { budget: sent.budget } : {}), ...(sent.when ? { start_time: sent.when } : {}),
    });
    onResult?.('ok');
    const st = form.querySelector('.stampmark');
    if (prefersReduced()) { if (st) (st as HTMLElement).style.opacity = '1'; thanks.current?.open(); return; }
    void loadGsap().then(({ gsap }) => {
      gsap.timeline()
        .fromTo(st, { opacity: 0, scale: 2.6, rotation: -30 }, { opacity: 0.92, scale: 1, rotation: -12, duration: 0.32, ease: 'power4.in' })
        .to(form, { keyframes: { y: [0, 7, -3, 1, 0] }, duration: 0.38, ease: 'none' })
        .add(() => thanks.current?.open(), '+=.25');
    }, () => { if (st) (st as HTMLElement).style.opacity = '1'; thanks.current?.open(); });
  };

  const deliver = async (form: HTMLFormElement) => {
    const solved = await captcha.current?.solve();
    if (!solved) return false;
    await wait(solved.issuedAt + BRIEF_MIN_FILL_MS + FILL_MARGIN_MS - Date.now());
    return postBrief({ ...readBrief(form, place, locale), altcha: solved.payload });
  };

  /** The name of a field in the spoken summary and on the error cat. */
  const fieldName = (k: BriefField) => t(`errF_${k === 'contact' ? via : k}`);

  const pickVia = (next: BriefVia) => {
    setVia(next);
    setErrors(e => ({ ...e, contact: '' }));
    if (next === 'telegram' || next === 'whatsapp') void loadPhoneRules();
  };

  const onSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (busy.current) return;
    if ((form.elements.namedItem('company_site') as HTMLInputElement | null)?.value) return;
    const bad = FIELDS.filter(k => mark(form, k));
    if (bad.length) {
      fail(form, 'fields');
      inputOf(form, bad[0])?.focus();
      setSummary('');
      requestAnimationFrame(() => setSummary(t('errSummary', { n: bad.length, fields: bad.map(fieldName).join(', ') })));
      return;
    }
    busy.current = true;
    setSummary(''); setSendErr(''); setPhase('sending');
    const ok = await deliver(form);
    if (ok) { succeed(form); return; }
    busy.current = false;
    setPhase('idle');
    setSendErr(t('errSend'));
    fail(form, 'send');
    captcha.current?.rearm();
  };

  const onBlur = (e: React.FocusEvent<HTMLFormElement>) => {
    const k = fieldOf(e.target);
    if (k && ((e.target as EventTarget as HTMLInputElement).value.trim() || errors[k])) mark(e.currentTarget, k);
  };

  const onInput = (e: React.InputEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    captcha.current?.arm();
    const k = fieldOf(e.target);
    // a number is typed with digits and its punctuation; letters would only be refused later
    if (k === 'contact' && via === 'whatsapp') {
      const input = e.target as HTMLInputElement, digits = input.value.replace(/[^\d+()\s.-]/g, '');
      if (digits !== input.value) input.value = digits;
    }
    if (k && !started.current) { started.current = true; track('form_start', { form_place: place, language: locale }); }
    if (k === 'msg') setMsgLen((e.target as HTMLTextAreaElement).value.length);
    if (k && errors[k]) mark(form, k);
    if (errOn && FIELDS.every(f => fieldOk(form, f))) setErrOn(false);
  };

  const cat = catFor(fails);
  const id = (s: string) => `${s}-${uid}`;
  const badFields = FIELDS.filter(k => errors[k]).map(fieldName).join(', ');
  const caption = failKind === 'send' ? t('errNetCap') : cat.cap === 'errCap5' ? t('errCap5', { fields: badFields }) : t(cat.cap);
  const needs = full ? BRIEF_NEEDS_FULL : BRIEF_NEEDS_HOME;
  const { name: NAME, email: EMAIL, contact: CONTACT, message: MESSAGE } = BRIEF_LIMITS;
  const reply = CONTACT_INPUT[via];

  const nameField = (
    <>
      <div className="q">
        <label htmlFor={id('nm')}>{t('fName')}</label>
        <input type="text" id={id('nm')} name="name" autoComplete="name" required minLength={NAME.min} maxLength={NAME.max}
          aria-invalid={!!errors.name} aria-describedby={id('e-nm')} />
        <span className="err" id={id('e-nm')} aria-live="polite">{errors.name}</span>
      </div>
    </>
  );
  const contactFields = (
    <>
      <div className="q">
        <span className="lab" id={id('lb-via')}>{t('fVia')}</span>
        <div className="radios" role="radiogroup" aria-labelledby={id('lb-via')}>
          {BRIEF_VIAS.map(v => <label key={v}><input type="radio" name="via" value={v} checked={via === v} onChange={() => pickVia(v)} /><span>{t(VIA_KEY[v])}</span></label>)}
        </div>
      </div>
      <div className="q">
        <label htmlFor={id('em')}>{t(reply.label)}</label>
        {/* keyed: what was typed for one way of replying says nothing about another */}
        <input key={via} type={reply.type} id={id('em')} name="contact" autoComplete={reply.autoComplete} inputMode={reply.inputMode} spellCheck={false} autoCapitalize="off"
          required maxLength={via === 'email' ? EMAIL.max : CONTACT.max} placeholder={t(reply.placeholder)} aria-invalid={!!errors.contact} aria-describedby={id('e-em')} />
        <span className="err" id={id('e-em')} aria-live="polite">{errors.contact}</span>
      </div>
    </>
  );

  return (
    <form ref={formRef} id={formId} className="anketa" noValidate onSubmit={onSubmit} onInput={onInput} onBlur={onBlur}
      onFocus={() => captcha.current?.arm()}>
      <div className="hd"><h3>{t('fTitle')}</h3><span className="mono">{t('fNo')}</span></div>

      {full ? <div className="two">{nameField}</div> : nameField}
      {contactFields}
      <div className="q">
        <span className="lab" id={id('lb-need')}>{t('fNeed')}</span>
        <div className="checks" role="group" aria-labelledby={id('lb-need')}>
          {needs.map(([k, value], i) => (
            <label key={k} className="ck">
              <input type="checkbox" name="need" value={value} onChange={tick} />
              <span className="box"><svg viewBox="0 0 38 38" aria-hidden="true"><path d={TICKS[i % TICKS.length]} /></svg></span>
              <span>{t(k)}</span>
            </label>
          ))}
        </div>
      </div>
      {full && (
        <>
          <div className="q"><span className="lab" id={id('lb-bud')}>{t('fBud')}</span>
            <div className="radios" role="radiogroup" aria-labelledby={id('lb-bud')}>
              {['b0', 'b1', 'b2', 'b3'].map((k, i) => <label key={k}><input type="radio" name="budget" value={k} defaultChecked={i === 0} /><span>{t(k)}</span></label>)}
            </div></div>
          <div className="q"><span className="lab" id={id('lb-when')}>{t('fWhen')}</span>
            <div className="radios" role="radiogroup" aria-labelledby={id('lb-when')}>
              {['w0', 'w1', 'w2'].map((k, i) => <label key={k}><input type="radio" name="when" value={k} defaultChecked={i === 0} /><span>{t(k)}</span></label>)}
            </div></div>
        </>
      )}
      <div className="q">
        <label htmlFor={id('ms')}>{t('fMsg')}</label>
        <textarea id={id('ms')} name="message" placeholder={full ? t('fMsgPh') : undefined} required minLength={MESSAGE.min} maxLength={MESSAGE.max}
          aria-invalid={!!errors.msg} aria-describedby={id('e-ms')} />
        <span className="err" id={id('e-ms')} aria-live="polite">{errors.msg}</span>
        <BriefCount left={MESSAGE.max - msgLen} show={msgLen >= MESSAGE.countFrom} label={n => t('fLeft', { n })} />
      </div>
      <BriefCaptcha ref={captcha} language={locale} strings={powStrings} note={t('powNote')} />
      <input className="hp" type="text" name="company_site" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="send">
        <small>{t('fProto')}</small>
        <figure ref={errRef} className={`meme errmeme${errOn ? ' on' : ''}`} aria-hidden="true">
          <span className="tape" aria-hidden="true" />
          <Image src={cat.src} width={cat.w} height={cat.h} alt={t(cat.alt)} sizes="150px" />
          <figcaption>{caption}</figcaption>
        </figure>
        <button className="btn" type="submit" aria-disabled={phase !== 'idle' || undefined} aria-busy={phase === 'sending' || undefined}>
          {t(phase === 'sending' ? 'fSending' : 'fSend')}
        </button>
      </div>
      <span className="err send-err" aria-live="polite">{sendErr}</span>
      <p className="sr" role="status">{summary}</p>
      <div className="stampmark" aria-hidden="true"><span>{t('stamp')}</span><small>{t('stampS')}</small></div>

      <BriefThanks ref={thanks} id={id('thanks-t')} title={t('fDone')} close={t('close')} kittenAlt={t('okAlt')} kittenCap={t('okCap')} />
    </form>
  );
}

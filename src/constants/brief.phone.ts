/* Not in the @/constants barrel: the numbering plans are a library of their own. The server imports it directly, the
   form loads it only once a phone number is asked for. */
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';

/**
 * The number in E.164, or null. `extract: false`: the whole string is the number. «Possible» (a real country code and
 * a length its plan allows), not «valid»: strict ranges go stale and would turn away freshly issued numbers. A number
 * written without «+» is read as a Ukrainian one.
 */
export function phoneOf(raw: string): string | null {
  const parsed = parsePhoneNumberFromString(raw.trim(), { defaultCountry: 'UA', extract: false });
  return parsed?.isPossible() ? parsed.number : null;
}

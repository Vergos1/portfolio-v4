/* CSS hooks only a11y-motion-layout.spec.ts needs: decorations that have no role or accessible name to rely on.
   A markup refactor (new class names, data attributes) changes this file only; shared hooks (the rolling balls…)
   live in selectors.ts. */

/**
 * Elements that are invisible on purpose until a visitor does something, so a page that has just loaded shows them hidden:
 * - the brief form's «ПРИЙНЯТО» stamp: appears after the brief is sent; the spam check's tick and spinner (ALTCHA): drawn
 *   once the check runs or is done;
 * - the works wall's cursor label «Відкрити кейс»: follows the mouse over a card;
 * - the home book's page shadow: darkens a page while it turns;
 * - the about timeline's orange fill: grows while you scroll; with reduced motion it stays empty, as in the prototype;
 * - what stands in for a meme when the cats are switched off (the About card, the 404 cut-out): laid out in the meme's
 *   place all along, so the switch moves nothing, and shown only then;
 * - lab demos 8–10, laid out from the start so nothing on the page moves when they change:
 *   the second label of a two-label button («Відкрити ще раз», «Приймаємо…»), the receipt's totals under the empty
 *   receipt (shown with the first line), the meter's screen-rate line (shown once the first second is measured), the
 *   reduced-motion metronomes (shown with the first widget) and the road paint, wider than its lane and clipped by it.
 */
export const HIDDEN_UNTIL_USED = [
  // an unchecked option's tick (drawn when it is ticked)
  '.ck path',
  '.stampmark', '.altcha-checkbox svg', '.altcha-spinner', '.peek', '.sheet .shade', '.rail > i', '.memeph', '.big404',
  '.sw2 > [aria-hidden="true"]', '.obtn > [aria-hidden="true"]', '.rv[aria-hidden="true"]', '.rl10.nb', '.metro', '.stencil',
  // the tick of an unchecked box in the brief form: drawn when the box is checked
  '.ck path',
  // the case viewer: a closed <dialog> until a print is pressed; its prev / next keep their place when hidden (one picture)
  'dialog.viewer', '.vw-bot .btn[hidden]',
].join(', ');

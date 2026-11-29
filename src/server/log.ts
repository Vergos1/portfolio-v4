import 'server-only';

/* Server log lines for the brief endpoints. Only fixed event names and small enums go out: never the visitor's text,
   email, name or IP address, never a token, a chat id, a URL with a token or an error object (a fetch error can carry
   the URL it was sent to). */

type Fields = Record<string, string | number | boolean>;

export const logInfo = (event: string, fields: Fields = {}) => console.info(`[brief] ${event}`, fields);
export const logWarn = (event: string, fields: Fields = {}) => console.warn(`[brief] ${event}`, fields);

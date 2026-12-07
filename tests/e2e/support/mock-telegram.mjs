import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_TELEGRAM_PORT || 3401);
const TOKEN = process.env.MOCK_TELEGRAM_TOKEN || '';
const DOWN = process.env.MOCK_TELEGRAM_DOWN || 'telegram-down-e2e';
const sent = [];

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/__health') return json(res, 200, { ok: true });
  if (req.method === 'GET' && url.pathname === '/__sent') return json(res, 200, sent);
  const m = /^\/bot([^/]+)\/sendMessage$/.exec(url.pathname);
  if (req.method !== 'POST' || !m) return json(res, 404, { ok: false, error_code: 404, description: 'Not Found' });
  if (m[1] !== TOKEN) return json(res, 401, { ok: false, error_code: 401, description: 'Unauthorized' });
  let raw = '';
  req.setEncoding('utf8');
  req.on('data', chunk => { raw += chunk; });
  req.on('end', () => {
    let body;
    try { body = JSON.parse(raw); } catch { return json(res, 400, { ok: false, error_code: 400, description: 'Bad Request' }); }
    if (typeof body.text === 'string' && body.text.includes(DOWN)) return json(res, 500, { ok: false, error_code: 500, description: 'Internal Server Error' });
    sent.push({ ...body, contentType: req.headers['content-type'] || '' });
    return json(res, 200, { ok: true, result: { message_id: sent.length, chat: { id: body.chat_id }, text: body.text } });
  });
}).listen(PORT, '127.0.0.1');

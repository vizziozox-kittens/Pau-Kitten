// Envío de correo sin dependencias. El transporte se elige por variables de entorno:
// 1) Resend: RESEND_API_KEY y MAIL_FROM
// 2) SMTP (Gmail, Outlook, Brevo, Zoho…): SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE=ssl|starttls|none (MAIL_FROM opcional)
// 3) Sin configuración: modo consola (no se envía; el contenido se imprime en stdout)
const https = require('https');
const net = require('net');
const tls = require('tls');

const env = process.env;
function mode() {
  if (env.RESEND_API_KEY) return 'resend';
  if (env.SMTP_HOST) return 'smtp';
  return 'console';
}
function fromAddress() {
  if (env.MAIL_FROM) return env.MAIL_FROM;
  if (env.RESEND_API_KEY) return 'Pau & Kittens <onboarding@resend.dev>';
  return env.SMTP_USER ? `Pau & Kittens <${env.SMTP_USER}>` : 'Pau & Kittens <no-reply@localhost>';
}
// Logo inline: si el HTML referencia cid:pk-logo se adjunta server/assets/logo-email.png (necesario cuando no hay URL pública)
const fs = require('fs'), path = require('path');
function inlineLogo(html) {
  if (!/cid:pk-logo/.test(html || '')) return null;
  try { return fs.readFileSync(path.join(__dirname, '..', 'assets', 'logo-email.png')); } catch { return null; }
}
const bareAddr = s => (String(s).match(/<([^>]+)>/) || [null, String(s).trim()])[1];

// Resend
function sendResend({ to, subject, text, html }) {
  return new Promise((resolve, reject) => {
    const logo = inlineLogo(html), payload = { from: fromAddress(), to: [to], subject, text, html };
    if (logo) payload.attachments = [{ filename: 'logo.png', content: logo.toString('base64'), content_id: 'pk-logo', content_type: 'image/png' }];
    const body = JSON.stringify(payload);
    const req = https.request({ method: 'POST', hostname: 'api.resend.com', path: '/emails', timeout: 15000,
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => res.statusCode >= 200 && res.statusCode < 300 ? resolve() : reject(new Error('Resend ' + res.statusCode + ': ' + d.slice(0, 200))));
    });
    req.on('timeout', () => req.destroy(new Error('Resend: tiempo agotado')));
    req.on('error', reject); req.end(body);
  });
}

// SMTP (cliente mínimo)
function sendSmtp({ to, subject, text, html }) {
  const host = env.SMTP_HOST, secure = (env.SMTP_SECURE || (Number(env.SMTP_PORT) === 465 ? 'ssl' : 'starttls')).toLowerCase();
  const port = Number(env.SMTP_PORT) || (secure === 'ssl' ? 465 : 587);
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  const wrap = s => s.replace(/(.{76})/g, '$1\r\n');
  const boundary = '=_pk_' + Date.now().toString(36);
  const logo = inlineLogo(html), rel = '=_pkrel_' + Date.now().toString(36);
  const alt = ['--' + boundary, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap(b64(text)),
    '--' + boundary, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap(b64(html)), '--' + boundary + '--'];
  const head = ['From: ' + fromAddress(), 'To: ' + to, 'Subject: =?UTF-8?B?' + b64(subject) + '?=', 'Date: ' + new Date().toUTCString(),
    'Message-ID: <' + Date.now().toString(36) + Math.random().toString(36).slice(2) + '@paukittens>', 'MIME-Version: 1.0'];
  const parts = logo
    ? head.concat(['Content-Type: multipart/related; boundary="' + rel + '"', '', '--' + rel, 'Content-Type: multipart/alternative; boundary="' + boundary + '"', ''], alt,
        ['', '--' + rel, 'Content-Type: image/png; name="logo.png"', 'Content-Transfer-Encoding: base64', 'Content-ID: <pk-logo>', 'Content-Disposition: inline; filename="logo.png"', '', wrap(logo.toString('base64')), '--' + rel + '--', ''])
    : head.concat(['Content-Type: multipart/alternative; boundary="' + boundary + '"', ''], alt, ['']);
  const mime = parts.join('\r\n').replace(/^\./gm, '..');

  return new Promise((resolve, reject) => {
    let sock, buf = '', waiter = null, done = false;
    const fail = e => { if (done) return; done = true; try { sock && sock.destroy(); } catch {} reject(e instanceof Error ? e : new Error(String(e))); };
    const timer = setTimeout(() => fail(new Error('SMTP: tiempo agotado')), 20000);
    const attach = s => {
      sock = s; s.setEncoding('utf8');
      s.on('data', d => { buf += d; flush(); });
      s.on('error', fail); s.on('close', () => { if (!done && waiter) fail(new Error('SMTP: conexión cerrada')); });
    };
    const flush = () => {
      if (!waiter) return;
      const lines = buf.split('\r\n'); if (lines.length < 2) return;
      const last = lines.slice(0, -1).filter(Boolean).pop(); if (!last || last[3] === '-') return;
      const text = lines.slice(0, -1).join('\n'); buf = lines[lines.length - 1];
      const w = waiter; waiter = null; w({ code: Number(last.slice(0, 3)), text });
    };
    const read = () => new Promise(r => { waiter = r; flush(); });
    const say = async (cmd, ok) => {
      if (cmd !== null) sock.write(cmd + '\r\n');
      const r = await read();
      if (ok && !ok.includes(r.code)) throw new Error('SMTP ' + r.code + ': ' + r.text.slice(0, 160));
      return r;
    };
    (async () => {
      attach(secure === 'ssl' ? await new Promise((res, rej) => { const s = tls.connect({ host, port, servername: host }, () => res(s)); s.once('error', rej); }) :
        await new Promise((res, rej) => { const s = net.connect({ host, port }, () => res(s)); s.once('error', rej); }));
      await say(null, [220]);
      let r = await say('EHLO pawkittens.local', [250]);
      if (secure === 'starttls') {
        await say('STARTTLS', [220]);
        const plain = sock; plain.removeAllListeners('data'); plain.removeAllListeners('close'); buf = '';
        await new Promise((res, rej) => { const s = tls.connect({ socket: plain, servername: host }, () => res(s)); s.once('error', rej); attach(s); });
        r = await say('EHLO pawkittens.local', [250]);
      }
      if (env.SMTP_USER) {
        if (/AUTH[^\n]*PLAIN/i.test(r.text) && !/AUTH[^\n]*LOGIN/i.test(r.text)) await say('AUTH PLAIN ' + b64('\0' + env.SMTP_USER + '\0' + env.SMTP_PASS), [235]);
        else { await say('AUTH LOGIN', [334]); await say(b64(env.SMTP_USER), [334]); await say(b64(env.SMTP_PASS || ''), [235]); }
      }
      await say('MAIL FROM:<' + bareAddr(env.SMTP_FROM_ADDR || fromAddress()) + '>', [250]);
      await say('RCPT TO:<' + bareAddr(to) + '>', [250, 251]);
      await say('DATA', [354]);
      sock.write(mime + '\r\n.\r\n'); const fin = await read(); if (fin.code !== 250) throw new Error('SMTP ' + fin.code + ': ' + fin.text.slice(0, 160));
      sock.write('QUIT\r\n'); done = true; clearTimeout(timer); sock.end(); resolve();
    })().catch(e => { clearTimeout(timer); fail(e); });
  });
}

async function sendMail(msg) {
  const m = mode();
  if (m === 'resend') return sendResend(msg);
  if (m === 'smtp') return sendSmtp(msg);
  console.log(`\n📧 [MODO CONSOLA] Correo para ${msg.to}\n   Asunto: ${msg.subject}\n   ${msg.text.split('\n').join('\n   ')}\n`);
}
module.exports = { sendMail, mode };
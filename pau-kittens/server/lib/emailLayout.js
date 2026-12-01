// Layout común de los correos. Tablas y estilos inline por compatibilidad con clientes de correo (Gmail, Outlook…).
// El logo se sirve desde PUBLIC_URL como PNG (los clientes de correo no renderizan SVG).
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const siteUrl = () => String(process.env.PUBLIC_URL || '').replace(/\/+$/, '');

const C = { ink: '#2b3a67', soft: '#6c7aa5', line: '#e6ebf5', pink: '#ff4f9a', pinkBg: '#fff1f7', bg: '#f3f6fc' };

function pill(text, tone = 'info') {
  const t = { ok: ['#e5f6ec', '#1b7a45'], warn: ['#fff3dc', '#9a5b00'], info: ['#e8f0ff', '#2b5fc2'], bad: ['#fde8e8', '#b42318'] }[tone] || ['#e8f0ff', '#2b5fc2'];
  return `<span style="display:inline-block;background:${t[0]};color:${t[1]};font-weight:700;font-size:12px;letter-spacing:.5px;text-transform:uppercase;padding:5px 12px;border-radius:999px">${esc(text)}</span>`;
}
function button(text, href) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr><td style="background:${C.pink};border-radius:999px"><a href="${esc(href)}" style="display:inline-block;padding:13px 28px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(text)}</a></td></tr></table>`;
}

// Envuelve el contenido en el layout. opts: { title, preheader, body }; st: ajustes (storeName, email, whatsapp)
function wrap(st, opts) {
  const name = esc((st && st.storeName) || 'Pau & Kittens'), base = siteUrl();
  const logoSrc = /^https:\/\//i.test(base) ? base + '/img/logo-email.png' : 'cid:pk-logo'; // sin URL https pública (p. ej. localhost) el logo se adjunta inline (cid)
  const logo = `<img src="${esc(logoSrc)}" width="190" alt="${name}" style="display:block;margin:0 auto;border:0;outline:none;height:auto;max-width:190px">`;
  const contact = [st && st.email ? `<a href="mailto:${esc(st.email)}" style="color:${C.soft};text-decoration:underline">${esc(st.email)}</a>` : '', st && st.whatsapp ? 'WhatsApp ' + esc(st.whatsapp) : ''].filter(Boolean).join(' &nbsp;·&nbsp; ');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(opts.title || '')}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:Segoe UI,Helvetica,Arial,sans-serif;color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${esc(opts.preheader || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.bg}" style="background:${C.bg}"><tr><td align="center" style="padding:26px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:560px;background:#ffffff;border:1px solid ${C.line};border-radius:18px;overflow:hidden">
<tr><td bgcolor="#ffffff" style="padding:28px 24px 20px;background:#ffffff">${logo}</td></tr>
<tr><td height="4" bgcolor="${C.pink}" style="height:4px;line-height:4px;font-size:0;background:${C.pink}">&nbsp;</td></tr>
<tr><td bgcolor="#ffffff" style="padding:28px 30px 8px;background:#ffffff;font-size:15px;line-height:1.55;color:${C.ink}">${opts.title ? `<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:${C.ink}">${esc(opts.title)}</h1>` : ''}${opts.body}</td></tr>
<tr><td bgcolor="#ffffff" style="padding:18px 30px 28px;background:#ffffff"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${C.line};padding-top:16px;font-size:12px;line-height:1.6;color:${C.soft};text-align:center">
<b style="color:${C.ink}">${name}</b><br>${contact ? contact + '<br>' : ''}¿Dudas? Responde a este correo y te ayudamos.</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
}
module.exports = { wrap, pill, button, esc, C };
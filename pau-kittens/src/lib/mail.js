export const maskMail = e => { const [u, dom] = String(e).split('@'); return u.slice(0, Math.min(2, u.length)) + '•'.repeat(Math.max(2, u.length - 2)) + '@' + dom; };

export const mailErr = e => e.code === 'offline' ? 'El envío de correos necesita el servidor encendido (npm start). Mientras tanto puedes usar tu código de recuperación.'
  : e.code === 'wait' ? `Espera ${(e.data && e.data.retryAfter) || 60} s para pedir otro código.`
  : e.code === 'limit' ? 'Pediste muchos códigos. Intenta de nuevo en unos minutos.'
  : e.code === 'mail' ? 'No pudimos enviar el correo ahora. Inténtalo en un momento.'
  : e.code === 'invalid' ? 'Revisa que el correo esté bien escrito.' : 'No se pudo completar. Inténtalo de nuevo.';

export const passScore = v => (v.length < 8 ? (v ? 1 : 0) : (v.length >= 10 && /\d/.test(v) && /[a-zA-Z]/.test(v) ? 3 : 2));
export const PASS_HINTS = ['Usa al menos 6 caracteres.', 'Muy corta: faltan caracteres.', 'Aceptable. Puedes hacerla más larga.', 'Contraseña segura.'];

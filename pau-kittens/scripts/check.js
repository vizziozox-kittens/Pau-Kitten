// Pre-deploy: chequeo de sintaxis del servidor y de variables de entorno recomendadas
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
let bad = 0;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const dir of ['server', 'api']) for (const f of walk(path.join(__dirname, '..', dir)).filter(f => f.endsWith('.js'))) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { bad++; console.error('✖ Sintaxis:', f, '\n', String(e.stderr).split('\n').slice(0, 4).join('\n')); }
}
for (const k of ['DATABASE_URL', 'ADMIN_PASSWORD']) if (!process.env[k]) console.log(`ℹ  Falta ${k} en este equipo (en Vercel se define en Settings → Environment Variables).`);
console.log(bad ? `\n${bad} archivo(s) con errores.` : '✓ Servidor y funciones: sintaxis correcta.');
process.exit(bad ? 1 : 0);

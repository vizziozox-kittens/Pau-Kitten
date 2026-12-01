// Arranca la API local (:3001) y Vite (:5173) en paralelo
const { spawn } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..');
const run = (name, args) => {
  const p = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
  p.on('exit', code => { console.log(`\n[${name}] terminó (${code}).`); process.exit(code || 0); });
  return p;
};
let vite;
try {
  const pkg = require.resolve('vite/package.json', { paths: [root] });
  vite = path.join(path.dirname(pkg), 'bin', 'vite.js');
} catch { console.error('Falta instalar las dependencias. Corre primero:  npm install'); process.exit(1); }
run('api', [path.join(root, 'server', 'dev.js')]);
run('web', [vite]);
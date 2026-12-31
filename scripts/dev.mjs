import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('arena/node_modules')) {
  const install = spawn('npm', ['install', '--prefix', 'arena'], { stdio: 'inherit' });
  await new Promise((resolve, reject) => {
    install.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('No se pudo instalar Arena'))));
  });
}

const children = [
  spawn('./node_modules/.bin/next', ['dev', '-p', '3000'], { stdio: 'inherit' }),
  spawn('npm', ['run', 'dev', '--prefix', 'arena'], { stdio: 'inherit' }),
  spawn('node', ['signer/server.js'], { stdio: 'inherit' }),
];

const stop = () => {
  for (const child of children) child.kill('SIGTERM');
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

for (const child of children) {
  child.on('exit', (code) => {
    stop();
    process.exit(code ?? 0);
  });
}

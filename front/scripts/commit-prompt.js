// scripts/commit-prompt.js
// Uso: node scripts/commit-prompt.js <path-to-commit-msg-file>

const fs = require('fs');
const path = process.argv[2];
if (!path) {
  console.error('Missing commit message file path');
  process.exit(1);
}

const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

(async () => {
  // Pide tipo (feat/fix), lo convertimos a FEAT/FIX
  let type = (await ask('tipo (feat/fix): ')).trim().toLowerCase();
  if (type !== 'feat' && type !== 'fix') {
    console.error('Tipo inválido. Debe ser "feat" o "fix".');
    rl.close();
    process.exit(1);
  }
  const TYPE = type.toUpperCase();

  // Pide mensaje
  const message = (await ask('mensaje: ')).trim();
  if (!message) {
    console.error('Mensaje obligatorio.');
    rl.close();
    process.exit(1);
  }

  rl.close();

  const header = `[${TYPE}]: ${message}\n`;
  fs.writeFileSync(path, header, 'utf8');
  process.exit(0);
})();

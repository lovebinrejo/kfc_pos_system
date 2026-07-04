const fs = require('node:fs');
const path = require('node:path');

const distDir = path.join(__dirname, '..', 'dist');

fs.writeFileSync(path.join(distDir, 'cjs', 'package.json'), JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
fs.writeFileSync(path.join(distDir, 'esm', 'package.json'), JSON.stringify({ type: 'module' }, null, 2) + '\n');

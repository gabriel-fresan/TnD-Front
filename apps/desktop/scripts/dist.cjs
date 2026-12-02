// Build de distribuição: app web limpo (sem dados de exemplo) ligado ao servidor de produção, empacotado pelo electron-builder.
const { execSync } = require('node:child_process');
const env = { ...process.env, VITE_TD_CLEAN: '1', VITE_TD_API: process.env.VITE_TD_API || 'https://api.tablesanddices.com.br' };
execSync('npm run build -w @td/web', { stdio: 'inherit', env });
execSync('npx electron-builder --publish never ' + process.argv.slice(2).map((a) => JSON.stringify(a)).join(' '), { stdio: 'inherit', env, cwd: __dirname + '/..' });

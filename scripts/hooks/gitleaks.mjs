#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

import { installGitleaks, localGitleaksPath } from '../install-gitleaks.mjs';

function gitleaksOnPath() {
  const result = spawnSync('gitleaks', ['version'], { stdio: 'ignore', shell: process.platform === 'win32' });
  return result.status === 0 ? 'gitleaks' : null;
}

function resolveBinary() {
  if (existsSync(localGitleaksPath)) {
    return localGitleaksPath;
  }
  const fromPath = gitleaksOnPath();
  if (fromPath) {
    return fromPath;
  }
  try {
    return installGitleaks();
  } catch (error) {
    console.error(`[gitleaks] No está instalado y no se pudo descargar: ${error.message}`);
    console.error('[gitleaks] Ejecuta "node scripts/install-gitleaks.mjs --force" o instálalo a mano.');
    process.exit(1);
  }
}

const scanAll = process.argv.includes('--all');
const args = scanAll
  ? ['git', '--redact', '--no-banner', '--verbose']
  : ['git', '--pre-commit', '--staged', '--redact', '--no-banner', '--verbose'];

const result = spawnSync(resolveBinary(), args, { stdio: 'inherit' });

if (result.status !== 0) {
  console.error('\n[gitleaks] Se encontraron posibles secretos. Quítalos del commit y usa variables de entorno o un gestor de secretos.');
  console.error('[gitleaks] Si es un falso positivo, agrega el comentario "gitleaks:allow" en esa línea o regístralo en .gitleaksignore.');
}

process.exit(result.status ?? 1);

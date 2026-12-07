#!/usr/bin/env node
/**
 * Instala los hooks de Lefthook al hacer npm install.
 * Se omite en CI o cuando no hay repositorio git (por ejemplo, dentro de un build de Docker).
 */
import { spawnSync } from 'node:child_process';

const isCi = ['1', 'true'].includes(String(process.env.CI).toLowerCase());
if (isCi && !process.env.LEFTHOOK) {
  process.exit(0);
}

const insideGit = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' });
if (insideGit.status !== 0) {
  process.exit(0);
}

const result = spawnSync('lefthook', ['install'], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);

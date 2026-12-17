#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const RUN_ALL = Object.freeze({ back: true, ui: true });

function isRootDocumentation(file) {
  return (!file.includes('/') && file.endsWith('.md')) || file.startsWith('docs/');
}

export function classifyFiles(files) {
  if (files.length === 0) {
    return { ...RUN_ALL, reason: 'El diff no trajo archivos: se corre todo por seguridad.' };
  }

  const areas = { back: false, ui: false };
  const unknownFiles = [];

  for (const file of files) {
    if (file.startsWith('mcn-back/')) {
      areas.back = true;
    } else if (file.startsWith('mcn-ui/')) {
      areas.ui = true;
    } else if (!isRootDocumentation(file)) {
      unknownFiles.push(file);
    }
  }

  if (unknownFiles.length > 0) {
    return { ...RUN_ALL, reason: `Cambios fuera de mcn-back y mcn-ui: ${unknownFiles.join(', ')}` };
  }
  return { ...areas, reason: 'Según las carpetas del diff.' };
}

export function listChangedFiles(base, head) {
  const output = execFileSync('git', ['diff', '--name-only', '--no-renames', base, head], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return output.split('\n').map((line) => line.trim()).filter(Boolean);
}

export function detectChangedAreas(base, head) {
  if (!base || !head) {
    return { ...RUN_ALL, reason: 'Faltan los commits base o head: se corre todo por seguridad.' };
  }
  try {
    return classifyFiles(listChangedFiles(base, head));
  } catch (error) {
    return { ...RUN_ALL, reason: `No se pudo calcular el diff (${error.message.trim()}): se corre todo por seguridad.` };
  }
}

const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (runDirectly) {
  const [base, head] = process.argv.slice(2);
  const { back, ui, reason } = detectChangedAreas(base, head);

  console.log(`backend: ${back} | frontend: ${ui}\n${reason}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `back=${back}\nui=${ui}\n`);
  }
}

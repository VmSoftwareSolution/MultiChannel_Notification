import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifyFiles, detectChangedAreas } from '../detect-changed-areas.mjs';

function areasOf(result) {
  return { back: result.back, ui: result.ui };
}

describe('classifyFiles', () => {
  it('activa solo el backend cuando cambia mcn-back', () => {
    assert.deepEqual(areasOf(classifyFiles(['mcn-back/Core/Exceptions/ConflictException.cs'])), { back: true, ui: false });
  });

  it('activa solo el frontend cuando cambia mcn-ui', () => {
    assert.deepEqual(areasOf(classifyFiles(['mcn-ui/src/app/app.ts', 'mcn-ui/package.json'])), { back: false, ui: true });
  });

  it('activa los dos cuando cambian las dos carpetas', () => {
    assert.deepEqual(areasOf(classifyFiles(['mcn-back/Api/Program.cs', 'mcn-ui/src/main.ts'])), { back: true, ui: true });
  });

  it('no activa nada cuando solo cambia documentación de la raíz', () => {
    assert.deepEqual(areasOf(classifyFiles(['README.md', 'docs/arquitectura.md'])), { back: false, ui: false });
  });

  it('activa todo cuando cambia un archivo fuera de las carpetas conocidas', () => {
    for (const file of ['.github/workflows/ci.yml', 'package-lock.json', 'scripts/ci/detect-changed-areas.mjs', 'mcn-script/ddl/001.sql']) {
      assert.deepEqual(areasOf(classifyFiles(['mcn-ui/src/app/app.ts', file])), { back: true, ui: true }, file);
    }
  });

  it('trata un .md dentro de una subcarpeta desconocida como desconocido', () => {
    assert.deepEqual(areasOf(classifyFiles(['scripts/NOTAS.md'])), { back: true, ui: true });
  });

  it('activa todo cuando el diff viene vacío', () => {
    assert.deepEqual(areasOf(classifyFiles([])), { back: true, ui: true });
  });
});

describe('detectChangedAreas', () => {
  it('activa todo cuando faltan los commits', () => {
    assert.deepEqual(areasOf(detectChangedAreas('', 'HEAD')), { back: true, ui: true });
  });

  it('activa todo cuando git no encuentra el commit base', () => {
    const result = detectChangedAreas('0000000000000000000000000000000000000000', 'HEAD');
    assert.deepEqual(areasOf(result), { back: true, ui: true });
    assert.match(result.reason, /No se pudo calcular el diff/);
  });
});

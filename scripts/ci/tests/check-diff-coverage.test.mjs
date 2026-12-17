import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import {
  computeDiffCoverage,
  formatRanges,
  globToRegex,
  parseAddedLines,
  parseCoberturaReport,
  readChangedLines,
} from '../check-diff-coverage.mjs';

const BACK_RULES = { area: 'mcn-back', extensions: ['.cs'], exclude: ['mcn-back/Test/**', '**/Program.cs'] };

describe('globToRegex', () => {
  it('interpreta ** como cualquier cantidad de carpetas, incluida ninguna', () => {
    const regex = globToRegex('**/Program.cs');
    assert.ok(regex.test('Program.cs'));
    assert.ok(regex.test('mcn-back/Api/Program.cs'));
    assert.ok(!regex.test('mcn-back/Api/ProgramX.cs'));
  });

  it('no deja que * cruce carpetas', () => {
    const regex = globToRegex('mcn-ui/src/*.ts');
    assert.ok(regex.test('mcn-ui/src/main.ts'));
    assert.ok(!regex.test('mcn-ui/src/app/app.ts'));
  });
});

describe('parseAddedLines', () => {
  it('lee las líneas nuevas de cada bloque e ignora los archivos borrados', () => {
    const diff = [
      'diff --git a/mcn-back/Core/A.cs b/mcn-back/Core/A.cs',
      '--- a/mcn-back/Core/A.cs',
      '+++ b/mcn-back/Core/A.cs',
      '@@ -3 +3,2 @@',
      '@@ -10,2 +11 @@',
      '@@ -20,3 +21,0 @@',
      'diff --git a/mcn-back/Core/B.cs b/mcn-back/Core/B.cs',
      '--- a/mcn-back/Core/B.cs',
      '+++ /dev/null',
      '@@ -1,4 +0,0 @@',
    ].join('\n');

    const result = parseAddedLines(diff);
    assert.deepEqual([...result.keys()], ['mcn-back/Core/A.cs']);
    assert.deepEqual([...result.get('mcn-back/Core/A.cs')], [3, 4, 11]);
  });
});

describe('parseCoberturaReport', () => {
  it('resuelve las rutas con <source> y toma el mayor número de ejecuciones por línea', () => {
    const xml = `
      <coverage><sources><source>/repo/mcn-back/</source></sources>
        <class name="A" filename="Core/A.cs"><lines>
          <line number="5" hits="0" branch="false" /><line number="6" hits="2" />
        </lines></class>
        <class name="A+Lambda" filename="Core/A.cs"><lines>
          <line number="5" hits="1" />
        </lines></class>
      </coverage>`;

    const result = parseCoberturaReport(xml, '/repo', () => true);
    assert.deepEqual([...result.get('mcn-back/Core/A.cs')], [[5, 1], [6, 2]]);
  });

  it('decodifica los caracteres especiales de las rutas', () => {
    const xml = `
      <coverage><sources><source>/repo/mcn-ui</source></sources>
        <class name="x" filename="src/R&amp;D/a&#39;b.ts"><lines><line number="1" hits="3" /></lines></class>
      </coverage>`;

    const result = parseCoberturaReport(xml, '/repo', () => true);
    assert.deepEqual([...result.keys()], ["mcn-ui/src/R&D/a'b.ts"]);
  });
});

describe('computeDiffCoverage', () => {
  const coverage = new Map([['mcn-back/Core/A.cs', new Map([[1, 1], [2, 0], [3, 4]])]]);

  it('cuenta solo las líneas cambiadas que son ejecutables', () => {
    const changedLines = new Map([['mcn-back/Core/A.cs', new Set([1, 2, 3, 50])]]);
    const result = computeDiffCoverage({ changedLines, coverage, ...BACK_RULES });
    assert.equal(result.total, 3);
    assert.equal(result.covered, 2);
    assert.deepEqual(result.files[0].uncovered, [2]);
  });

  it('ignora archivos excluidos, de otra carpeta o de otra extensión', () => {
    const changedLines = new Map([
      ['mcn-back/Test/ATests.cs', new Set([1])],
      ['mcn-back/Api/Program.cs', new Set([1])],
      ['mcn-back/Api/appsettings.json', new Set([1])],
      ['mcn-ui/src/app/app.ts', new Set([1])],
    ]);
    const result = computeDiffCoverage({ changedLines, coverage: new Map(), ...BACK_RULES });
    assert.equal(result.total, 0);
    assert.equal(result.percent, 100);
  });

  it('cuenta como no cubierto un archivo de código que no aparece en el reporte', () => {
    const changedLines = new Map([['mcn-back/Core/Nuevo.cs', new Set([1, 2])]]);
    const result = computeDiffCoverage({ changedLines, coverage, ...BACK_RULES });
    assert.equal(result.percent, 0);
    assert.ok(result.files[0].missingFromReport);
  });
});

describe('readChangedLines', () => {
  const repo = mkdtempSync(join(tmpdir(), 'diff-coverage-'));
  after(() => rmSync(repo, { recursive: true, force: true }));

  function git(...args) {
    return execFileSync('git', ['-c', 'user.name=ci', '-c', 'user.email=ci@example.com', ...args], { cwd: repo, encoding: 'utf8' }).trim();
  }

  function writeFile(path, content) {
    mkdirSync(join(repo, path, '..'), { recursive: true });
    writeFileSync(join(repo, path), content);
  }

  const legacyCode = Array.from({ length: 30 }, (_, i) => `    int Value${i + 1}() => ${i + 1};`).join('\n');

  git('init', '--quiet');
  writeFile('mcn-back/Services/Legacy.cs', `${legacyCode}\n`);
  writeFile('mcn-back/Services/Untouched.cs', `${legacyCode}\n`);
  git('add', '.');
  git('commit', '--quiet', '-m', 'base');
  const base = git('rev-parse', 'HEAD');

  mkdirSync(join(repo, 'mcn-back/Features'));
  git('mv', 'mcn-back/Services/Legacy.cs', 'mcn-back/Features/Legacy.cs');
  writeFile('mcn-back/Features/Legacy.cs', readFileSync(join(repo, 'mcn-back/Features/Legacy.cs'), 'utf8').replace('=> 5;', '=> 50;'));
  git('mv', 'mcn-back/Services/Untouched.cs', 'mcn-back/Features/Untouched.cs');
  git('commit', '--quiet', '-am', 'mover');
  const head = git('rev-parse', 'HEAD');

  it('cuenta solo la línea modificada de un archivo movido', () => {
    const result = readChangedLines({ base, head, area: 'mcn-back', cwd: repo });
    assert.deepEqual([...result.get('mcn-back/Features/Legacy.cs')], [5]);
  });

  it('no cuenta nada de un archivo movido sin cambios', () => {
    const result = readChangedLines({ base, head, area: 'mcn-back', cwd: repo });
    assert.ok(!result.has('mcn-back/Features/Untouched.cs'));
  });
});

describe('formatRanges', () => {
  it('agrupa líneas consecutivas', () => {
    assert.equal(formatRanges([1, 2, 3, 7, 9, 10]), '1-3, 7, 9-10');
  });
});

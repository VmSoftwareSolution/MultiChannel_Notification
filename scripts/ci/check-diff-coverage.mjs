#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const CONFIG_PATH = join(dirname(fileURLToPath(import.meta.url)), 'diff-coverage.config.json');

export function globToRegex(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith('**/', i)) {
      pattern += '(?:.*/)?';
      i += 2;
    } else if (glob.startsWith('**', i)) {
      pattern += '.*';
      i += 1;
    } else if (glob[i] === '*') {
      pattern += '[^/]*';
    } else {
      pattern += glob[i].replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${pattern}$`);
}

export function parseAddedLines(diff) {
  const linesByFile = new Map();
  let currentFile = null;

  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      const target = line.slice(4).trim();
      currentFile = target === '/dev/null' ? null : target.replace(/^b\//, '');
      if (currentFile && !linesByFile.has(currentFile)) {
        linesByFile.set(currentFile, new Set());
      }
      continue;
    }
    const hunk = currentFile && /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let n = start; n < start + count; n++) {
        linesByFile.get(currentFile).add(n);
      }
    }
  }
  return linesByFile;
}

export function readChangedLines({ base, head, area, cwd }) {
  const diff = execFileSync('git', ['diff', '--unified=0', '--find-renames', '--no-color', base, head, '--', area], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return parseAddedLines(diff);
}

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeXml(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, entity) => {
    if (entity[0] !== '#') {
      return XML_ENTITIES[entity.toLowerCase()];
    }
    const isHex = entity[1].toLowerCase() === 'x';
    return String.fromCodePoint(Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10));
  });
}

function readAttribute(text, name) {
  const value = new RegExp(`\\b${name}="([^"]*)"`).exec(text)?.[1];
  return value === undefined ? undefined : decodeXml(value);
}

export function parseCoberturaReport(xml, repoRoot, fileExists = existsSync) {
  const sources = [...xml.matchAll(/<source>([^<]*)<\/source>/g)].map((match) => decodeXml(match[1].trim()));
  const hitsByFile = new Map();

  for (const block of xml.split(/<class\b/).slice(1)) {
    const header = block.slice(0, block.indexOf('>'));
    const filename = readAttribute(header, 'filename');
    if (!filename) {
      continue;
    }
    const absolutePath = isAbsolute(filename)
      ? filename
      : (sources.map((source) => join(source, filename)).find((path) => fileExists(path)) ?? join(sources[0] ?? repoRoot, filename));
    const repoPath = relative(repoRoot, absolutePath).split(sep).join('/');

    const hits = hitsByFile.get(repoPath) ?? new Map();
    const end = block.indexOf('</class>');
    for (const [, attributes] of (end === -1 ? block : block.slice(0, end)).matchAll(/<line\b([^>]*)>/g)) {
      const lineNumber = Number(readAttribute(attributes, 'number'));
      const lineHits = Number(readAttribute(attributes, 'hits'));
      hits.set(lineNumber, Math.max(hits.get(lineNumber) ?? 0, lineHits));
    }
    hitsByFile.set(repoPath, hits);
  }
  return hitsByFile;
}

export function computeDiffCoverage({ changedLines, coverage, area, extensions, exclude }) {
  const exclusions = exclude.map(globToRegex);
  const files = [];

  for (const [path, lines] of changedLines) {
    const applies =
      path.startsWith(`${area}/`) && extensions.some((ext) => path.endsWith(ext)) && !exclusions.some((regex) => regex.test(path));
    if (!applies || lines.size === 0) {
      continue;
    }

    const hits = coverage.get(path);
    if (!hits) {
      files.push({ path, total: lines.size, covered: 0, uncovered: [...lines].sort((a, b) => a - b), missingFromReport: true });
      continue;
    }
    const executable = [...lines].filter((n) => hits.has(n)).sort((a, b) => a - b);
    const uncovered = executable.filter((n) => hits.get(n) === 0);
    if (executable.length > 0) {
      files.push({ path, total: executable.length, covered: executable.length - uncovered.length, uncovered, missingFromReport: false });
    }
  }

  const total = files.reduce((sum, file) => sum + file.total, 0);
  const covered = files.reduce((sum, file) => sum + file.covered, 0);
  return { files, total, covered, percent: total === 0 ? 100 : (covered / total) * 100 };
}

export function formatRanges(numbers) {
  const ranges = [];
  for (let i = 0; i < numbers.length; i++) {
    const start = numbers[i];
    while (numbers[i + 1] === numbers[i] + 1) {
      i++;
    }
    ranges.push(start === numbers[i] ? `${start}` : `${start}-${numbers[i]}`);
  }
  return ranges.join(', ');
}

function buildSummary({ area, minimumPercent, result }) {
  const status = result.percent >= minimumPercent ? '✅' : '❌';
  const rows = result.files
    .map((f) => `| \`${f.path}\` | ${f.covered}/${f.total} | ${f.missingFromReport ? 'no aparece en el reporte' : formatRanges(f.uncovered) || '-'} |`)
    .join('\n');
  return [
    `### ${status} Cobertura de líneas cambiadas en \`${area}\`: ${result.percent.toFixed(1)} % (mínimo ${minimumPercent} %)`,
    '',
    result.total === 0
      ? 'El PR no cambia líneas de código medibles en esta carpeta.'
      : `| Archivo | Cubiertas | Líneas sin cubrir |\n|---|---|---|\n${rows}`,
    '',
  ].join('\n');
}

function mergeReports(reportPaths, repoRoot) {
  const coverage = new Map();
  for (const reportPath of reportPaths) {
    for (const [path, hits] of parseCoberturaReport(readFileSync(reportPath, 'utf8'), repoRoot)) {
      const merged = coverage.get(path) ?? new Map();
      for (const [lineNumber, lineHits] of hits) {
        merged.set(lineNumber, Math.max(merged.get(lineNumber) ?? 0, lineHits));
      }
      coverage.set(path, merged);
    }
  }
  return coverage;
}

function main() {
  const { values } = parseArgs({
    options: {
      area: { type: 'string' },
      base: { type: 'string' },
      head: { type: 'string', default: 'HEAD' },
      report: { type: 'string', multiple: true },
    },
  });
  const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  const rules = config.areas[values.area];
  if (!rules || !values.base || !values.report?.length) {
    console.error(`Uso: --area <${Object.keys(config.areas).join('|')}> --base <sha> [--head <sha>] --report <xml>`);
    process.exit(2);
  }

  const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

  const result = computeDiffCoverage({
    changedLines: readChangedLines({ base: values.base, head: values.head, area: values.area }),
    coverage: mergeReports(values.report, repoRoot),
    area: values.area,
    ...rules,
  });
  const summary = buildSummary({ area: values.area, minimumPercent: config.minimumPercent, result });
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }

  for (const file of result.files.filter((f) => f.uncovered.length > 0)) {
    const detail = file.missingFromReport
      ? 'No aparece en el reporte de cobertura. Si no tiene código ejecutable, agrégalo a "exclude" en scripts/ci/diff-coverage.config.json.'
      : `Líneas sin cubrir: ${formatRanges(file.uncovered)}`;
    console.log(`::warning file=${file.path},line=${file.uncovered[0]}::${detail}`);
  }

  if (result.percent < config.minimumPercent) {
    console.log(`::error::La cobertura de las líneas cambiadas (${result.percent.toFixed(1)} %) está por debajo del mínimo (${config.minimumPercent} %).`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

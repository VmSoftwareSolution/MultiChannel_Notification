#!/usr/bin/env node
/**
 * Descarga gitleaks en .tools/ para que el hook pre-commit funcione sin pasos extra.
 * Se ejecuta en el postinstall de la raíz. Si algo falla solo muestra un aviso:
 * el hook pre-commit volverá a intentarlo y, si no puede, bloqueará el commit.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GITLEAKS_VERSION = '8.30.1';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = join(rootDir, '.tools');
const isWindows = process.platform === 'win32';

export const localGitleaksPath = join(toolsDir, isWindows ? 'gitleaks.exe' : 'gitleaks');

function assetName() {
  const platforms = { darwin: 'darwin', linux: 'linux', win32: 'windows' };
  const archs = { x64: 'x64', arm64: 'arm64' };
  const platform = platforms[process.platform];
  const arch = archs[process.arch];
  if (!platform || !arch) {
    throw new Error(`Plataforma no soportada: ${process.platform}/${process.arch}`);
  }
  const extension = isWindows ? 'zip' : 'tar.gz';
  return `gitleaks_${GITLEAKS_VERSION}_${platform}_${arch}.${extension}`;
}

function installedVersion(binary) {
  try {
    return execFileSync(binary, ['version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

function download(url, destination) {
  execFileSync('curl', ['-fsSL', '--retry', '2', '-o', destination, url], { stdio: 'inherit' });
}

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

export function installGitleaks({ force = false } = {}) {
  if (!force && installedVersion(localGitleaksPath) === GITLEAKS_VERSION) {
    return localGitleaksPath;
  }

  const asset = assetName();
  const baseUrl = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}`;
  const archivePath = join(toolsDir, asset);
  const checksumsPath = join(toolsDir, 'gitleaks_checksums.txt');

  mkdirSync(toolsDir, { recursive: true });
  console.log(`[gitleaks] Descargando ${asset}...`);

  try {
    download(`${baseUrl}/${asset}`, archivePath);
    download(`${baseUrl}/gitleaks_${GITLEAKS_VERSION}_checksums.txt`, checksumsPath);

    const expected = readFileSync(checksumsPath, 'utf8')
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
      .find(([, name]) => name === asset)?.[0];

    if (!expected || expected !== sha256(archivePath)) {
      throw new Error('El checksum del archivo descargado no coincide.');
    }

    const binaryName = isWindows ? 'gitleaks.exe' : 'gitleaks';
    execFileSync('tar', ['-xf', archivePath, '-C', toolsDir, binaryName], { stdio: 'inherit' });
    if (!isWindows) {
      chmodSync(localGitleaksPath, 0o755);
    }
  } finally {
    rmSync(archivePath, { force: true });
    rmSync(checksumsPath, { force: true });
  }

  console.log(`[gitleaks] Instalado en .tools/ (v${GITLEAKS_VERSION}).`);
  return localGitleaksPath;
}

const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (runDirectly) {
  const isCi = ['1', 'true'].includes(String(process.env.CI).toLowerCase());
  if (isCi && !process.env.GITLEAKS_INSTALL) {
    process.exit(0);
  }
  try {
    installGitleaks({ force: process.argv.includes('--force') });
  } catch (error) {
    console.warn(`[gitleaks] No se pudo instalar automáticamente: ${error.message}`);
    console.warn('[gitleaks] Vuelve a intentarlo con "node scripts/install-gitleaks.mjs --force"');
    console.warn('[gitleaks] o instálalo a mano (por ejemplo "brew install gitleaks").');
  }
}

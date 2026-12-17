/**
 * Copies Alignment packages into `assets/packages/<ID>/`, where SLT opens them.
 *
 * The packages are built by the Alignment tool (`clause-view/export_packages.py <ID>`), which
 * writes `packages/<ID>/` with the database, its `.sha256`, `LICENSE.md` and `SOURCE.md`. Until
 * they are published to paranext/dependencies and downloaded at build time (as
 * platform-lexical-tools does with `lexical.db`), this copies them from a local folder:
 *
 *     npm run install-packages [-- <packages folder>]
 *
 * The folder defaults to `$SLT_PACKAGES_DIR`, then to `../alignment/packages` beside the workspace.
 * The copied files are gitignored: their licences don't all allow them in this public repo.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const PACKAGE_IDS = ['BSB', 'LSG', 'ASVD', 'ONAV', 'SCB'];
const NOTICE_FILES = ['LICENSE.md', 'SOURCE.md', 'build-info.json'];

const extensionRoot = path.resolve(__dirname, '..');
const destinationRoot = path.join(extensionRoot, 'assets', 'packages');
const sourceRoot = path.resolve(
  process.argv[2] ??
    process.env.SLT_PACKAGES_DIR ??
    path.join(extensionRoot, '..', '..', '..', '..', 'alignment', 'packages'),
);

function sha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const descriptor = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(1024 * 1024);
  try {
    let bytesRead = fs.readSync(descriptor, buffer, 0, buffer.length, undefined);
    while (bytesRead > 0) {
      hash.update(buffer.subarray(0, bytesRead));
      bytesRead = fs.readSync(descriptor, buffer, 0, buffer.length, undefined);
    }
  } finally {
    fs.closeSync(descriptor);
  }
  return hash.digest('hex');
}

function installPackage(id: string): boolean {
  const databaseName = `${id}.alignment.sqlite`;
  const sourceFolder = path.join(sourceRoot, id);
  const database = path.join(sourceFolder, databaseName);
  if (!fs.existsSync(database)) return false;

  const checksumFile = `${database}.sha256`;
  if (fs.existsSync(checksumFile)) {
    const expected = fs.readFileSync(checksumFile, 'utf8').trim().split(/\s+/)[0].toLowerCase();
    const actual = sha256(database);
    if (expected !== actual)
      throw new Error(`${database}: checksum ${actual} does not match ${checksumFile}`);
  } else console.warn(`${id}: no ${path.basename(checksumFile)}; copying without checking`);

  const missingNotices = NOTICE_FILES.filter(
    (name) => name !== 'build-info.json' && !fs.existsSync(path.join(sourceFolder, name)),
  );
  if (missingNotices.length > 0)
    throw new Error(
      `${id}: ${missingNotices.join(', ')} missing; licence files must travel with it`,
    );

  const destinationFolder = path.join(destinationRoot, id);
  fs.mkdirSync(destinationFolder, { recursive: true });
  [databaseName, ...NOTICE_FILES].forEach((name) => {
    const from = path.join(sourceFolder, name);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(destinationFolder, name));
  });
  console.log(`${id}: installed from ${sourceFolder}`);
  return true;
}

const installed = PACKAGE_IDS.filter(installPackage);
if (installed.length === 0) {
  console.error(`No Alignment packages found in ${sourceRoot}`);
  process.exitCode = 1;
}

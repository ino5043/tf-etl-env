/**
 * インストーラのマニフェスト（配布したファイルの記録）を扱う（ADR-013）。
 *
 * マニフェストは `<claudeDir>/.tfse/<package>.json` に置く。
 * `files[].path` は claudeDir からの相対パス（区切りは `/`）、
 * `files[].sha256` は配布した時点のファイル内容のハッシュ。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MANIFEST_DIR_NAME = '.tfse';

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function fromPosix(relPath) {
  return relPath.split('/').join(path.sep);
}

function sha256OfFile(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

/** dir 配下の全ファイルを、dir からの相対パス（`/` 区切り）で返す。 */
function listFilesRecursive(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs.readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      return listFilesRecursive(full).map((child) => `${name}/${child}`);
    }
    return [name];
  });
}

/**
 * マニフェストに書かれたパスが、削除してよい範囲にあるかを判定する。
 * コンポーネントのフォルダ（agents/ など）の中のファイルだけを許可し、
 * 絶対パス、`..`、フォルダ直下以外（settings.json など）は拒否する。
 */
function isSafeManagedPath(relPath, componentDirs) {
  if (typeof relPath !== 'string' || relPath.length === 0) {
    return false;
  }
  if (relPath.includes('\\') || path.isAbsolute(relPath) || /^[A-Za-z]:/.test(relPath)) {
    return false;
  }
  const segments = relPath.split('/');
  if (segments.length < 2 || segments.some((s) => s === '' || s === '.' || s === '..')) {
    return false;
  }
  return componentDirs.includes(segments[0]);
}

function manifestDir(claudeDir) {
  return path.join(claudeDir, MANIFEST_DIR_NAME);
}

function manifestPath(claudeDir, packageName) {
  return path.join(manifestDir(claudeDir), `${packageName}.json`);
}

function isValidEntry(entry) {
  return Boolean(entry) && typeof entry.path === 'string' && typeof entry.sha256 === 'string';
}

function parseManifest(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !Array.isArray(data.files)) {
    throw new Error('files が配列ではありません');
  }
  return data;
}

/**
 * マニフェストを読む。
 * @returns {{ manifest: object|null, warning: string|null }}
 *   ファイルがなければ manifest は null。壊れていれば manifest は null で warning に理由が入る。
 *   範囲外のパスや形式の合わない項目は取り除き、warning で知らせる。
 */
function readManifest(claudeDir, packageName, componentDirs) {
  const file = manifestPath(claudeDir, packageName);
  if (!fs.existsSync(file)) {
    return { manifest: null, warning: null };
  }
  try {
    const data = parseManifest(fs.readFileSync(file, 'utf8'));
    const files = data.files.filter((e) => isValidEntry(e) && isSafeManagedPath(e.path, componentDirs));
    const dropped = data.files.length - files.length;
    const warning = dropped > 0
      ? `マニフェストに扱えない項目が ${dropped} 件あったため、無視しました: ${file}`
      : null;
    return { manifest: { ...data, files }, warning };
  } catch (error) {
    return {
      manifest: null,
      warning: `マニフェストを読めなかったため、記録がないものとして扱います: ${file}（${error.message}）`,
    };
  }
}

function writeManifest(claudeDir, manifest) {
  fs.mkdirSync(manifestDir(claudeDir), { recursive: true });
  fs.writeFileSync(manifestPath(claudeDir, manifest.package), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

/** 自分のマニフェストを削除する。.tfse/ が空になれば、それも削除する。 */
function removeManifest(claudeDir, packageName) {
  const file = manifestPath(claudeDir, packageName);
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
  }
  const dir = manifestDir(claudeDir);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir);
  }
}

/** ほかのパッケージのマニフェストに載っているパスの集合を返す。読めないマニフェストは無視する。 */
function readOtherClaims(claudeDir, packageName, componentDirs) {
  const dir = manifestDir(claudeDir);
  if (!fs.existsSync(dir)) {
    return new Set();
  }
  const others = fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json') && name !== `${packageName}.json`)
    .map((name) => readManifest(claudeDir, name.slice(0, -'.json'.length), componentDirs).manifest)
    .filter(Boolean);
  return new Set(others.flatMap((m) => m.files.map((f) => f.path)));
}

/**
 * 前回のマニフェストにあり、今回配布しないファイルの項目を返す。
 * 大文字と小文字だけが違うパスは「同じファイル」とみなす。Windows や macOS では同じファイルを指すため、
 * 改名（Planner.md → planner.md）のときに、いまコピーしたばかりのファイルを削除してしまうのを防ぐ。
 */
function findStaleEntries(previousManifest, currentPaths) {
  if (!previousManifest) {
    return [];
  }
  const current = new Set(currentPaths.map((p) => p.toLowerCase()));
  return previousManifest.files.filter((entry) => !current.has(entry.path.toLowerCase()));
}

/** filePath の親フォルダを、空である限り stopDir の手前まで順に削除する。 */
function pruneEmptyParents(filePath, stopDir) {
  const stop = path.resolve(stopDir);
  let dir = path.dirname(path.resolve(filePath));
  while (dir !== stop && dir.startsWith(stop + path.sep)) {
    if (!fs.existsSync(dir) || fs.readdirSync(dir).length > 0) {
      return;
    }
    fs.rmdirSync(dir);
    dir = path.dirname(dir);
  }
}

module.exports = {
  MANIFEST_DIR_NAME,
  toPosix,
  fromPosix,
  sha256OfFile,
  listFilesRecursive,
  isSafeManagedPath,
  manifestPath,
  readManifest,
  writeManifest,
  removeManifest,
  readOtherClaims,
  findStaleEntries,
  pruneEmptyParents,
};

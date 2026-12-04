/**
 * ~/.claude/ へのインストールとアンインストール（ADR-013）。
 *
 * 共通コア（tf-standard-env）と領域パッケージ（tf-etl-env ほか）が、同じ内容のこのファイルを使う。
 * 原本は tf-standard-env の scripts/lib/ にある。領域パッケージ側のコピーは直接編集せず、
 * 原本を直してからコピーし直すこと。
 *
 * パッケージごとの違い（名前、配布するフォルダ、追加の処理）は createInstaller の引数で渡す。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const manifestLib = require('./install-manifest');

const CLAUDE_DIR_ENV = 'TFSE_CLAUDE_DIR';
const RULE_LINE = '─'.repeat(40);

/** インストール先を返す。環境変数 TFSE_CLAUDE_DIR があればそれを使う（テスト用）。既定は ~/.claude。 */
function resolveClaudeDir() {
  const override = process.env[CLAUDE_DIR_ENV];
  return override ? path.resolve(override) : path.join(os.homedir(), '.claude');
}

/** package.json から名前とバージョンを読む。読めなければ fallbackName を使う。 */
function readPackageInfo(sourceDir, fallbackName) {
  const fallback = { name: fallbackName, version: 'unknown' };
  try {
    const data = JSON.parse(fs.readFileSync(path.join(sourceDir, 'package.json'), 'utf8'));
    return { name: data.name || fallback.name, version: data.version || fallback.version };
  } catch (error) {
    console.warn(`! package.json を読めなかったため、既定の名前を使います: ${error.message}`);
    return fallback;
  }
}

/** agents/x.md はそのまま、skills/foo/a/b.md は skills/foo/ にまとめる。 */
function unmanagedGroupKey(relPath) {
  const segments = relPath.split('/');
  return segments.length <= 2 ? relPath : `${segments[0]}/${segments[1]}/`;
}

/**
 * @param {object} config
 * @param {string} config.sourceDir   配布元（リポジトリのルート）
 * @param {string} config.claudeDir   インストール先
 * @param {{src: string, dest: string, label: string}[]} config.components  配布するフォルダ
 * @param {{name: string, version: string}} config.pkg
 * @param {object} [config.hooks]
 * @param {() => void} [config.hooks.beforeInstall]            見出しを表示した直後に呼ぶ
 * @param {(dryRun: boolean) => void} [config.hooks.afterInstall]   コピーと削除のあとに呼ぶ
 * @param {(dryRun: boolean) => number} [config.hooks.afterUninstall] 追加で削除した件数を返す
 * @returns {{ install: (options: {dryRun: boolean}) => void, uninstall: (options: {dryRun: boolean}) => void }}
 */
function createInstaller(config) {
  const { sourceDir, claudeDir, components, pkg, hooks = {} } = config;
  const componentDirs = components.map((comp) => comp.dest);

  function destPathOf(relPath) {
    return path.join(claudeDir, manifestLib.fromPosix(relPath));
  }

  /** 配布するファイルを、コンポーネントごとにまとめて返す。 */
  function collectSourceFiles() {
    return components.map((comp) => {
      const srcRoot = path.join(sourceDir, comp.src);
      if (!fs.existsSync(srcRoot)) {
        console.log(`⚠ ${comp.label}: ソースが見つかりません (${srcRoot})`);
        return { label: comp.label, files: [] };
      }
      const files = manifestLib.listFilesRecursive(srcRoot).map((rel) => ({
        relPath: `${comp.dest}/${rel}`,
        srcPath: path.join(srcRoot, manifestLib.fromPosix(rel)),
      }));
      return { label: comp.label, files };
    });
  }

  function copyFiles(groups, dryRun) {
    for (const group of groups) {
      console.log(`${group.label}:`);
      for (const file of group.files) {
        const destPath = destPathOf(file.relPath);
        console.log(`  ${fs.existsSync(destPath) ? '~' : '+'} ${file.relPath}`);
        if (!dryRun) {
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.copyFileSync(file.srcPath, destPath);
        }
      }
      console.log();
    }
  }

  function removeFile(relPath, dryRun) {
    console.log(`  - ${relPath}`);
    if (dryRun) {
      return;
    }
    const destPath = destPathOf(relPath);
    fs.unlinkSync(destPath);
    manifestLib.pruneEmptyParents(destPath, path.join(claudeDir, relPath.split('/')[0]));
  }

  /**
   * 記録に載っているファイルを、内容が記録のハッシュと同じ場合だけ削除する。
   * @returns {{ removed: number, kept: number }}
   */
  function removeRecordedFiles(entries, options) {
    const { dryRun, otherClaims, keptReason } = options;
    let removed = 0;
    let kept = 0;
    for (const entry of entries) {
      const destPath = destPathOf(entry.path);
      if (!fs.existsSync(destPath)) {
        continue;
      }
      if (otherClaims.has(entry.path)) {
        console.log(`  = ${entry.path}: ほかのパッケージが配布しているため残しました`);
        kept++;
      } else if (manifestLib.sha256OfFile(destPath) === entry.sha256) {
        removeFile(entry.path, dryRun);
        removed++;
      } else {
        console.warn(`  ! ${entry.path}: ${keptReason}`);
        kept++;
      }
    }
    return { removed, kept };
  }

  function listInstalledFiles() {
    return componentDirs.flatMap((dir) =>
      manifestLib.listFilesRecursive(path.join(claudeDir, dir)).map((rel) => `${dir}/${rel}`)
    );
  }

  /** どのパッケージの記録にもないファイルを表示する。削除はしない。 */
  function reportUnmanagedFiles(ownPaths, otherClaims) {
    const unmanaged = listInstalledFiles().filter((rel) => !ownPaths.has(rel) && !otherClaims.has(rel));
    if (unmanaged.length === 0) {
      return;
    }
    const counts = new Map();
    for (const rel of unmanaged) {
      const key = unmanagedGroupKey(rel);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    console.log('管理外のファイル（どのパッケージの記録にもありません。削除はしません）:');
    for (const [key, count] of [...counts.entries()].sort()) {
      console.log(`  ? ${key}${key.endsWith('/') ? ` (${count} ファイル)` : ''}`);
    }
    console.log();
  }

  function buildManifest(sourceFiles) {
    return {
      package: pkg.name,
      version: pkg.version,
      installedAt: new Date().toISOString(),
      files: sourceFiles.map((file) => ({
        path: file.relPath,
        sha256: manifestLib.sha256OfFile(file.srcPath),
      })),
    };
  }

  function readOwnManifest() {
    const result = manifestLib.readManifest(claudeDir, pkg.name, componentDirs);
    if (result.warning) {
      console.warn(`! ${result.warning}\n`);
    }
    return result.manifest;
  }

  function readOtherClaims() {
    return manifestLib.readOtherClaims(claudeDir, pkg.name, componentDirs);
  }

  function printHeader(title) {
    console.log(`\n${title}`);
    console.log(RULE_LINE);
    console.log(`ソース: ${sourceDir}`);
    console.log(`宛先:   ${claudeDir}`);
    console.log();
  }

  /** 前回の記録にあって今回配布しないファイルを片付ける。 */
  function removeStaleFiles(previous, currentPaths, otherClaims, dryRun) {
    const stale = manifestLib.findStaleEntries(previous, currentPaths)
      .filter((entry) => fs.existsSync(destPathOf(entry.path)));
    if (stale.length === 0) {
      return { removed: 0, kept: 0 };
    }
    console.log('配らなくなったファイル:');
    const result = removeRecordedFiles(stale, {
      dryRun,
      otherClaims,
      keptReason: '配布後に編集されているため残しました（不要なら手で削除してください）',
    });
    console.log();
    return result;
  }

  function install(options) {
    const { dryRun } = options;
    const mode = dryRun ? '[DRY RUN] ' : '';
    printHeader(`${mode}${pkg.name} インストール`);
    if (hooks.beforeInstall) {
      hooks.beforeInstall();
    }

    const groups = collectSourceFiles();
    const sourceFiles = groups.flatMap((group) => group.files);
    const currentPaths = sourceFiles.map((file) => file.relPath);
    const previous = readOwnManifest();
    const otherClaims = readOtherClaims();

    copyFiles(groups, dryRun);
    const staleResult = removeStaleFiles(previous, currentPaths, otherClaims, dryRun);
    if (hooks.afterInstall) {
      hooks.afterInstall(dryRun);
    }

    if (!dryRun) {
      manifestLib.writeManifest(claudeDir, buildManifest(sourceFiles));
    }
    reportUnmanagedFiles(new Set(currentPaths), otherClaims);

    console.log(RULE_LINE);
    console.log(`${mode}${sourceFiles.length} ファイルを処理しました`);
    if (staleResult.removed + staleResult.kept > 0) {
      console.log(`${mode}配らなくなったファイル: ${staleResult.removed} 件を削除、${staleResult.kept} 件を残しました`);
    }
    if (dryRun) {
      console.log('\n--dry-run なし で実行すると実際にインストールされます');
    }
  }

  /** 記録がない環境では、現在のソースにあるファイルを「内容がソースと同じなら削除」の対象にする。 */
  function uninstallTargets(manifest) {
    if (manifest) {
      return { entries: manifest.files, keptReason: '配布後に編集されているため残しました' };
    }
    console.log('記録（マニフェスト）がないため、現在のソースと内容が同じファイルだけを削除します。\n');
    const sourceFiles = collectSourceFiles().flatMap((group) => group.files);
    return {
      entries: sourceFiles.map((file) => ({ path: file.relPath, sha256: manifestLib.sha256OfFile(file.srcPath) })),
      keptReason: 'ソースと内容が異なるため残しました',
    };
  }

  function uninstall(options) {
    const { dryRun } = options;
    const mode = dryRun ? '[DRY RUN] ' : '';
    printHeader(`${mode}${pkg.name} アンインストール`);

    const manifest = readOwnManifest();
    const { entries, keptReason } = uninstallTargets(manifest);
    const result = removeRecordedFiles(entries, { dryRun, otherClaims: readOtherClaims(), keptReason });
    const extraRemoved = hooks.afterUninstall ? hooks.afterUninstall(dryRun) : 0;

    if (!dryRun && manifest) {
      manifestLib.removeManifest(claudeDir, pkg.name);
    }

    console.log(`\n${RULE_LINE}`);
    console.log(`${mode}${result.removed + extraRemoved} ファイルを削除、${result.kept} ファイルを残しました`);
    if (dryRun) {
      console.log('\n--dry-run なし で実行すると実際に削除されます');
    }
  }

  return { install, uninstall };
}

module.exports = {
  CLAUDE_DIR_ENV,
  resolveClaudeDir,
  readPackageInfo,
  createInstaller,
};

#!/usr/bin/env node
/**
 * tf-etl-env インストールスクリプト
 *
 * Usage:
 *   node scripts/install.js                        # ~/.claude/ に agents/commands/skills を同期（rules は除く）
 *   node scripts/install.js --dry-run              # プレビュー（変更なし）
 *   node scripts/install.js --uninstall            # アンインストール（--dry-run と併用可）
 *   node scripts/install.js --project <path>       # プロジェクトの CLAUDE.md に ETL セクションを追記し、.claude/rules/ にルールを配置
 *
 * 前提条件:
 *   tf-standard-env（共通コア）が先にインストールされていること。
 *   共通ルール（SOLID, git-workflow, ADR 等）は tf-standard-env から提供される。
 *
 * 配布したファイルは ~/.claude/.tfse/tf-etl-env.json に記録する（TFSE-013）。
 *   - インストール: 前回の記録にあって今回配布しないファイルを、内容が配布時と同じなら削除する。
 *     編集されていれば残して警告する。どのパッケージの記録にもないファイルは一覧表示する（削除しない）
 *   - アンインストール: 記録に載っているファイルだけを削除する
 *
 * 環境変数:
 *   TFSE_CLAUDE_DIR   インストール先を差し替える（テスト用。既定は ~/.claude）
 *
 * インストールとアンインストールの本体は scripts/lib/ にある。
 * scripts/lib/ の 2 ファイルは tf-standard-env の同名ファイルのコピーなので、ここでは編集しない。
 */

const fs = require('fs');
const path = require('path');
const { resolveClaudeDir, readPackageInfo, createInstaller } = require('./lib/global-installer');

const SOURCE_DIR = path.resolve(__dirname, '..');
const CLAUDE_DIR = resolveClaudeDir();

const COMPONENTS = [
  { src: 'agents', dest: 'agents', label: 'Agents (ETL)' },
  { src: 'commands', dest: 'commands', label: 'Commands (ETL)' },
  { src: 'skills', dest: 'skills', label: 'Skills (ETL)' },
];

function parseArgs() {
  const args = process.argv.slice(2);
  const projectIdx = args.indexOf('--project');
  return {
    dryRun: args.includes('--dry-run'),
    uninstall: args.includes('--uninstall'),
    project: projectIdx !== -1 ? args[projectIdx + 1] : null,
  };
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function checkTfseInstalled() {
  const tfseMarkers = [
    path.join(CLAUDE_DIR, 'rules', 'solid-principles.md'),
    path.join(CLAUDE_DIR, 'rules', 'git-workflow.md'),
    path.join(CLAUDE_DIR, 'agents', 'planner.md'),
  ];

  const installed = tfseMarkers.some(f => fs.existsSync(f));
  if (!installed) {
    console.warn('\n⚠ tf-standard-env（共通コア）が検出されませんでした。');
    console.warn('  先に tf-standard-env をインストールしてください:');
    console.warn('  cd tf-standard-env && npm run install:env\n');
  }
  return installed;
}

// ルールはグローバル (~/.claude/rules) ではなくプロジェクト単位 (<project>/.claude/rules) で配布する。
// ドメイン別ルールをグローバルに置くと全プロジェクトで毎回読み込まれ、指示ファイルの上限を超えるため。
const RULES_SRC = path.join(SOURCE_DIR, 'rules');
const GLOBAL_RULES_DIR = path.join(CLAUDE_DIR, 'rules');

function listRuleFiles() {
  if (!fs.existsSync(RULES_SRC)) return [];
  return fs.readdirSync(RULES_SRC).filter((f) => f.endsWith('.md'));
}

function copyRulesToProject(targetPath, dryRun) {
  const destDir = path.join(targetPath, '.claude', 'rules');
  const files = listRuleFiles();
  if (!dryRun) ensureDir(destDir);
  for (const file of files) {
    const destPath = path.join(destDir, file);
    console.log(`  ${fs.existsSync(destPath) ? '~' : '+'} .claude/rules/${file}`);
    if (!dryRun) fs.copyFileSync(path.join(RULES_SRC, file), destPath);
  }
  return files.length;
}

// 旧方式でグローバルに入ったルールを削除する。グローバル側が編集されていれば残して警告する。
function removeGlobalRules(dryRun) {
  let removed = 0;
  for (const file of listRuleFiles()) {
    const globalPath = path.join(GLOBAL_RULES_DIR, file);
    if (!fs.existsSync(globalPath)) continue;
    const same = fs.readFileSync(globalPath).equals(fs.readFileSync(path.join(RULES_SRC, file)));
    if (!same) {
      console.warn(`  ! rules/${file}: グローバル版がソースと異なるため残しました（手動で確認してください）`);
      continue;
    }
    console.log(`  - rules/${file}`);
    if (!dryRun) fs.unlinkSync(globalPath);
    removed++;
  }
  return removed;
}

const installer = createInstaller({
  sourceDir: SOURCE_DIR,
  claudeDir: CLAUDE_DIR,
  components: COMPONENTS,
  pkg: readPackageInfo(SOURCE_DIR, 'tf-etl-env'),
  hooks: {
    beforeInstall: checkTfseInstalled,
    afterInstall: (dryRun) => {
      console.log('Rules（旧方式のグローバル配置を削除。ルールは --project <path> で配置）:');
      removeGlobalRules(dryRun);
      console.log();
    },
    afterUninstall: (dryRun) => removeGlobalRules(dryRun),
  },
});

const TFSE_ETL_MARKER = '## Development Workflow（TFSE-ETL 準拠）';

const TFSE_ETL_SECTION = `
---

## Development Workflow（TFSE-ETL 準拠）

このプロジェクトには TFSE-ETL がインストールされています。
共通ルールは tf-standard-env、ETL 固有ルールは tf-etl-env から提供されます。

### ETL ワークフロー

| ステップ | コマンド | 用途 |
|---------|---------|------|
| 1. 計画 | \`/tf-plan\` | パイプライン設計を確認してから着手 |
| 2. パイプラインレビュー | \`/pipeline-review\` | アーキテクチャ + データ品質レビュー |
| 3. スキーマレビュー | \`/schema-review\` | スキーマ設計の妥当性確認 |
| 4. TDD | \`/etl-tdd\` | テストファースト（品質テスト含む） |
| 5. 品質チェック | \`/dq-check\` | データ品質ルールの生成・レビュー |
| 6. リネージ | \`/lineage\` | データフローの可視化 |

### パイプライン設計原則

- **冪等性**: すべてのパイプラインは再実行安全
- **Medallion**: Bronze → Silver → Gold のレイヤー構成
- **データ品質**: 6次元（完全性, 正確性, 一貫性, 適時性, 一意性, 有効性）

### Git Workflow

- **ブランチ戦略**: \`feature/xxx\` → PR → \`main\`
- **コミット形式**: \`feat:\`, \`fix:\`, \`refactor:\`, \`docs:\`, \`test:\`, \`chore:\`
`;

function initProject(projectPath) {
  const targetPath = path.resolve(projectPath);

  if (!fs.existsSync(targetPath)) {
    console.error(`\nエラー: プロジェクトパスが見つかりません: ${targetPath}`);
    process.exit(1);
  }

  const claudeMdPath = path.join(targetPath, 'CLAUDE.md');

  console.log(`\ntf-etl-env プロジェクト初期化`);
  console.log(`${'─'.repeat(40)}`);
  console.log(`プロジェクト: ${targetPath}`);
  console.log();

  console.log('Rules:');
  const ruleCount = copyRulesToProject(targetPath, false);
  console.log(`  ${ruleCount} ファイルを .claude/rules/ に配置\n`);
  if (fs.existsSync(claudeMdPath)) {
    const content = fs.readFileSync(claudeMdPath, 'utf8');
    if (content.includes(TFSE_ETL_MARKER)) {
      console.log(`= CLAUDE.md: TFSE-ETL セクション既存 → スキップ（冪等）`);
    } else {
      fs.appendFileSync(claudeMdPath, TFSE_ETL_SECTION, 'utf8');
      console.log(`+ CLAUDE.md: TFSE-ETL セクションを追記`);
    }
  } else {
    fs.writeFileSync(claudeMdPath, `# CLAUDE.md\n${TFSE_ETL_SECTION}`, 'utf8');
    console.log(`+ CLAUDE.md: TFSE-ETL テンプレートで新規作成`);
  }

  console.log();
  console.log(`${'─'.repeat(40)}`);
  console.log(`完了！次のセッションから /pipeline-review, /etl-tdd 等が使えます。`);
}

// Main
const options = parseArgs();

if (options.uninstall) {
  installer.uninstall(options);
} else if (options.project) {
  initProject(options.project);
} else {
  installer.install(options);
}

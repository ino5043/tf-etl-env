/**
 * Tests for scripts/install.js (tf-etl-env)
 *
 * Run with: node tests/install-global.test.js
 *
 * 一時フォルダに「偽のリポジトリ」と「偽の ~/.claude/」を作り、install.js を子プロセスで実行する。
 * 宛先は環境変数 TFSE_CLAUDE_DIR で差し替えるので、実環境の ~/.claude/ には触れない。
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PACKAGE_NAME = 'tf-etl-env';
const CORE_PACKAGE = 'tf-standard-env';
const UNMANAGED_HEADING = '管理外のファイル';
const CORE_MISSING_WARNING = '共通コア）が検出されませんでした';

function writeFile(root, relPath, content) {
  const full = path.join(root, ...relPath.split('/'));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function exists(root, relPath) {
  return fs.existsSync(path.join(root, ...relPath.split('/')));
}

function read(root, relPath) {
  return fs.readFileSync(path.join(root, ...relPath.split('/')), 'utf8');
}

function sha256(text) {
  return crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
}

/** 偽のリポジトリ: 本物の install.js とライブラリ + 小さなコンポーネント一式 */
function makeFakeRepo(base) {
  const repo = path.join(base, 'repo');
  fs.mkdirSync(path.join(repo, 'scripts', 'lib'), { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'scripts', 'install.js'), path.join(repo, 'scripts', 'install.js'));
  for (const file of fs.readdirSync(path.join(REPO_ROOT, 'scripts', 'lib'))) {
    fs.copyFileSync(path.join(REPO_ROOT, 'scripts', 'lib', file), path.join(repo, 'scripts', 'lib', file));
  }
  writeFile(repo, 'package.json', JSON.stringify({ name: PACKAGE_NAME, version: '9.9.9' }));
  writeFile(repo, 'agents/domain-agent.md', 'domain agent\n');
  writeFile(repo, 'agents/old-agent.md', 'old agent\n');
  writeFile(repo, 'commands/domain-command.md', 'domain command\n');
  writeFile(repo, 'skills/domain-skill/SKILL.md', 'domain skill\n');
  writeFile(repo, 'rules/domain-rule.md', 'domain rule\n');
  return repo;
}

function withSandbox(fn) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tfse-domain-install-'));
  try {
    const repo = makeFakeRepo(base);
    const claudeDir = path.join(base, 'claude-home');
    fs.mkdirSync(claudeDir, { recursive: true });
    fn({ base, repo, claudeDir });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

/**
 * 安全装置: 宛先の差し替えに対応していない install.js を実行すると、実環境の ~/.claude/ を
 * 書き換えてしまう。対応を確認できなければ、子プロセスを起動しない。
 */
function assertTargetOverrideSupported() {
  const libPath = path.join(REPO_ROOT, 'scripts', 'lib', 'global-installer.js');
  const lib = fs.existsSync(libPath) ? fs.readFileSync(libPath, 'utf8') : '';
  const source = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'install.js'), 'utf8');
  const supported = lib.includes('process.env[CLAUDE_DIR_ENV]') && lib.includes("'TFSE_CLAUDE_DIR'")
    && source.includes('resolveClaudeDir()');
  if (!supported) {
    throw new Error('scripts/install.js が TFSE_CLAUDE_DIR に対応していないため、実行を中止しました');
  }
}

function run(repo, claudeDir, args = []) {
  assertTargetOverrideSupported();
  // 二重の安全装置: ホームディレクトリもサンドボックスに向ける
  const sandboxHome = path.dirname(claudeDir);
  const result = spawnSync(process.execPath, [path.join(repo, 'scripts', 'install.js'), ...args], {
    encoding: 'utf8',
    env: { ...process.env, TFSE_CLAUDE_DIR: claudeDir, HOME: sandboxHome, USERPROFILE: sandboxHome },
  });
  return { status: result.status, output: `${result.stdout || ''}${result.stderr || ''}` };
}

function manifestPath(claudeDir, pkg = PACKAGE_NAME) {
  return path.join(claudeDir, '.tfse', `${pkg}.json`);
}

function readManifest(claudeDir) {
  return JSON.parse(fs.readFileSync(manifestPath(claudeDir), 'utf8'));
}

/** 共通コアがインストール済みの状態を作る（ファイルと記録）。 */
function installFakeCore(claudeDir, extraFiles = []) {
  const files = [
    { path: 'agents/planner.md', content: 'planner\n' },
    { path: 'rules/solid-principles.md', content: 'solid\n' },
    ...extraFiles,
  ];
  for (const file of files) {
    writeFile(claudeDir, file.path, file.content);
  }
  fs.mkdirSync(path.join(claudeDir, '.tfse'), { recursive: true });
  fs.writeFileSync(
    manifestPath(claudeDir, CORE_PACKAGE),
    JSON.stringify({
      package: CORE_PACKAGE,
      version: '2.0.0',
      installedAt: new Date().toISOString(),
      files: files.map((file) => ({ path: file.path, sha256: sha256(file.content) })),
    }),
    'utf8'
  );
}

function removeFromRepo(repo, relPath) {
  fs.rmSync(path.join(repo, ...relPath.split('/')), { recursive: true, force: true });
}

function snapshot(dir) {
  const entries = [];
  const walk = (current) => {
    for (const name of fs.readdirSync(current).sort()) {
      const full = path.join(current, name);
      if (fs.statSync(full).isDirectory()) {
        entries.push(`${path.relative(dir, full)}/`);
        walk(full);
      } else {
        entries.push(`${path.relative(dir, full)}:${fs.readFileSync(full, 'utf8')}`);
      }
    }
  };
  walk(dir);
  return entries.join('\n');
}

const TESTS = [];
function define(group, name, fn) {
  TESTS.push({ group, name, fn });
}

// ---------------------------------------------------------------- install

define('Install', 'copies agents, commands and skills', () => {
  withSandbox(({ repo, claudeDir }) => {
    const result = run(repo, claudeDir);
    assert.strictEqual(result.status, 0, result.output);
    assert.strictEqual(read(claudeDir, 'agents/domain-agent.md'), 'domain agent\n');
    assert.strictEqual(read(claudeDir, 'commands/domain-command.md'), 'domain command\n');
    assert.strictEqual(read(claudeDir, 'skills/domain-skill/SKILL.md'), 'domain skill\n');
  });
});

define('Install', 'does not place rules in the global directory', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    assert.ok(!exists(claudeDir, 'rules/domain-rule.md'), 'rules are distributed per project only');
  });
});

define('Install', 'writes a manifest under its own package name', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    const manifest = readManifest(claudeDir);
    assert.strictEqual(manifest.package, PACKAGE_NAME);
    assert.strictEqual(manifest.version, '9.9.9');
    assert.deepStrictEqual(manifest.files.map((f) => f.path).sort(), [
      'agents/domain-agent.md',
      'agents/old-agent.md',
      'commands/domain-command.md',
      'skills/domain-skill/SKILL.md',
    ]);
    const agent = manifest.files.find((f) => f.path === 'agents/domain-agent.md');
    assert.strictEqual(agent.sha256, sha256('domain agent\n'));
  });
});

define('Install', '--dry-run changes nothing', () => {
  withSandbox(({ repo, claudeDir }) => {
    const result = run(repo, claudeDir, ['--dry-run']);
    assert.strictEqual(result.status, 0, result.output);
    assert.strictEqual(snapshot(claudeDir), '');
  });
});

define('Install', 'warns when the common core is not installed', () => {
  withSandbox(({ repo, claudeDir }) => {
    const result = run(repo, claudeDir);
    assert.ok(result.output.includes(CORE_MISSING_WARNING), result.output);
  });
});

define('Install', 'does not warn when the common core is installed', () => {
  withSandbox(({ repo, claudeDir }) => {
    installFakeCore(claudeDir);
    const result = run(repo, claudeDir);
    assert.ok(!result.output.includes(CORE_MISSING_WARNING), result.output);
  });
});

define('Install', 'first run without a manifest never deletes existing files', () => {
  withSandbox(({ repo, claudeDir }) => {
    writeFile(claudeDir, 'agents/leftover.md', 'from an older version\n');
    run(repo, claudeDir);
    assert.ok(exists(claudeDir, 'agents/leftover.md'));
  });
});

// ---------------------------------------------------------------- with the common core

define('With the common core', 'leaves the core files and manifest untouched', () => {
  withSandbox(({ repo, claudeDir }) => {
    installFakeCore(claudeDir);
    const coreManifest = fs.readFileSync(manifestPath(claudeDir, CORE_PACKAGE), 'utf8');
    run(repo, claudeDir);
    assert.strictEqual(read(claudeDir, 'agents/planner.md'), 'planner\n');
    assert.strictEqual(read(claudeDir, 'rules/solid-principles.md'), 'solid\n');
    assert.strictEqual(fs.readFileSync(manifestPath(claudeDir, CORE_PACKAGE), 'utf8'), coreManifest);
  });
});

define('With the common core', 'does not list the core files as unmanaged', () => {
  withSandbox(({ repo, claudeDir }) => {
    installFakeCore(claudeDir);
    const result = run(repo, claudeDir);
    assert.ok(!result.output.includes(UNMANAGED_HEADING), result.output);
  });
});

define('With the common core', 'lists files no package owns and leaves them alone', () => {
  withSandbox(({ repo, claudeDir }) => {
    installFakeCore(claudeDir);
    writeFile(claudeDir, 'agents/my-own-agent.md', 'mine\n');
    const result = run(repo, claudeDir);
    assert.ok(result.output.includes(UNMANAGED_HEADING), result.output);
    assert.ok(result.output.includes('agents/my-own-agent.md'), result.output);
    assert.strictEqual(read(claudeDir, 'agents/my-own-agent.md'), 'mine\n');
  });
});

// ---------------------------------------------------------------- stale files

define('Stale files', 'removes a file that is no longer distributed and unchanged', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    removeFromRepo(repo, 'agents/old-agent.md');

    const result = run(repo, claudeDir);
    assert.strictEqual(result.status, 0, result.output);
    assert.ok(!exists(claudeDir, 'agents/old-agent.md'), 'stale file must be removed');
    assert.ok(exists(claudeDir, 'agents/domain-agent.md'), 'current file must stay');
    assert.ok(!readManifest(claudeDir).files.some((f) => f.path === 'agents/old-agent.md'));
  });
});

define('Stale files', 'removes the directory left empty by a removed skill', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    removeFromRepo(repo, 'skills/domain-skill');
    run(repo, claudeDir);
    assert.ok(!exists(claudeDir, 'skills/domain-skill'));
  });
});

define('Stale files', 'keeps a stale file the user edited and warns about it', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    writeFile(claudeDir, 'agents/old-agent.md', 'edited by the user\n');
    removeFromRepo(repo, 'agents/old-agent.md');

    const result = run(repo, claudeDir);
    assert.strictEqual(read(claudeDir, 'agents/old-agent.md'), 'edited by the user\n');
    assert.ok(result.output.includes('編集されている'), result.output);
  });
});

define('Stale files', 'keeps a stale file that the common core also distributes', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    installFakeCore(claudeDir, [{ path: 'agents/old-agent.md', content: 'old agent\n' }]);
    removeFromRepo(repo, 'agents/old-agent.md');

    run(repo, claudeDir);
    assert.ok(exists(claudeDir, 'agents/old-agent.md'), 'file owned by the core must stay');
  });
});

define('Stale files', '--dry-run reports the removal but changes nothing', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    const before = snapshot(claudeDir);
    removeFromRepo(repo, 'agents/old-agent.md');

    const result = run(repo, claudeDir, ['--dry-run']);
    assert.ok(result.output.includes('agents/old-agent.md'), result.output);
    assert.strictEqual(snapshot(claudeDir), before);
  });
});

// ---------------------------------------------------------------- legacy global rules

define('Legacy global rules', 'removes a global rule identical to the source', () => {
  withSandbox(({ repo, claudeDir }) => {
    writeFile(claudeDir, 'rules/domain-rule.md', 'domain rule\n');
    run(repo, claudeDir);
    assert.ok(!exists(claudeDir, 'rules/domain-rule.md'));
  });
});

define('Legacy global rules', 'keeps an edited global rule and warns about it', () => {
  withSandbox(({ repo, claudeDir }) => {
    writeFile(claudeDir, 'rules/domain-rule.md', 'edited by the user\n');
    const result = run(repo, claudeDir);
    assert.strictEqual(read(claudeDir, 'rules/domain-rule.md'), 'edited by the user\n');
    assert.ok(result.output.includes('rules/domain-rule.md'), result.output);
  });
});

define('Legacy global rules', '--dry-run keeps the global rule', () => {
  withSandbox(({ repo, claudeDir }) => {
    writeFile(claudeDir, 'rules/domain-rule.md', 'domain rule\n');
    run(repo, claudeDir, ['--dry-run']);
    assert.ok(exists(claudeDir, 'rules/domain-rule.md'));
  });
});

// ---------------------------------------------------------------- uninstall

define('Uninstall', 'removes its own files and leaves the common core', () => {
  withSandbox(({ repo, claudeDir }) => {
    installFakeCore(claudeDir);
    run(repo, claudeDir);
    writeFile(claudeDir, 'agents/my-own-agent.md', 'mine\n');

    const result = run(repo, claudeDir, ['--uninstall']);
    assert.strictEqual(result.status, 0, result.output);
    assert.ok(!exists(claudeDir, 'agents/domain-agent.md'));
    assert.ok(!exists(claudeDir, 'commands/domain-command.md'));
    assert.ok(!exists(claudeDir, 'skills/domain-skill'), 'emptied skill directory must be removed');
    assert.strictEqual(read(claudeDir, 'agents/planner.md'), 'planner\n');
    assert.strictEqual(read(claudeDir, 'rules/solid-principles.md'), 'solid\n');
    assert.strictEqual(read(claudeDir, 'agents/my-own-agent.md'), 'mine\n');
    assert.ok(!fs.existsSync(manifestPath(claudeDir)), 'own manifest must be removed');
    assert.ok(fs.existsSync(manifestPath(claudeDir, CORE_PACKAGE)), 'core manifest must stay');
  });
});

define('Uninstall', 'keeps a file the user edited and warns about it', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    writeFile(claudeDir, 'agents/domain-agent.md', 'edited by the user\n');

    const result = run(repo, claudeDir, ['--uninstall']);
    assert.strictEqual(read(claudeDir, 'agents/domain-agent.md'), 'edited by the user\n');
    assert.ok(result.output.includes('編集されている'), result.output);
  });
});

define('Uninstall', 'without a manifest removes only files identical to the source', () => {
  withSandbox(({ repo, claudeDir }) => {
    writeFile(claudeDir, 'agents/domain-agent.md', 'domain agent\n');
    writeFile(claudeDir, 'commands/domain-command.md', 'locally changed\n');

    const result = run(repo, claudeDir, ['--uninstall']);
    assert.strictEqual(result.status, 0, result.output);
    assert.ok(!exists(claudeDir, 'agents/domain-agent.md'), 'identical file must be removed');
    assert.strictEqual(read(claudeDir, 'commands/domain-command.md'), 'locally changed\n');
  });
});

define('Uninstall', 'also removes a legacy global rule identical to the source', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    writeFile(claudeDir, 'rules/domain-rule.md', 'domain rule\n');
    run(repo, claudeDir, ['--uninstall']);
    assert.ok(!exists(claudeDir, 'rules/domain-rule.md'));
  });
});

define('Uninstall', '--dry-run changes nothing', () => {
  withSandbox(({ repo, claudeDir }) => {
    run(repo, claudeDir);
    writeFile(claudeDir, 'rules/domain-rule.md', 'domain rule\n');
    const before = snapshot(claudeDir);

    const result = run(repo, claudeDir, ['--uninstall', '--dry-run']);
    assert.strictEqual(result.status, 0, result.output);
    assert.ok(result.output.includes('agents/domain-agent.md'), result.output);
    assert.strictEqual(snapshot(claudeDir), before);
  });
});

// ---------------------------------------------------------------- --project

define('Project', 'places rules in the project and adds the section to CLAUDE.md', () => {
  withSandbox(({ base, repo, claudeDir }) => {
    const project = path.join(base, 'project');
    fs.mkdirSync(project);

    const result = run(repo, claudeDir, ['--project', project]);
    assert.strictEqual(result.status, 0, result.output);
    assert.strictEqual(read(project, '.claude/rules/domain-rule.md'), 'domain rule\n');
    assert.ok(read(project, 'CLAUDE.md').includes('## Development Workflow（TFSE-'), 'section must be added');
    assert.strictEqual(snapshot(claudeDir), '', '--project must not touch the global directory');
  });
});

define('Project', 'does not add the section twice', () => {
  withSandbox(({ base, repo, claudeDir }) => {
    const project = path.join(base, 'project');
    fs.mkdirSync(project);
    run(repo, claudeDir, ['--project', project]);
    const first = read(project, 'CLAUDE.md');
    run(repo, claudeDir, ['--project', project]);
    assert.strictEqual(read(project, 'CLAUDE.md'), first);
  });
});

// ---------------------------------------------------------------- runner

function runTests() {
  console.log(`\n=== Testing install.js (${PACKAGE_NAME}) ===`);

  let passed = 0;
  let failed = 0;
  let currentGroup = null;

  for (const { group, name, fn } of TESTS) {
    if (group !== currentGroup) {
      console.log(`\n${group}:`);
      currentGroup = group;
    }
    try {
      fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ✗ ${name}`);
      console.log(`    Error: ${err.message}`);
      failed++;
    }
  }

  console.log('\n=== Test Results ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total:  ${passed + failed}\n`);

  process.exit(failed > 0 ? 1 : 0);
}

runTests();

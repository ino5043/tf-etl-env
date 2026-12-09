# CLAUDE.md — tf-etl-env

## Project Overview

ETL/連携基盤開発向けの Claude Code 標準環境パッケージ。
tf-standard-env（共通コア）の上に、ETL 固有のエージェント・ルール・スキル・コマンドを追加する。

## Prerequisites

- tf-standard-env >= 2.0.0 がインストール済みであること

## Install

```bash
# 共通コアが未インストールの場合
cd ../10_tf-standard-env && npm run install:env

# ETL パッケージをインストール（agents / commands / skills を ~/.claude/ に配置）
npm run install:env

# プロジェクトに CLAUDE.md を初期化し、ルールを <project>/.claude/rules/ に配置
npm run install:env -- --project /path/to/etl-project
```

> **ルールはプロジェクト単位で配布します**（TFSE-009）。
> `npm run install:env` だけでは領域ルールは読み込まれません。対象プロジェクトごとに `--project` を実行してください。
> 旧方式で `~/.claude/rules/` に入った領域ルールは、`npm run install:env` 実行時に自動で削除されます。

インストーラは、配布したファイルを `~/.claude/.tfse/tf-etl-env.json` に記録します（TFSE-013）。

- このパッケージが配らなくなったファイルは、次のインストールで `~/.claude/` からも削除されます。自分で編集したファイルは削除されず、警告が表示されます。
- `npm run install:env -- --uninstall` は、記録に載っているファイルだけを削除します。共通コアやほかのパッケージのファイルは残ります。`--dry-run` を付けると、削除されるファイルの確認だけを行います。
- `scripts/lib/` の 2 ファイルは、tf-standard-env の同名ファイルのコピーです。直すときは tf-standard-env 側を直してからコピーし直します。
- インストーラのテストは `npm test` で実行します。一時フォルダを使うので、実際の `~/.claude/` は変更しません。

## Components

| カテゴリ | 数 | 内容 |
|---------|---|------|
| Agents | 6 | pipeline-architect, data-quality-reviewer, schema-designer, sla-validator, etl-tdd-guide, spark-optimizer |
| Rules | 10 | pipeline-patterns, data-quality, schema-evolution, idempotency-patterns, lineage, partitioning, medallion-architecture, etl-testing, etl-security, sla-management |
| Skills | 17 | pipeline-scaffold, data-contract, migration-plan, test-data-generator, spark-tuning, incident-runbook, data-profiling, etl-pipeline-patterns, etl-data-quality, etl-schema-evolution, etl-idempotency, etl-lineage, etl-partitioning, etl-medallion, etl-testing-patterns, etl-security-patterns, etl-sla-management |
| Commands | 5 | /pipeline-review, /dq-check, /schema-review, /etl-tdd, /lineage |

ルールはプロジェクトの全セッションで常時読み込まれるため、原則・基準・チェックリストに絞っています（TFSE-014）。コード例は、対応するスキルの `examples.md` にあります。ルールの冒頭に、その場所が書かれています。

| ルール | コード例のあるスキル |
|--------|---------------------|
| pipeline-patterns | etl-pipeline-patterns |
| data-quality | etl-data-quality |
| schema-evolution | etl-schema-evolution |
| idempotency-patterns | etl-idempotency |
| lineage | etl-lineage |
| partitioning | etl-partitioning |
| medallion-architecture | etl-medallion |
| etl-testing | etl-testing-patterns |
| etl-security | etl-security-patterns |
| sla-management | etl-sla-management |

ルールが指すコード例は `~/.claude/skills/` にあるため、`--project` だけでなく、`npm run install:env`（グローバル）も実行してください。

## Key Principles

1. **冪等性**: すべてのパイプラインは再実行安全に設計する
2. **Medallion Architecture**: Bronze → Silver → Gold のレイヤー構成
3. **データ品質 6次元**: 完全性, 正確性, 一貫性, 適時性, 一意性, 有効性
4. **テストファースト**: データ品質テスト → 変換テスト → 統合テスト

## このリポジトリで作業するときに読み込む ETL ルール

このリポジトリ（デモ `demo/manufacturing-iot/` を含む）で作業するときは、次の ETL ルールを読み込む。
共通ルール（約 7.7 万字）と ETL ルール全 10 個（当時約 12.3 万字）を合わせると指示ファイルの上限（15 万字）を超えるため、
Fabric / パイプライン開発に直結する 5 つだけを常時読み込む（TFSE-009 補足）。
ETL ルールは TFSE-014 で全 10 個・約 6.2 万字に軽量化したが、この読み込み方は変えていない。

@rules/pipeline-patterns.md
@rules/medallion-architecture.md
@rules/idempotency-patterns.md
@rules/data-quality.md
@rules/etl-testing.md

次の 5 つは常時は読み込まない。該当する作業のときに、ファイルを直接参照するか専用のエージェント・コマンドを使う。

| ルール | 使う場面 | 対応するエージェント・コマンド |
|--------|---------|------------------------------|
| `rules/sla-management.md` | SLA・監視・アラート設計 | sla-validator |
| `rules/etl-security.md` | マスキング・アクセス制御・監査ログ | security-reviewer |
| `rules/lineage.md` | リネージ・メタデータ管理 | /lineage |
| `rules/schema-evolution.md` | スキーマ変更・SCD | schema-designer, /schema-review |
| `rules/partitioning.md` | パーティション・ファイル形式 | spark-optimizer |

## Architecture

共通コア（tf-standard-env）から継承:
- SOLID, OOP, DDD 基本概念
- git-workflow, ADR, tradeoffs
- error-handling, security, observability, reliability

ETL 固有で追加:
- Medallion Architecture
- データ品質管理
- スキーマ進化戦略
- Spark 最適化
- SLA 管理

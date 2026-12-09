---
name: etl-schema-evolution
description: Schema evolution examples - forward and backward compatibility, staged column deprecation, SCD Type 1/2/3 with MERGE and PySpark, Delta Lake mergeSchema and overwriteSchema, Iceberg ALTER TABLE, migration ticket template and time travel rollback. Use when changing table schemas or implementing dimension tables.
---

# ETL スキーマ進化

スキーマ変更と SCD のコード例。

常時読み込まれるルール `.claude/rules/schema-evolution.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/schema-evolution.md` の互換性マトリクス、破壊的変更の対処法、SCD の比較を確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 変更の計画書を作るときは `migration-plan` スキル、レビューには `/schema-review` を併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | 前方互換・後方互換と互換性マトリクス |
| 2 | 破壊的変更の分類、段階的廃止（Phase 1〜3）の SQL |
| 3 | SCD Type 1 / 2 / 3 の比較と実装（MERGE、PySpark） |
| 4 | Delta Lake の `mergeSchema` / `overwriteSchema` |
| 5 | Apache Iceberg の ALTER TABLE |
| 6 | マイグレーション手順のテンプレート、タイムトラベルによるロールバック |

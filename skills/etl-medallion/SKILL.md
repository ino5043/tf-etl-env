---
name: etl-medallion
description: Medallion architecture examples for Lakehouse - Bronze ingestion with metadata columns, Silver cleansing, deduplication and quality gates, Gold aggregation and ML feature tables, layer data flow diagram, naming conventions and per-layer tests. Use when implementing or reviewing Bronze/Silver/Gold pipelines.
---

# Medallion アーキテクチャ

Bronze / Silver / Gold 各レイヤーの実装とテストのコード例。

常時読み込まれるルール `.claude/rules/medallion-architecture.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/medallion-architecture.md` のレイヤーの責務、命名規約、テスト戦略を確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. パイプラインのひな形を作るときは `pipeline-scaffold` スキルを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | 各レイヤーの責務と品質基準の表 |
| 2 | Bronze: メタデータカラムを付与する取り込み処理 |
| 3 | Silver: 型変換、NULL 処理、重複排除、標準化、品質検証、冪等な書き込み |
| 4 | Gold: 日次売上サマリー、ML Feature Store の特徴量テーブル |
| 5 | レイヤー間のデータフロー（Mermaid） |
| 6 | 命名規約（テーブル名、カラム名、予約されたメタカラム） |
| 7 | レイヤー別のテスト（件数一致、品質、集計の整合性） |

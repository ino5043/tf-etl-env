---
name: etl-data-quality
description: Data quality implementation examples for ETL - PySpark and SQL checks for the six quality dimensions (completeness, accuracy, consistency, timeliness, uniqueness, validity), Great Expectations suites and weighted quality scoring. Use when implementing or reviewing data quality checks.
---

# ETL データ品質

品質の 6 次元に基づく検証と品質スコアリングのコード例。

常時読み込まれるルール `.claude/rules/data-quality.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/data-quality.md` の 6 次元の表、品質スコアの閾値、チェックリストを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 品質ルールの定義ファイルを生成するときは `/dq-check`、データの傾向を調べるときは `data-profiling` スキルを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | 完全性: NOT NULL / NaN チェック、レコード件数比較 |
| 2 | 正確性: 範囲チェック、マスタ照合 |
| 3 | 一貫性: フィールド間のクロスバリデーション、参照整合性の SQL |
| 4 | 適時性: SLA チェック、データ鮮度チェック |
| 5 | 一意性: 主キー重複チェック、ファジーマッチ重複検出 |
| 6 | 有効性: 正規表現チェック、Enum 値チェック |
| 7 | Great Expectations の Expectation Suite 定義 |
| 8 | 品質スコアリング（加重平均とグレード） |

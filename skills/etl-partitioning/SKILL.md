---
name: etl-partitioning
description: Partitioning and file layout examples - partition key selection, partition count calculation, AQE settings, date and hash partitioning, file format comparison, small file compaction with OPTIMIZE and auto-optimize, coalesce, Z-order and Liquid Clustering. Use when designing table layout or tuning write performance.
---

# ETL パーティション戦略

データの物理配置とファイルフォーマットのコード例。

常時読み込まれるルール `.claude/rules/partitioning.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/partitioning.md` の選定フロー、ファイルサイズの目安、チェックリストを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. Spark ジョブ全体の性能調査には `spark-tuning` スキルを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | パーティションキーの選定基準、選定フロー、複合パーティションの BAD / GOOD |
| 2 | ファイルサイズの目安、パーティション数の計算、AQE の設定 |
| 3 | 日付パーティションとハッシュパーティションの比較と実装 |
| 4 | ファイルフォーマットの比較と選択フロー |
| 5 | Small File Problem の原因と対策（OPTIMIZE、Auto-optimize、coalesce） |
| 6 | Z-order と Liquid Clustering の SQL と比較 |

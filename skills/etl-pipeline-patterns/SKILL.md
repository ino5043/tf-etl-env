---
name: etl-pipeline-patterns
description: ETL/ELT pipeline pattern examples - ETL vs ELT selection, log-based CDC with Debezium and Kafka, timestamp high-watermark incremental extraction, snapshot comparison CDC, incremental vs full load, micro-batch with Structured Streaming, and Chain/Fan-out/Fan-in composition. Use when designing or implementing data ingestion and pipeline structure.
---

# ETL/ELT パイプラインパターン

データ取り込み方式とパイプライン合成のコード例。

常時読み込まれるルール `.claude/rules/pipeline-patterns.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/pipeline-patterns.md` の判断フロー（ETL / ELT、増分 / フルロード）と比較表を確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 書き込みの冪等性は `etl-idempotency` スキル、ひな形の生成は `pipeline-scaffold` スキルを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | ETL と ELT の比較、選択の判断フロー |
| 2 | CDC: ログベース（Debezium + Kafka）、タイムスタンプ（ハイウォーターマーク）、スナップショット比較と比較表 |
| 3 | 増分ロードとフルロードの比較、判断基準 |
| 4 | マイクロバッチ（Structured Streaming の `trigger`） |
| 5 | パイプライン合成（Chain / Fan-out / Fan-in）と選択基準 |

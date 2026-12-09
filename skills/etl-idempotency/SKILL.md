---
name: etl-idempotency
description: Idempotent ETL write examples - partition overwrite with replaceWhere, Delta MERGE/UPSERT with soft delete, checkpoint and restart, idempotency keys, execution log tables, and BAD/GOOD anti-pattern comparisons. Use when implementing or reviewing pipeline writes or rerun safety.
---

# ETL 冪等性パターン

同じ処理を何度実行しても結果が変わらない書き込みのコード例。

常時読み込まれるルール `.claude/rules/idempotency-patterns.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。冪等性の 3 層モデル（いつ・なぜ・どの層で守るか）は、共通コアの `~/.claude/rules/reliability.md` にある。

## 使い方

1. まず `.claude/rules/idempotency-patterns.md` のパターン選択の判断フローとアンチパターンを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 長時間処理では、選んだパターンにチェックポイント（節 3）を併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 基本原則 | 冪等性の定義と、無い場合に起きる問題 |
| 1 | パーティション上書き（PySpark の `replaceWhere`、SQL の DELETE + INSERT）と適用条件 |
| 2 | MERGE / UPSERT（PySpark、SQL、論理削除を含む MERGE） |
| 3 | チェックポイント + リスタート、Structured Streaming のチェックポイント |
| 4 | 冪等キー（SHA-256 のキー付与と `left_anti` による重複排除） |
| 5 | トランザクションログ（実行ログテーブルと処理済み判定） |
| 6 | パターン比較表と選択の判断フロー |
| 7 | アンチパターン（append のみ、非トランザクションの DELETE + INSERT、外部状態への依存）の BAD / GOOD |

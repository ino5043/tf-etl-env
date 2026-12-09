---
name: etl-lineage
description: Data lineage and metadata examples - table, column and value-level lineage definitions, YAML lineage files, SQL parsing with sqlglot, impact analysis graphs, Delta TBLPROPERTIES and column comments, Unity Catalog tags, Purview REST API and Mermaid lineage diagrams. Use when recording, collecting or visualizing lineage and metadata.
---

# ETL リネージ・メタデータ管理

データの出自と変換の流れを記録し、影響分析に使うためのコード例。

常時読み込まれるルール `.claude/rules/lineage.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/lineage.md` のリネージの 3 レベル、メタデータの必須項目、チェックリストを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. リネージ図をまとめて生成するときは `/lineage` コマンドを使う

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | テーブル / カラム / 値レベルのリネージ定義（dataclass、値レベルのリネージ列の付与） |
| 2 | 記録方法の比較、YAML によるリネージ定義、sqlglot による SQL パース |
| 3 | 影響分析（下流・上流を再帰的にたどるリネージグラフ） |
| 4 | テーブル / カラムのメタデータ項目と、TBLPROPERTIES・カラムコメントへの記録 |
| 5 | Unity Catalog のタグ、Purview REST API へのリネージ登録 |
| 6 | Mermaid によるテーブルレベル / カラムレベルのリネージ図 |

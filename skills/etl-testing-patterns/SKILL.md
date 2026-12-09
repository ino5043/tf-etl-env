---
name: etl-testing-patterns
description: ETL test code examples - pytest SparkSession fixtures, DataFrame comparison helpers, unit tests for PySpark transforms, Great Expectations quality tests, integration tests with idempotency checks, performance tests, Faker and sampling test data, and pytest configuration with JUnit and HTML reports. Use when writing or reviewing ETL tests.
---

# ETL テスト パターン

テストピラミッドの各レベルのテストコード例。

常時読み込まれるルール `.claude/rules/etl-testing.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/etl-testing.md` のテストピラミッドの比率、レベルごとの必須事項、チェックリストを確認する
2. テストを書く・レビューするときに、同じフォルダの `examples.md` から該当する節を読む
3. テスト駆動で進めるときは `/etl-tdd` と `etl-tdd-guide` エージェント、テストデータの生成には `test-data-generator` スキルを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | ETL テストピラミッドとレベルごとの比率 |
| 2 | Unit Test: SparkSession のフィクスチャ、DataFrame の比較ヘルパー、変換関数のテスト |
| 3 | Data Quality Test: Great Expectations のスイート |
| 4 | Integration Test: 件数、冪等性、出力品質のテスト |
| 5 | Performance Test: 100 万件の変換の所要時間 |
| 6 | テストデータ管理（Faker、本番データのサンプリング） |
| 7 | pytest 設定とテスト実行コマンド |

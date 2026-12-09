# ETL テスト戦略

ETL パイプラインの品質を保証するためのテスト戦略。テストピラミッドに基づき、Unit テストから E2E テストまでの各レベルのテスト方法を定義する。

実装例（SparkSession のフィクスチャ、DataFrame の比較ヘルパー、変換関数の Unit Test、Great Expectations の品質テスト、Integration / Performance Test、Faker とサンプリングによるテストデータ生成、pytest 設定）は `~/.claude/skills/etl-testing-patterns/examples.md` にある。ETL のテストを書く・レビューするときに読む。

---

## 1. ETL テストピラミッド

| テストレベル | テスト数 | 実行速度 | 対象 |
|------------|---------|---------|------|
| Unit Test | 多い (60%) | 高速 (秒) | 個別の変換関数 |
| Data Quality Test | 中程度 (20%) | 中速 (分) | データの品質ルール |
| Integration Test | 中程度 (15%) | 中速 (分) | パイプライン単位 |
| E2E Test | 少ない (5%) | 低速 (分〜時) | Bronze→Silver→Gold 全体 |

---

## 2. テストレベルごとの必須事項

| レベル | 必須事項 |
|--------|---------|
| Unit Test | pytest + PySpark で書く。SparkSession はセッションスコープのフィクスチャで共有し、`local[2]`・`spark.sql.shuffle.partitions=2` など小さな設定にする。Delta Lake の拡張を有効にする。テストデータのフィクスチャは関数スコープにする。各変換関数について、NULL の除外、型変換、標準化、計算値、カラムの削除、分類の境界値を検証する |
| DataFrame の比較 | 比較ヘルパーで、スキーマ・行数・各行の値をこの順に検証する。行の順序に依存しないよう、必要に応じて並べ替えてから比較する |
| Data Quality Test | Great Expectations の Expectation Suite（NOT NULL、一意性、範囲、Enum、レコード件数）をテストから実行し、`success` を検証する |
| Integration Test | 一時フォルダに Bronze のテストデータ（重複を含む）を作ってパイプラインを実行し、重複排除後の件数、冪等性（2 回実行して件数が同じ）、出力の NULL と型を検証する |
| Performance Test | 大規模データで所要時間の上限を検証する。目安は 100 万件の変換が 60 秒以内 |

---

## 3. テストデータ管理

| 方法 | 必須事項 |
|------|---------|
| Faker による生成 | 固定シード（`Faker.seed(42)`、`random.seed(42)`）で再現可能にする。日本語のデータは `Faker("ja_JP")` |
| 本番データのサンプリング | 固定シードで抽出する（既定は 1%、`seed=42`） |

---

## 4. pytest 設定

| 項目 | 設定 |
|------|------|
| 出力 | `--junitxml=test-results/junit.xml`、`--html=test-results/report.html --self-contained-html` |
| 実行オプション | `-v --tb=short -x`（最初の失敗で停止） |
| マーカー | `unit`、`integration`、`e2e`、`performance` を定義し、`pytest -m <marker>` でレベルごとに実行する |
| カバレッジ | `--cov-report=html:test-results/coverage-html --cov-report=xml:test-results/coverage.xml` |
| Performance テスト | `--timeout=300` を付けて実行する |

---

## チェックリスト

### テスト設計時
- [ ] テストピラミッドの比率（Unit 60%, DQ 20%, Integration 15%, E2E 5%）を意識しているか
- [ ] SparkSession のフィクスチャをセッションスコープで定義したか
- [ ] テストデータは固定シードで再現可能か

### Unit テスト
- [ ] 各変換関数に対してテストを書いたか
- [ ] 正常系・異常系・境界値のテストケースがあるか
- [ ] DataFrame の比較ヘルパーを活用しているか

### Integration テスト
- [ ] パイプライン単位のテストがあるか
- [ ] 冪等性テスト（2回実行で同一結果）を実施したか
- [ ] データ品質テスト（Great Expectations）を組み込んだか

### CI/CD 連携
- [ ] JUnit XML レポートが出力される設定か
- [ ] カバレッジレポートが生成される設定か
- [ ] テスト結果を Artifact として保存する CI 設定があるか
- [ ] テストカバレッジが 80% 以上か

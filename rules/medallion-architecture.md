# Medallion アーキテクチャ（Bronze/Silver/Gold）

Lakehouse における3層データアーキテクチャのルール。各レイヤーの責務、品質基準、命名規約、テスト戦略を定義する。

実装例（Bronze の取り込み、Silver の変換、Gold の集計と ML Feature Store の PySpark / SQL 実装、レイヤー間のデータフロー図、レイヤー別のテストコード）は `~/.claude/skills/etl-medallion/examples.md` にある。各レイヤーの処理を実装・レビューするときに読む。

---

## 1. 各レイヤーの責務と品質基準

| 観点 | Bronze | Silver | Gold |
|------|--------|--------|------|
| 目的 | 生データの忠実な保存 | クレンジング・標準化 | ビジネス価値の提供 |
| データ品質 | そのまま（品質チェック前） | 検証済み・クレンジング済み | 集計・加工済み |
| スキーマ | Schema on Read | Schema on Write（緩やか） | Schema on Write（厳密） |
| 更新方式 | Append Only | MERGE / UPSERT / SCD | MERGE / 全量再構築 |
| 保持期間 | 長期（3〜7年） | 中期（1〜3年） | 短〜中期（利用頻度に応じる） |
| アクセス権 | データエンジニアのみ | データエンジニア + アナリスト | 全ユーザー |
| 冪等性 | パーティション上書き | MERGE パターン | 全量再計算 or MERGE |
| データ形式 | ソース形式を維持 | Delta Lake / Iceberg | Delta Lake / Iceberg |

---

## 2. Bronze Layer（生データ取り込み）

### 責務

- ソースデータをそのまま取り込む（変換しない）
- メタデータ（取り込み日時、ソース名、バッチID）を付与する
- Append Only でデータを追記する

### Bronze のルール

```
1. 変換しない: ソースの値をそのまま保存する
2. 削除しない: データは Append Only で追記する
3. メタデータを付与する: _ingestion_timestamp, _source_name, _batch_id
4. スキーマは緩やかに: mergeSchema=true で新カラムを自動追加
```

- ソースファイルのパスを `_source_file` に記録する
- `_batch_id` でパーティションを切る

---

## 3. Silver Layer（クレンジング・標準化）

### 責務

- 型変換（文字列 → 日付、数値等）
- NULL / 欠損値の処理
- 重複排除
- 標準化（命名統一、コード変換）
- SCD の適用（ディメンションテーブル）
- データ品質検証

### Silver のルール

```
1. 型を正しく変換する: 文字列→適切な型
2. 重複を排除する: 主キーベースでの dedup
3. NULL を明示的に処理する: 削除 or デフォルト値 or エラーテーブルへ分離
4. 命名を統一する: snake_case, ビジネス用語を使用
5. 品質スコアが閾値未満なら処理を停止する
```

- 重複排除では、主キーごとに `_ingestion_timestamp` が最新のレコードを残す
- 品質スコアの閾値は 0.80。下回ったら例外を送出して書き込まない
- 書き込みは `process_date` を条件にした `replaceWhere` で冪等にする

---

## 4. Gold Layer（集計・ビジネスロジック）

### 責務

- ビジネスKPIの算出
- ディメンショナルモデリング（Star Schema / Snowflake Schema）
- ダッシュボード用の事前集計
- ML Feature Store 用の特徴量テーブル

日次の集計テーブルは、対象日を条件にした `replaceWhere` で上書きする。

---

## 5. レイヤー間のデータフロー

| 経路 | 処理 |
|------|------|
| Sources（CSV/JSON、DB の CDC、API / Streaming）→ Bronze | Append Only で取り込む |
| Bronze → Silver | 型変換、重複排除、品質検証。ディメンションは SCD Type 2 |
| Silver → Gold | 結合・集計して、Dashboard・ML Model・Report に提供する |

---

## 6. 命名規約

### テーブル名

| レイヤー | パターン | 例 |
|---------|---------|-----|
| Bronze | `bronze.raw_{source}_{entity}` | `bronze.raw_erp_orders` |
| Silver | `silver.{entity}` | `silver.orders`, `silver.customers` |
| Gold | `gold.{domain}_{purpose}` | `gold.sales_daily_summary` |
| メタ | `meta.{purpose}` | `meta.pipeline_execution_log` |
| ステージング | `staging.{source}_{entity}` | `staging.erp_orders` |

### カラム名

| ルール | 例 |
|--------|-----|
| snake_case を使用 | `customer_name`, `order_date` |
| ビジネス用語を使用（技術用語を避ける） | `order_date`（not `col1`） |
| 単位をサフィックスに含める | `amount_jpy`, `weight_kg`, `duration_seconds` |
| ブール型は `is_` / `has_` プレフィックス | `is_active`, `has_discount` |
| 日時型は `_at` / `_date` サフィックス | `created_at`, `order_date` |
| ID は `_id` サフィックス | `customer_id`, `product_id` |
| メタカラムは `_` プレフィックス | `_ingestion_timestamp`, `_batch_id` |

### 予約されたメタカラム

| カラム名 | レイヤー | 用途 |
|---------|---------|------|
| `_ingestion_timestamp` | Bronze | 取り込み日時 |
| `_source_name` | Bronze | データソース名 |
| `_batch_id` | Bronze | バッチ識別子 |
| `_source_file` | Bronze | ソースファイルパス |
| `process_date` | Silver/Gold | 処理対象日 |
| `is_current` | Silver (SCD2) | 現在有効なレコードか |
| `effective_start_date` | Silver (SCD2) | 有効開始日時 |
| `effective_end_date` | Silver (SCD2) | 有効終了日時 |
| `created_at` | Silver/Gold | レコード作成日時 |
| `updated_at` | Silver/Gold | レコード更新日時 |

---

## 7. 各レイヤーのテスト戦略

| テスト種別 | Bronze | Silver | Gold |
|-----------|--------|--------|------|
| スキーマテスト | カラム存在確認 | 型の正確性, NOT NULL | 集計カラムの存在 |
| データ品質 | レコード件数チェック | 6次元品質検証 | KPI の妥当性 |
| 冪等性テスト | 2回実行で件数同一 | 2回 MERGE で結果同一 | 2回実行で結果同一 |
| リネージテスト | ソース→Bronze の件数一致 | Bronze→Silver の追跡 | Silver→Gold の整合性 |
| パフォーマンステスト | 取り込み速度 | 変換の所要時間 | クエリレイテンシ |

- Bronze: ソースとバッチ ID ごとの件数が完全に一致すること
- Silver: 主キー（例: `order_id`）の NULL 率が 0 であること
- Gold: Silver の合計と Gold の集計値の差が 0.01 未満であること

---

## チェックリスト

### アーキテクチャ設計時
- [ ] Bronze/Silver/Gold の各レイヤーの責務を明確に定義したか
- [ ] 各レイヤーの品質基準（品質スコアの閾値）を定義したか
- [ ] レイヤー間のデータフロー図を作成したか
- [ ] 命名規約（テーブル名, カラム名, メタカラム）を定義したか

### パイプライン実装時
- [ ] Bronze: メタデータカラムを付与しているか
- [ ] Bronze: Append Only で書き込んでいるか
- [ ] Silver: 型変換, NULL 処理, 重複排除を実施しているか
- [ ] Silver: 品質検証を変換パイプラインに組み込んでいるか
- [ ] Gold: ビジネスKPIの計算ロジックが正しいか
- [ ] 各レイヤーの冪等性を確保しているか

### テスト実施時
- [ ] レイヤー間の件数整合性をテストしているか
- [ ] 品質スコアの閾値テストがあるか
- [ ] 冪等性テスト（2回実行で同一結果）を実施しているか
- [ ] Gold レイヤーの集計ロジックを Silver のデータで検算しているか

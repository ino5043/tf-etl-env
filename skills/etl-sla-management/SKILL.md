---
name: etl-sla-management
description: SLA management examples for ETL - table-level SLA definitions, freshness and completeness checks, SLA metric collection, alert generation, L1-L3 escalation, incident runbook template, weekly SLA report and availability calculation. Use when implementing SLA monitoring, alerting or reporting, or writing runbooks.
---

# ETL SLA 管理

SLA の定義・監視・報告のコード例とテンプレート。

常時読み込まれるルール `.claude/rules/sla-management.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/sla-management.md` の SLA 定義書、判定条件、アラート閾値、エスカレーションフローを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 障害対応手順を個別に作るときは `incident-runbook` スキル、SLA の設計レビューには `sla-validator` エージェントを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | パイプライン SLA 定義書、テーブル別 SLA の定義 |
| 2 | 鮮度・完全性のチェック、SLA メトリクスの統合収集、アラート閾値とアラートの生成 |
| 3 | L1 → L2 → L3 のエスカレーションフロー |
| 4 | 障害復旧手順（ランブック）のテンプレート |
| 5 | 週次 SLA レポートの生成と出力形式 |
| 6 | 可用性（稼働率）の計算 |

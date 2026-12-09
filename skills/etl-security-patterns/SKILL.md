---
name: etl-security-patterns
description: ETL security examples - static and dynamic masking, PII classification and detection, encryption at rest, in transit and in use, Unity Catalog RBAC with column masks and row filters, secrets from Key Vault, Secrets Manager or Databricks, audit logs and GDPR deletion and export. Use when handling personal data, credentials or access control in pipelines.
---

# ETL セキュリティ パターン

データ保護、アクセス制御、監査ログのコード例。

常時読み込まれるルール `.claude/rules/etl-security.md` は、原則・基準・チェックリストだけを持つ。このスキルは、その原則を実装するときの具体例を提供する（TFSE-014）。

## 使い方

1. まず `.claude/rules/etl-security.md` の PII 分類、暗号化とアクセス制御の必須事項、チェックリストを確認する
2. 実装・レビューで具体例が必要になったら、同じフォルダの `examples.md` から該当する節を読む
3. 共通のセキュリティ観点（入力検証、シークレット）は共通コアの `~/.claude/rules/security.md` と `security-reviewer` エージェントを併用する

## examples.md の内容

| 節 | 内容 |
|----|------|
| 1 | 静的マスキング（PySpark）、動的マスキング（Dynamic View、カラムマスク関数）と比較 |
| 2 | PII の分類と保護レベル、カラム名・値のパターンによる PII 自動検出 |
| 3 | 暗号化: At Rest（クラウドの暗号化）、In Transit（JDBC の TLS）、In Use（ハッシュ化、AES） |
| 4 | アクセス制御: RBAC の GRANT、カラムレベル、行レベル（Unity Catalog） |
| 5 | シークレット管理（Azure Key Vault、AWS Secrets Manager、Databricks Secrets）とルール |
| 6 | 監査ログのデータクラスと必須項目 |
| 7 | GDPR: 忘れられる権利（DELETE + VACUUM）、データポータビリティ（エクスポート） |

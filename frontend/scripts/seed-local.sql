-- ローカルDB専用のサンプルデータ。本番（Neon）には流さないこと。
-- 実行方法（frontend/ で）:
--   docker exec -i personal-dev-mvp-postgres psql -U app_user -d personal_dev_mvp < scripts/seed-local.sql
-- IDを固定しているので、何度実行しても増えない。
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO accounts (id, email, first_name, last_name, provider, provider_account_id)
VALUES ('00000000-0000-4000-8000-000000000001', 'sample-other@example.com', 'サンプル', '太郎', 'google', 'sample-other')
ON CONFLICT DO NOTHING;

INSERT INTO templates (id, name, owner_id)
VALUES ('00000000-0000-4000-8000-000000000101', '問題解決メモ', '00000000-0000-4000-8000-000000000001')
ON CONFLICT DO NOTHING;

INSERT INTO fields (id, template_id, label, "order", is_required)
VALUES
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', '問題', 1, true),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000101', '原因', 2, true),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000101', '対策', 3, false)
ON CONFLICT DO NOTHING;

-- 自分のアカウント（最後にログインしたもの）のノート。先に一度ログインしておく必要がある。
INSERT INTO notes (id, title, template_id, owner_id, status, updated_at)
SELECT v.id::uuid, v.title, '00000000-0000-4000-8000-000000000101',
       (SELECT id FROM accounts
         WHERE email <> 'sample-other@example.com'
         ORDER BY last_login_at DESC NULLS LAST LIMIT 1),
       v.status, now() - v.age::interval
FROM (VALUES
  ('00000000-0000-4000-8000-000000000301', '【自分】ログイン方式の検討', 'Draft', '1 hour'),
  ('00000000-0000-4000-8000-000000000302', '【自分】DB接続エラーの原因調査', 'Publish', '1 day'),
  ('00000000-0000-4000-8000-000000000303', '【自分】検索機能の設計メモ', 'Draft', '3 days')
) AS v(id, title, status, age)
ON CONFLICT DO NOTHING;

INSERT INTO notes (id, title, template_id, owner_id, status, updated_at)
SELECT v.id::uuid, v.title, '00000000-0000-4000-8000-000000000101',
       '00000000-0000-4000-8000-000000000001', v.status, now() - v.age::interval
FROM (VALUES
  ('00000000-0000-4000-8000-000000000304', '【他の人】キャッシュ戦略の比較', 'Publish', '2 hours'),
  ('00000000-0000-4000-8000-000000000305', '【他の人】API設計の見直し', 'Publish', '2 days'),
  ('00000000-0000-4000-8000-000000000306', '【他の人の下書き】表示されたら不具合', 'Draft', '5 minutes')
) AS v(id, title, status, age)
ON CONFLICT DO NOTHING;

INSERT INTO sections (note_id, field_id, content)
SELECT n.id, f.id, f.label || 'のサンプル'
FROM notes n JOIN fields f ON f.template_id = n.template_id
WHERE n.template_id = '00000000-0000-4000-8000-000000000101'
ON CONFLICT DO NOTHING;

COMMIT;

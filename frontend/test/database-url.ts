const ALLOWED_HOSTS = ["localhost", "127.0.0.1"];

/**
 * テストはTRUNCATEで全データを消すため、テスト専用DB以外への接続を拒否する。
 *
 * クエリパラメータも拒否する。pgは`?host=...`でホストを上書きできるため、
 * ホスト名の確認だけではすり抜けられる。
 *
 * エラーには接続先を含めない(パスワードを出力しないため)。
 */
export function assertTestDatabaseUrl(
  value: string | undefined,
): asserts value is string {
  if (!value || !URL.canParse(value)) {
    throw new Error("Test DATABASE_URL is missing or invalid");
  }

  const url = new URL(value);
  if (!ALLOWED_HOSTS.includes(url.hostname)) {
    throw new Error("Test database host must be localhost or 127.0.0.1");
  }
  if (!url.pathname.endsWith("_test")) {
    throw new Error("Test database name must end with _test");
  }
  if (url.search) {
    throw new Error("Test DATABASE_URL must not have query parameters");
  }
}

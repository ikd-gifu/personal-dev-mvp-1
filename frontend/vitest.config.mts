import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * テスト専用DBの接続先。compose.ymlの`db-test`と一致させる。
 * ローカルの使い捨てDBで秘密情報ではないため、`.env*`ではなくここに直接書く。
 */
const TEST_DATABASE_URL = "postgresql://test:test@localhost:5433/app_test";

export default defineConfig({
  // .env*を読み込まない。開発用DBの接続先がテストに混ざるのを防ぐため。
  envDir: false,
  resolve: {
    alias: {
      // server-onlyはReact Server Components以外で読み込むと例外を投げるため、
      // テスト時だけ空のモジュールに置き換える。
      "server-only": fileURLToPath(
        new URL("./test/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: { DATABASE_URL: TEST_DATABASE_URL },
    globalSetup: ["./test/global-setup.ts"],
    setupFiles: ["./test/setup.ts"],
    // 1つのDBを共有するため、テストファイルは1つずつ順番に実行する。
    fileParallelism: false,
  },
});

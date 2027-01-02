import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import type { TestProject } from "vitest/node";
import { assertTestDatabaseUrl } from "./database-url";

/**
 * 全テストの開始前に1回だけ実行し、テスト専用DBへマイグレーションを適用する。
 * `pnpm db:migrate`は`.env.local`の接続先を使うため、ここでは使わない。
 */
export default async function setup(project: TestProject): Promise<void> {
  const connectionString = project.config.env.DATABASE_URL;
  assertTestDatabaseUrl(connectionString);

  const pool = new Pool({ connectionString });
  try {
    await migrate(drizzle(pool), {
      migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)),
    });
  } finally {
    await pool.end();
  }
}

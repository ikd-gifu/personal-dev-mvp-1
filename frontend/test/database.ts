import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../src/external/client/database";
import {
  accounts,
  fields,
  notes,
  sections,
  templates,
} from "../src/external/client/database/schema";
import { assertTestDatabaseUrl } from "./database-url";

/**
 * テストデータはhandlerやserviceを通さず、DBへ直接入れる。
 * 同じテストをTS版とGo版の両方に流すとき、準備の手順が実装に左右されないようにするため。
 */

export async function resetDatabase(): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  await db.execute(
    sql`TRUNCATE TABLE ${accounts}, ${templates}, ${fields}, ${notes}, ${sections}`,
  );
}

export async function closeDatabase(): Promise<void> {
  await db.$client.end();
}

export async function insertAccount(): Promise<typeof accounts.$inferSelect> {
  const key = randomUUID();
  const [account] = await db
    .insert(accounts)
    .values({
      email: `${key}@example.com`,
      firstName: "Test",
      lastName: "User",
      provider: "google",
      providerAccountId: key,
    })
    .returning();
  return account;
}

export async function insertTemplate(
  ownerId: string,
): Promise<typeof templates.$inferSelect> {
  const [template] = await db
    .insert(templates)
    .values({ name: "Test template", ownerId })
    .returning();
  return template;
}

export async function insertNote(input: {
  title: string;
  ownerId: string;
  templateId: string;
  status: "Draft" | "Publish";
}): Promise<typeof notes.$inferSelect> {
  const [note] = await db.insert(notes).values(input).returning();
  return note;
}

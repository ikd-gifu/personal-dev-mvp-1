import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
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

export async function insertAccount(
  values: Partial<typeof accounts.$inferInsert> = {},
): Promise<typeof accounts.$inferSelect> {
  const key = randomUUID();
  const [account] = await db
    .insert(accounts)
    .values({
      email: `${key}@example.com`,
      firstName: "Test",
      lastName: "User",
      provider: "google",
      providerAccountId: key,
      ...values,
    })
    .returning();
  return account;
}

export async function insertTemplate(
  ownerId: string,
  values: { name?: string; updatedAt?: Date } = {},
): Promise<typeof templates.$inferSelect> {
  const [template] = await db
    .insert(templates)
    .values({ name: "Test template", ownerId, ...values })
    .returning();
  return template;
}

/**
 * orderが3、1、2の順になるように項目を入れる。
 * 並べ替えを忘れた実装が、偶然order順で返してテストを通るのを防ぐため。
 */
export async function insertShuffledFields(templateId: string): Promise<{
  first: typeof fields.$inferSelect;
  second: typeof fields.$inferSelect;
  third: typeof fields.$inferSelect;
}> {
  const [third, first, second] = await db
    .insert(fields)
    .values([
      { templateId, label: "項目3", order: 3, isRequired: false },
      { templateId, label: "項目1", order: 1, isRequired: true },
      { templateId, label: "項目2", order: 2, isRequired: false },
    ])
    .returning();
  return { first, second, third };
}

export async function insertNote(input: {
  title: string;
  ownerId: string;
  templateId: string;
  status: "Draft" | "Publish";
  updatedAt?: Date;
}): Promise<typeof notes.$inferSelect> {
  const [note] = await db.insert(notes).values(input).returning();
  return note;
}

export async function insertSections(
  noteId: string,
  values: { fieldId: string; content: string }[],
): Promise<(typeof sections.$inferSelect)[]> {
  return db
    .insert(sections)
    .values(values.map((value) => ({ noteId, ...value })))
    .returning();
}

/** DBに保存されている記入内容を、fieldIdごとに返す。 */
export async function findSectionContents(
  noteId: string,
): Promise<Record<string, string>> {
  const rows = await db
    .select()
    .from(sections)
    .where(eq(sections.noteId, noteId));
  return Object.fromEntries(rows.map((row) => [row.fieldId, row.content]));
}

/**
 * ノートとセクションの全行を返す。
 * 操作の前後で比べて、拒否されたときにDBが変わっていないことを確認するために使う。
 */
export async function snapshotNotes(): Promise<{
  notes: (typeof notes.$inferSelect)[];
  sections: (typeof sections.$inferSelect)[];
}> {
  return {
    notes: await db.select().from(notes).orderBy(notes.id),
    sections: await db.select().from(sections).orderBy(sections.id),
  };
}

/** テンプレートと項目の全行を返す。使い方はsnapshotNotesと同じ。 */
export async function snapshotTemplates(): Promise<{
  templates: (typeof templates.$inferSelect)[];
  fields: (typeof fields.$inferSelect)[];
}> {
  return {
    templates: await db.select().from(templates).orderBy(templates.id),
    fields: await db.select().from(fields).orderBy(fields.id),
  };
}

/** アカウントの全行を返す。使い方はsnapshotNotesと同じ。 */
export async function snapshotAccounts(): Promise<
  (typeof accounts.$inferSelect)[]
> {
  return db.select().from(accounts).orderBy(accounts.id);
}

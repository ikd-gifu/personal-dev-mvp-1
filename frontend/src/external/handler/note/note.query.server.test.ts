import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  insertAccount,
  insertNote,
  insertSections,
  insertShuffledFields,
  insertTemplate,
} from "../../../../test/database";
import { getNoteByIdQuery, listNotesQuery } from "./note.query.server";

describe("listNotesQuery", () => {
  it("自分の下書きと他人の公開済みは見え、他人の下書きは見えない", async () => {
    const viewer = await insertAccount();
    const other = await insertAccount();
    const template = await insertTemplate(other.id);

    const ownDraft = await insertNote({
      title: "自分の下書き",
      ownerId: viewer.id,
      templateId: template.id,
      status: "Draft",
    });
    const othersPublished = await insertNote({
      title: "他人の公開済み",
      ownerId: other.id,
      templateId: template.id,
      status: "Publish",
    });
    await insertNote({
      title: "他人の下書き",
      ownerId: other.id,
      templateId: template.id,
      status: "Draft",
    });

    const result = await listNotesQuery({}, viewer.id);

    // 並び順はこのテストの対象外のため、順序を問わずに比べる。
    expect(result.map((note) => note.id).sort()).toEqual(
      [ownDraft.id, othersPublished.id].sort(),
    );
  });

  it("更新日時の新しい順で返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);
    const base = {
      ownerId: owner.id,
      templateId: template.id,
      status: "Draft",
    } as const;
    await insertNote({
      ...base,
      title: "2番目",
      updatedAt: new Date("2026-01-02T00:00:00Z"),
    });
    await insertNote({
      ...base,
      title: "最新",
      updatedAt: new Date("2026-01-03T00:00:00Z"),
    });
    await insertNote({
      ...base,
      title: "最古",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    });

    const result = await listNotesQuery({}, owner.id);

    expect(result.map((note) => note.title)).toEqual(["最新", "2番目", "最古"]);
  });
});

describe("listNotesQueryの絞り込み", () => {
  async function setup() {
    const viewer = await insertAccount();
    const other = await insertAccount();
    const templateA = await insertTemplate(other.id);
    const templateB = await insertTemplate(other.id);
    await insertNote({
      title: "自分のAPI下書き",
      ownerId: viewer.id,
      templateId: templateA.id,
      status: "Draft",
    });
    await insertNote({
      title: "自分の議事録",
      ownerId: viewer.id,
      templateId: templateB.id,
      status: "Publish",
    });
    await insertNote({
      title: "他人のAPI仕様",
      ownerId: other.id,
      templateId: templateA.id,
      status: "Publish",
    });
    await insertNote({
      title: "他人のAPI下書き",
      ownerId: other.id,
      templateId: templateA.id,
      status: "Draft",
    });

    const listTitles = async (
      params: Parameters<typeof listNotesQuery>[0],
    ): Promise<string[]> => {
      const result = await listNotesQuery(params, viewer.id);
      return result.map((note) => note.title).sort();
    };
    return { viewer, other, templateB, listTitles };
  }

  it("qはタイトルの部分一致で、大文字と小文字を区別しない", async () => {
    const { listTitles } = await setup();

    expect(await listTitles({ q: "api" })).toEqual(
      ["自分のAPI下書き", "他人のAPI仕様"].sort(),
    );
  });

  it("statusで絞り込んでも、他人の下書きは見えない", async () => {
    const { listTitles } = await setup();

    expect(await listTitles({ status: "Draft" })).toEqual(["自分のAPI下書き"]);
    expect(await listTitles({ status: "Publish" })).toEqual(
      ["自分の議事録", "他人のAPI仕様"].sort(),
    );
  });

  it("templateIdで絞り込む", async () => {
    const { templateB, listTitles } = await setup();

    expect(await listTitles({ templateId: templateB.id })).toEqual([
      "自分の議事録",
    ]);
  });

  it("ownerIdで絞り込んでも、他人の下書きは見えない", async () => {
    const { viewer, other, listTitles } = await setup();

    expect(await listTitles({ ownerId: viewer.id })).toEqual(
      ["自分のAPI下書き", "自分の議事録"].sort(),
    );
    expect(await listTitles({ ownerId: other.id })).toEqual(["他人のAPI仕様"]);
  });

  it("複数の条件は、すべてを満たすものだけに絞り込む", async () => {
    const { viewer, listTitles } = await setup();

    expect(
      await listTitles({ q: "API", ownerId: viewer.id, status: "Draft" }),
    ).toEqual(["自分のAPI下書き"]);
    expect(
      await listTitles({ q: "API", ownerId: viewer.id, status: "Publish" }),
    ).toEqual([]);
  });
});

describe("getNoteByIdQuery", () => {
  async function setup(status: "Draft" | "Publish") {
    const owner = await insertAccount();
    const other = await insertAccount();
    const template = await insertTemplate(owner.id);
    const note = await insertNote({
      title: "ノート",
      ownerId: owner.id,
      templateId: template.id,
      status,
    });
    return { owner, other, note };
  }

  it("自分の下書きは取得でき、他人の下書きはnullになる", async () => {
    const { owner, other, note } = await setup("Draft");

    expect((await getNoteByIdQuery({ id: note.id }, owner.id))?.id).toBe(
      note.id,
    );
    expect(await getNoteByIdQuery({ id: note.id }, other.id)).toBeNull();
  });

  it("他人の公開済みは取得できる", async () => {
    const { other, note } = await setup("Publish");

    expect((await getNoteByIdQuery({ id: note.id }, other.id))?.id).toBe(
      note.id,
    );
  });

  it("存在しないノートはnullになる", async () => {
    const viewer = await insertAccount();

    expect(await getNoteByIdQuery({ id: randomUUID() }, viewer.id)).toBeNull();
  });
});

describe("セクションの並び順", () => {
  it("一覧と詳細のどちらも、項目のorder順で返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);
    const { first, second, third } = await insertShuffledFields(template.id);
    const note = await insertNote({
      title: "ノート",
      ownerId: owner.id,
      templateId: template.id,
      status: "Draft",
    });
    await insertSections(note.id, [
      { fieldId: third.id, content: "内容3" },
      { fieldId: first.id, content: "内容1" },
      { fieldId: second.id, content: "内容2" },
    ]);

    const [listed] = await listNotesQuery({}, owner.id);
    const detail = await getNoteByIdQuery({ id: note.id }, owner.id);

    const expected = ["内容1", "内容2", "内容3"];
    expect(listed.sections.map((section) => section.content)).toEqual(expected);
    expect(detail?.sections.map((section) => section.content)).toEqual(
      expected,
    );
  });
});

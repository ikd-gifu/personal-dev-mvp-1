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

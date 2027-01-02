import { describe, expect, it } from "vitest";
import {
  insertAccount,
  insertNote,
  insertTemplate,
} from "../../../../test/database";
import { listNotesQuery } from "./note.query.server";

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

import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  findSectionContents,
  insertAccount,
  insertNote,
  insertSections,
  insertShuffledFields,
  insertTemplate,
  snapshotNotes,
} from "../../../../test/database";
import {
  createNoteCommand,
  deleteNoteCommand,
  editNoteCommand,
  publishNoteCommand,
  unpublishNoteCommand,
} from "./note.command.server";

async function setupTemplate() {
  const owner = await insertAccount();
  const template = await insertTemplate(owner.id);
  const fields = await insertShuffledFields(template.id);
  return { owner, template, fields };
}

async function setupNote(status: "Draft" | "Publish" = "Draft") {
  const { owner, template, fields } = await setupTemplate();
  const note = await insertNote({
    title: "ノート",
    ownerId: owner.id,
    templateId: template.id,
    status,
  });
  const [third, first, second] = await insertSections(note.id, [
    { fieldId: fields.third.id, content: "内容3" },
    { fieldId: fields.first.id, content: "内容1" },
    { fieldId: fields.second.id, content: "内容2" },
  ]);
  return { owner, template, note, sections: { first, second, third } };
}

describe("createNoteCommand", () => {
  it("送った順番に関わらず、セクションを項目のorder順で返す", async () => {
    const { owner, template, fields } = await setupTemplate();

    const result = await createNoteCommand(owner.id, {
      title: "ノート",
      templateId: template.id,
      sections: [
        { fieldId: fields.second.id, content: "内容2" },
        { fieldId: fields.third.id, content: "内容3" },
        { fieldId: fields.first.id, content: "内容1" },
      ],
    });

    expect(result.sections.map((section) => section.content)).toEqual([
      "内容1",
      "内容2",
      "内容3",
    ]);
  });

  it("自動生成したセクションも、項目のorder順で返す", async () => {
    const { owner, template } = await setupTemplate();

    const result = await createNoteCommand(owner.id, {
      title: "ノート",
      templateId: template.id,
    });

    expect(result.sections.map((section) => section.fieldLabel)).toEqual([
      "項目1",
      "項目2",
      "項目3",
    ]);
  });

  it("sectionsがなければ、空の内容で自動生成して下書きで保存する", async () => {
    const { owner, template, fields } = await setupTemplate();

    const result = await createNoteCommand(owner.id, {
      title: "ノート",
      templateId: template.id,
    });

    expect(result.status).toBe("Draft");
    expect(result.ownerId).toBe(owner.id);
    expect(await findSectionContents(result.id)).toEqual({
      [fields.first.id]: "",
      [fields.second.id]: "",
      [fields.third.id]: "",
    });
  });

  it("必須項目が空でも作成できる", async () => {
    const { owner, template, fields } = await setupTemplate();
    expect(fields.first.isRequired).toBe(true);

    const result = await createNoteCommand(owner.id, {
      title: "ノート",
      templateId: template.id,
      sections: [
        { fieldId: fields.first.id, content: "" },
        { fieldId: fields.second.id, content: "内容2" },
        { fieldId: fields.third.id, content: "内容3" },
      ],
    });

    expect(await findSectionContents(result.id)).toEqual({
      [fields.first.id]: "",
      [fields.second.id]: "内容2",
      [fields.third.id]: "内容3",
    });
  });

  it("sectionsがテンプレートの項目と一致しなければ拒否し、保存しない", async () => {
    const { owner, template, fields } = await setupTemplate();
    const otherTemplate = await insertTemplate(owner.id);
    const otherFields = await insertShuffledFields(otherTemplate.id);
    const first = { fieldId: fields.first.id, content: "内容1" };
    const second = { fieldId: fields.second.id, content: "内容2" };
    const third = { fieldId: fields.third.id, content: "内容3" };
    const foreign = { fieldId: otherFields.first.id, content: "別の項目" };

    const mismatched = {
      不足: [first, second],
      余分: [first, second, third, foreign],
      別テンプレートの項目: [first, second, foreign],
      重複: [first, second, third, first],
    };
    for (const [name, sections] of Object.entries(mismatched)) {
      await expect(
        createNoteCommand(owner.id, {
          title: "ノート",
          templateId: template.id,
          sections,
        }),
        name,
      ).rejects.toThrow();
    }

    expect(await snapshotNotes()).toEqual({ notes: [], sections: [] });
  });

  it("存在しないテンプレートでは作成できない", async () => {
    const owner = await insertAccount();

    await expect(
      createNoteCommand(owner.id, {
        title: "ノート",
        templateId: randomUUID(),
      }),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual({ notes: [], sections: [] });
  });
});

describe("editNoteCommand", () => {
  it("タイトルを更新し、ステータスは変えない", async () => {
    const { owner, template, note } = await setupNote("Publish");

    const result = await editNoteCommand(
      {
        id: note.id,
        title: "更新後",
        templateId: template.id,
        sections: [],
      },
      owner.id,
    );

    expect(result.title).toBe("更新後");
    const [saved] = (await snapshotNotes()).notes;
    expect(saved.title).toBe("更新後");
    expect(saved.status).toBe("Publish");
  });

  it("一部のセクションだけを送っても、全セクションをorder順で返す", async () => {
    const { owner, template, note, sections } = await setupNote();

    const result = await editNoteCommand(
      {
        id: note.id,
        title: "ノート",
        templateId: template.id,
        sections: [{ id: sections.second.id, content: "更新後" }],
      },
      owner.id,
    );

    expect(result.sections.map((section) => section.content)).toEqual([
      "内容1",
      "更新後",
      "内容3",
    ]);
    expect(await findSectionContents(note.id)).toEqual({
      [sections.first.fieldId]: "内容1",
      [sections.second.fieldId]: "更新後",
      [sections.third.fieldId]: "内容3",
    });
  });

  it("内容を空文字に更新できる", async () => {
    const { owner, template, note, sections } = await setupNote();

    const result = await editNoteCommand(
      {
        id: note.id,
        title: "ノート",
        templateId: template.id,
        sections: [{ id: sections.first.id, content: "" }],
      },
      owner.id,
    );

    expect(result.sections.map((section) => section.content)).toEqual([
      "",
      "内容2",
      "内容3",
    ]);
  });

  it("同じセクションを2回送ると拒否し、DBも変わらない", async () => {
    const { owner, template, note, sections } = await setupNote();

    await expect(
      editNoteCommand(
        {
          id: note.id,
          title: "ノート",
          templateId: template.id,
          sections: [
            { id: sections.first.id, content: "更新A" },
            { id: sections.first.id, content: "更新B" },
          ],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await findSectionContents(note.id)).toEqual({
      [sections.first.fieldId]: "内容1",
      [sections.second.fieldId]: "内容2",
      [sections.third.fieldId]: "内容3",
    });
  });
});

describe("editNoteCommandの拒否", () => {
  it("存在しないセクションIDが含まれると拒否し、DBも変わらない", async () => {
    const { owner, template, note, sections } = await setupNote();
    const before = await snapshotNotes();

    await expect(
      editNoteCommand(
        {
          id: note.id,
          title: "更新後",
          templateId: template.id,
          sections: [
            { id: sections.first.id, content: "更新後" },
            { id: randomUUID(), content: "更新後" },
          ],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });

  it("別のノートのセクションIDが含まれると拒否し、DBも変わらない", async () => {
    const { owner, template, note } = await setupNote();
    const another = await setupNote();
    const before = await snapshotNotes();

    await expect(
      editNoteCommand(
        {
          id: note.id,
          title: "更新後",
          templateId: template.id,
          sections: [{ id: another.sections.first.id, content: "更新後" }],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });
});

describe("所有者以外の操作", () => {
  it("更新は拒否され、DBも変わらない", async () => {
    const { template, note, sections } = await setupNote("Publish");
    const other = await insertAccount();
    const before = await snapshotNotes();

    await expect(
      editNoteCommand(
        {
          id: note.id,
          title: "更新後",
          templateId: template.id,
          sections: [{ id: sections.first.id, content: "更新後" }],
        },
        other.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });

  it("削除は拒否され、DBも変わらない", async () => {
    const { note } = await setupNote("Publish");
    const other = await insertAccount();
    const before = await snapshotNotes();

    await expect(
      deleteNoteCommand({ id: note.id }, other.id),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });

  it("公開は拒否され、DBも変わらない", async () => {
    const { note } = await setupNote("Draft");
    const other = await insertAccount();
    const before = await snapshotNotes();

    await expect(
      publishNoteCommand({ noteId: note.id }, other.id),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });

  it("非公開は拒否され、DBも変わらない", async () => {
    const { note } = await setupNote("Publish");
    const other = await insertAccount();
    const before = await snapshotNotes();

    await expect(
      unpublishNoteCommand({ noteId: note.id }, other.id),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });
});

describe("publishNoteCommand", () => {
  it("下書きを公開し、セクションの内容は変えない", async () => {
    const { owner, note } = await setupNote("Draft");
    const before = await snapshotNotes();

    const result = await publishNoteCommand({ noteId: note.id }, owner.id);

    expect(result.status).toBe("Publish");
    const after = await snapshotNotes();
    expect(after.notes.map((row) => row.status)).toEqual(["Publish"]);
    expect(after.sections).toEqual(before.sections);
  });

  it("公開済みの再公開は拒否され、DBも変わらない", async () => {
    const { owner, note } = await setupNote("Publish");
    const before = await snapshotNotes();

    await expect(
      publishNoteCommand({ noteId: note.id }, owner.id),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });
});

describe("unpublishNoteCommand", () => {
  it("公開済みを下書きに戻し、セクションの内容は変えない", async () => {
    const { owner, note } = await setupNote("Publish");
    const before = await snapshotNotes();

    const result = await unpublishNoteCommand({ noteId: note.id }, owner.id);

    expect(result.status).toBe("Draft");
    const after = await snapshotNotes();
    expect(after.notes.map((row) => row.status)).toEqual(["Draft"]);
    expect(after.sections).toEqual(before.sections);
  });

  it("下書きの再非公開は拒否され、DBも変わらない", async () => {
    const { owner, note } = await setupNote("Draft");
    const before = await snapshotNotes();

    await expect(
      unpublishNoteCommand({ noteId: note.id }, owner.id),
    ).rejects.toThrow();

    expect(await snapshotNotes()).toEqual(before);
  });
});

describe("deleteNoteCommand", () => {
  it("ノートとそのセクションを削除し、他のノートは残す", async () => {
    const { owner, note } = await setupNote();
    const remaining = await setupNote();

    const result = await deleteNoteCommand({ id: note.id }, owner.id);

    expect(result).toEqual({ success: true });
    const after = await snapshotNotes();
    expect(after.notes.map((row) => row.id)).toEqual([remaining.note.id]);
    expect(after.sections).toHaveLength(3);
    expect(
      after.sections.every((row) => row.noteId === remaining.note.id),
    ).toBe(true);
  });
});

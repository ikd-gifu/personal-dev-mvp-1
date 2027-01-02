import { describe, expect, it } from "vitest";
import {
  findSectionContents,
  insertAccount,
  insertNote,
  insertSections,
  insertShuffledFields,
  insertTemplate,
} from "../../../../test/database";
import { createNoteCommand, editNoteCommand } from "./note.command.server";

async function setupTemplate() {
  const owner = await insertAccount();
  const template = await insertTemplate(owner.id);
  const fields = await insertShuffledFields(template.id);
  return { owner, template, fields };
}

async function setupNote() {
  const { owner, template, fields } = await setupTemplate();
  const note = await insertNote({
    title: "ノート",
    ownerId: owner.id,
    templateId: template.id,
    status: "Draft",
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
});

describe("editNoteCommand", () => {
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

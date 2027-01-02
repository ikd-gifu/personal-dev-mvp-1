import { describe, expect, it } from "vitest";
import {
  findSectionContents,
  insertAccount,
  insertNote,
  insertSections,
  insertShuffledFields,
  insertTemplate,
  snapshotTemplates,
} from "../../../../test/database";
import {
  createTemplateCommand,
  deleteTemplateCommand,
  editTemplateCommand,
} from "./template.command.server";

async function setupTemplate() {
  const owner = await insertAccount();
  const template = await insertTemplate(owner.id);
  const { first, second, third } = await insertShuffledFields(template.id);
  return {
    owner,
    template,
    first: toFieldInput(first),
    second: toFieldInput(second),
    third: toFieldInput(third),
  };
}

/** 他人の下書きノートで使用中のテンプレートを用意する。 */
async function setupUsedTemplate() {
  const setup = await setupTemplate();
  const noteOwner = await insertAccount();
  const note = await insertNote({
    title: "ノート",
    ownerId: noteOwner.id,
    templateId: setup.template.id,
    status: "Draft",
  });
  await insertSections(note.id, [
    { fieldId: setup.first.id, content: "内容1" },
    { fieldId: setup.second.id, content: "内容2" },
    { fieldId: setup.third.id, content: "内容3" },
  ]);
  return { ...setup, note };
}

/** DBの行から、更新リクエストに必要な項目だけを取り出す。 */
function toFieldInput(field: {
  id: string;
  label: string;
  order: number;
  isRequired: boolean;
}) {
  return {
    id: field.id,
    label: field.label,
    order: field.order,
    isRequired: field.isRequired,
  };
}

describe("createTemplateCommand", () => {
  it("送った順番に関わらず、項目をorder順で返す", async () => {
    const owner = await insertAccount();

    const result = await createTemplateCommand(owner.id, {
      name: "テンプレート",
      fields: [
        { label: "項目3", order: 3, isRequired: false },
        { label: "項目1", order: 1, isRequired: true },
        { label: "項目2", order: 2, isRequired: false },
      ],
    });

    expect(result.fields.map((field) => field.label)).toEqual([
      "項目1",
      "項目2",
      "項目3",
    ]);
  });

  it("操作した人を所有者として保存し、未使用として返す", async () => {
    const owner = await insertAccount();

    const result = await createTemplateCommand(owner.id, {
      name: "テンプレート",
      fields: [{ label: "項目1", order: 1, isRequired: true }],
    });

    expect(result.ownerId).toBe(owner.id);
    expect(result.isUsed).toBe(false);
    const saved = await snapshotTemplates();
    expect(saved.templates).toMatchObject([
      { id: result.id, name: "テンプレート", ownerId: owner.id },
    ]);
    expect(saved.fields).toMatchObject([
      { templateId: result.id, label: "項目1", order: 1, isRequired: true },
    ]);
  });

  it("項目が0件でも作成できる", async () => {
    const owner = await insertAccount();

    const result = await createTemplateCommand(owner.id, {
      name: "テンプレート",
      fields: [],
    });

    expect(result.fields).toEqual([]);
    expect((await snapshotTemplates()).templates).toHaveLength(1);
  });

  it("orderが1から始まる連番でなければ拒否し、保存しない", async () => {
    const owner = await insertAccount();
    const invalidOrders = { "0から": [0, 1], 欠番: [1, 3], 重複: [1, 1] };

    for (const [name, orders] of Object.entries(invalidOrders)) {
      await expect(
        createTemplateCommand(owner.id, {
          name: "テンプレート",
          fields: orders.map((order) => ({
            label: "項目",
            order,
            isRequired: false,
          })),
        }),
        name,
      ).rejects.toThrow();
    }

    expect(await snapshotTemplates()).toEqual({ templates: [], fields: [] });
  });
});

describe("editTemplateCommand", () => {
  it("送った順番に関わらず、項目を更新後のorder順で返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);
    const { first, second, third } = await insertShuffledFields(template.id);

    const result = await editTemplateCommand(
      {
        id: template.id,
        name: "テンプレート",
        fields: [
          { id: first.id, label: "項目1", order: 3, isRequired: true },
          { id: second.id, label: "項目2", order: 2, isRequired: false },
          { id: third.id, label: "項目3", order: 1, isRequired: false },
        ],
      },
      owner.id,
    );

    expect(result.fields.map((field) => field.label)).toEqual([
      "項目3",
      "項目2",
      "項目1",
    ]);
  });
});

describe("未使用のテンプレートの更新", () => {
  it("項目の追加、削除、並び替えができ、残した項目のIDは変わらない", async () => {
    const { owner, template, first, second } = await setupTemplate();

    const result = await editTemplateCommand(
      {
        id: template.id,
        name: "更新後",
        fields: [
          { ...second, order: 1 },
          { label: "追加した項目", order: 2, isRequired: true },
          { ...first, order: 3 },
        ],
      },
      owner.id,
    );

    expect(result.isUsed).toBe(false);
    const saved = await snapshotTemplates();
    expect(saved.templates.map((row) => row.name)).toEqual(["更新後"]);
    const savedFields = saved.fields.sort((a, b) => a.order - b.order);
    expect(savedFields.map((row) => row.label)).toEqual([
      "項目2",
      "追加した項目",
      "項目1",
    ]);
    expect(savedFields[0].id).toBe(second.id);
    expect(savedFields[2].id).toBe(first.id);
    expect(result.fields.map((field) => field.id)).toEqual(
      savedFields.map((row) => row.id),
    );
  });

  it("別のテンプレートの項目IDが含まれると拒否し、DBも変わらない", async () => {
    const { owner, template, first } = await setupTemplate();
    const another = await setupTemplate();
    const before = await snapshotTemplates();

    await expect(
      editTemplateCommand(
        {
          id: template.id,
          name: "更新後",
          fields: [first, { ...another.second, order: 2 }],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });
});

describe("使用中のテンプレートの更新", () => {
  it("名前、ラベル、必須は変更でき、項目IDとノートの内容は変わらない", async () => {
    const { owner, template, note, first, second, third } =
      await setupUsedTemplate();

    const result = await editTemplateCommand(
      {
        id: template.id,
        name: "更新後",
        fields: [
          { ...first, label: "更新した項目1", isRequired: false },
          { ...second, isRequired: true },
          third,
        ],
      },
      owner.id,
    );

    expect(result.isUsed).toBe(true);
    expect(result.name).toBe("更新後");
    expect(result.fields).toEqual([
      { ...first, label: "更新した項目1", isRequired: false },
      { ...second, isRequired: true },
      third,
    ]);
    const saved = await snapshotTemplates();
    expect(saved.templates.map((row) => row.name)).toEqual(["更新後"]);
    expect(
      saved.fields.sort((a, b) => a.order - b.order).map(toFieldInput),
    ).toEqual(result.fields);
    expect(await findSectionContents(note.id)).toEqual({
      [first.id]: "内容1",
      [second.id]: "内容2",
      [third.id]: "内容3",
    });
  });

  it("項目の追加は拒否され、DBも変わらない", async () => {
    const { owner, template, first, second, third } = await setupUsedTemplate();
    const before = await snapshotTemplates();

    await expect(
      editTemplateCommand(
        {
          id: template.id,
          name: "更新後",
          fields: [
            first,
            second,
            third,
            { label: "追加した項目", order: 4, isRequired: false },
          ],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });

  it("項目の削除は拒否され、DBも変わらない", async () => {
    const { owner, template, first, second } = await setupUsedTemplate();
    const before = await snapshotTemplates();

    await expect(
      editTemplateCommand(
        { id: template.id, name: "更新後", fields: [first, second] },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });

  it("項目の並び替えは拒否され、DBも変わらない", async () => {
    const { owner, template, first, second, third } = await setupUsedTemplate();
    const before = await snapshotTemplates();

    await expect(
      editTemplateCommand(
        {
          id: template.id,
          name: "更新後",
          fields: [{ ...first, order: 2 }, { ...second, order: 1 }, third],
        },
        owner.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });
});

describe("deleteTemplateCommand", () => {
  it("未使用なら項目も一緒に削除し、他のテンプレートは残す", async () => {
    const { owner, template } = await setupTemplate();
    const remaining = await setupTemplate();

    const result = await deleteTemplateCommand({ id: template.id }, owner.id);

    expect(result).toEqual({ success: true });
    const after = await snapshotTemplates();
    expect(after.templates.map((row) => row.id)).toEqual([
      remaining.template.id,
    ]);
    expect(after.fields).toHaveLength(3);
    expect(
      after.fields.every((row) => row.templateId === remaining.template.id),
    ).toBe(true);
  });

  it("使用中なら拒否され、DBも変わらない", async () => {
    const { owner, template } = await setupUsedTemplate();
    const before = await snapshotTemplates();

    await expect(
      deleteTemplateCommand({ id: template.id }, owner.id),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });
});

describe("所有者以外の操作", () => {
  it("更新は拒否され、DBも変わらない", async () => {
    const { template, first, second, third } = await setupTemplate();
    const other = await insertAccount();
    const before = await snapshotTemplates();

    await expect(
      editTemplateCommand(
        { id: template.id, name: "更新後", fields: [first, second, third] },
        other.id,
      ),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });

  it("削除は拒否され、DBも変わらない", async () => {
    const { template } = await setupTemplate();
    const other = await insertAccount();
    const before = await snapshotTemplates();

    await expect(
      deleteTemplateCommand({ id: template.id }, other.id),
    ).rejects.toThrow();

    expect(await snapshotTemplates()).toEqual(before);
  });
});
